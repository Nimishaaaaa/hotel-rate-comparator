import { TestWorkflowEnvironment } from '@temporalio/testing';
import { bundleWorkflowCode, DefaultLogger, Runtime, Worker, WorkflowBundleWithSourceMap } from '@temporalio/worker';
import { Context } from '@temporalio/activity';
import { ApplicationFailure, CancelledFailure, WorkflowFailedError } from '@temporalio/client';
import { searchHotelsWorkflow } from '../src/temporal/workflows';
import { ALL_SUPPLIERS_FAILED } from '../src/temporal/pickCheapest';
import type { Hotel, SearchInput, SearchResult, SupplierId } from '../src/types';

type FakeSupplier = (input: SearchInput) => Promise<Hotel[]>;

const input: SearchInput = { city: 'Paris', checkIn: '2027-01-10', checkOut: '2027-01-12' };
const hotel = (hotelId: string, price: number): Hotel => ({ hotelId, name: `Hotel ${hotelId}`, price });

let env: TestWorkflowEnvironment;
let workflowBundle: WorkflowBundleWithSourceMap;
let testCount = 0;

beforeAll(async () => {
  // Activity failures are expected in these tests; only show real errors.
  Runtime.install({ logger: new DefaultLogger('ERROR') });
  env = await TestWorkflowEnvironment.createLocal();
  // Bundle the workflow once instead of once per test (bundling takes a few seconds).
  workflowBundle = await bundleWorkflowCode({ workflowsPath: require.resolve('../src/temporal/workflows') });
});

afterAll(async () => {
  await env?.teardown();
});

/** A worker whose fetchHotels activity calls our fake suppliers instead of HTTP. */
async function createWorker(suppliers: Record<SupplierId, FakeSupplier>) {
  const taskQueue = `test-${++testCount}`;
  const worker = await Worker.create({
    connection: env.nativeConnection,
    taskQueue,
    workflowBundle,
    activities: {
      fetchHotels: (supplier: SupplierId, searchInput: SearchInput) => suppliers[supplier](searchInput),
    },
  });
  return { worker, taskQueue };
}

/** Runs one search workflow to completion with the given fake suppliers. */
async function runSearch(suppliers: Record<SupplierId, FakeSupplier>): Promise<SearchResult> {
  const { worker, taskQueue } = await createWorker(suppliers);
  return worker.runUntil(
    env.client.workflow.execute(searchHotelsWorkflow, { taskQueue, workflowId: `search-${testCount}`, args: [input] }),
  );
}

const returns = (hotels: Hotel[]): FakeSupplier => async () => hotels;
const fails: FakeSupplier = async () => {
  throw new Error('Supplier responded with HTTP 500');
};

/**
 * A supplier that never answers. It heartbeats (like the real activity) so Temporal can deliver
 * cancellation. `stopped` resolves with the cancel reason ONLY if Temporal really cancelled it.
 */
function hangingSupplier() {
  let markStopped!: (reason: string) => void;
  let markStarted!: () => void;
  const stopped = new Promise<string>((resolve) => (markStopped = resolve));
  const started = new Promise<void>((resolve) => (markStarted = resolve));

  const supplier: FakeSupplier = async () => {
    const context = Context.current();
    markStarted();
    try {
      for (let i = 0; i < 200; i++) {
        context.heartbeat();
        await context.sleep(100); // rejects as soon as the activity is cancelled
      }
      throw new Error('hanging supplier was never stopped');
    } catch (err) {
      if (context.cancellationSignal.aborted) {
        markStopped((context.cancellationSignal.reason as Error).message);
      }
      throw err;
    }
  };
  return { supplier, started, stopped };
}

/** Fails if the promise does not settle within `ms`. */
function within<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`not settled within ${ms}ms`)), ms)),
  ]);
}

describe('searchHotelsWorkflow — basic scenarios', () => {
  test('Scenario 1: Supplier A cheaper → returns A’s result', async () => {
    const result = await runSearch({ A: returns([hotel('a1', 100)]), B: returns([hotel('b1', 200)]) });

    expect(result).toMatchObject({ status: 'found', bestDeal: { hotelId: 'a1', price: 100, supplier: 'A' } });
  });

  test('Scenario 2: Supplier B cheaper → returns B’s result', async () => {
    const result = await runSearch({ A: returns([hotel('a1', 200)]), B: returns([hotel('b1', 100)]) });

    expect(result).toMatchObject({ status: 'found', bestDeal: { hotelId: 'b1', price: 100, supplier: 'B' } });
  });

  test('Scenario 3: both return same rate → picks Supplier A deterministically', async () => {
    const result = await runSearch({ A: returns([hotel('a1', 100)]), B: returns([hotel('b1', 100)]) });

    expect(result).toMatchObject({ status: 'found', bestDeal: { supplier: 'A' }, otherSupplierCheapest: { supplier: 'B' } });
  });

  test('Scenario 4: Supplier A fails, B succeeds → returns B’s result', async () => {
    let attemptsA = 0;
    const result = await runSearch({
      A: async () => {
        attemptsA++;
        throw new Error('Supplier A responded with HTTP 500');
      },
      B: returns([hotel('b1', 150)]),
    });

    expect(result).toMatchObject({ status: 'found', bestDeal: { supplier: 'B' }, unavailableSuppliers: ['A'] });
    expect(attemptsA).toBe(3); // retried up to the policy limit before giving up
  });

  test('Scenario 5: both fail → returns an error (workflow fails with AllSuppliersFailed)', async () => {
    const run = runSearch({ A: fails, B: fails });

    await expect(run).rejects.toBeInstanceOf(WorkflowFailedError);
    const error = (await run.catch((err) => err)) as WorkflowFailedError;
    expect(error.cause).toBeInstanceOf(ApplicationFailure);
    expect((error.cause as ApplicationFailure).type).toBe(ALL_SUPPLIERS_FAILED);
  });

  test('Scenario 6: one returns empty → uses the available result', async () => {
    const result = await runSearch({ A: returns([hotel('a1', 100)]), B: returns([]) });

    expect(result).toMatchObject({ status: 'found', bestDeal: { supplier: 'A' }, otherSupplierCheapest: null });
  });

  test('Scenario 7: both return empty → "No hotels found"', async () => {
    const result = await runSearch({ A: returns([]), B: returns([]) });

    expect(result).toEqual({ status: 'no_hotels', message: 'No hotels found', unavailableSuppliers: [] });
  });
});

describe('searchHotelsWorkflow — advanced scenarios', () => {
  test('Scenario 8: one supplier takes >5s → cancels the slow activity and proceeds with one result', async () => {
    const slowA = hangingSupplier();
    const { worker, taskQueue } = await createWorker({ A: slowA.supplier, B: returns([hotel('b1', 150)]) });

    // Keep the worker running after the workflow finishes, so the activity is stopped by the
    // timeout itself and not by the worker shutting down at the end of the test.
    await worker.runUntil(async () => {
      const startedAt = Date.now();
      const result = await env.client.workflow.execute(searchHotelsWorkflow, {
        taskQueue,
        workflowId: `search-slow-${testCount}`,
        args: [input],
      });
      const elapsedMs = Date.now() - startedAt;

      expect(result).toMatchObject({ status: 'found', bestDeal: { supplier: 'B' }, unavailableSuppliers: ['A'] });
      expect(elapsedMs).toBeGreaterThanOrEqual(5000);
      expect(elapsedMs).toBeLessThan(8000);

      // The slow activity really stops on the worker. NOT_FOUND = its next heartbeat learned the server
      // already gave up on it (timeout) — different from 'CANCELLED', which is a user cancel (scenario 10).
      await expect(within(slowA.stopped, 5000)).resolves.toBe('NOT_FOUND');
    });
  });

  test('Scenario 9: Supplier A fails 2x before success → still succeeds within the retry policy', async () => {
    let attemptsA = 0;
    const result = await runSearch({
      A: async () => {
        attemptsA++;
        if (attemptsA <= 2) throw new Error('Supplier A responded with HTTP 500');
        return [hotel('a1', 100)];
      },
      B: returns([hotel('b1', 200)]),
    });

    expect(attemptsA).toBe(3);
    expect(result).toMatchObject({ status: 'found', bestDeal: { supplier: 'A' }, unavailableSuppliers: [] });
  });

  test('Scenario 10: user cancels the request mid-way → workflow stops gracefully', async () => {
    const slowA = hangingSupplier();
    const slowB = hangingSupplier();
    const { worker, taskQueue } = await createWorker({ A: slowA.supplier, B: slowB.supplier });

    await worker.runUntil(async () => {
      const handle = await env.client.workflow.start(searchHotelsWorkflow, {
        taskQueue,
        workflowId: `search-cancel-${testCount}`,
        args: [input],
      });
      await Promise.all([slowA.started, slowB.started]);

      await handle.cancel();

      const error = (await handle.result().catch((err) => err)) as WorkflowFailedError;
      expect(error).toBeInstanceOf(WorkflowFailedError);
      expect(error.cause).toBeInstanceOf(CancelledFailure);
      expect((await handle.describe()).status.name).toBe('CANCELLED');
    });

    // Both activities were told to stop because of the cancel (not a supplier timeout) and actually stopped.
    await expect(within(slowA.stopped, 5000)).resolves.toBe('CANCELLED');
    await expect(within(slowB.stopped, 5000)).resolves.toBe('CANCELLED');
  });
});
