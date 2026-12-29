import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  ApplicationFailure,
  CancelledFailure,
  TimeoutFailure,
  WorkflowClient,
  WorkflowFailedError,
} from '@temporalio/client';
import { TimeoutType } from '@temporalio/common';
import { createApp, SEARCH_TIMEOUT } from '../src/api/app';
import { ALL_SUPPLIERS_FAILED } from '../src/temporal/pickCheapest';
import type { SearchResult } from '../src/types';

const QUERY = 'city=Paris&checkIn=2027-01-10&checkOut=2027-01-12';

/** A fake Temporal client: `start` returns a handle whose result and cancel the test controls. */
function fakeClient(result: () => Promise<SearchResult>) {
  const handle = { result: jest.fn(result), cancel: jest.fn(async () => undefined) };
  const client = { start: jest.fn(async () => handle) };
  return { client, handle, workflowClient: client as unknown as WorkflowClient };
}

let server: Server | undefined;

async function startApi(workflowClient: WorkflowClient): Promise<string> {
  server = createApp(workflowClient, 'test-queue').listen(0);
  await new Promise((resolve) => server!.once('listening', resolve));
  return `http://localhost:${(server.address() as AddressInfo).port}/api/search-hotels`;
}

beforeEach(() => {
  // The API logs every request; keep test output readable.
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
  server?.closeAllConnections();
  server?.close();
});

describe('GET /api/search-hotels', () => {
  test('found → 200 with the workflow result plus number of nights', async () => {
    const workflowResult: SearchResult = {
      status: 'found',
      bestDeal: { hotelId: 'PAR-1', name: 'Seine View Hotel', price: 8400, supplier: 'A' },
      otherSupplierCheapest: null,
      unavailableSuppliers: [],
    };
    const { client, workflowClient } = fakeClient(async () => workflowResult);
    const url = await startApi(workflowClient);

    const response = await fetch(`${url}?${QUERY}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ...workflowResult, nights: 2 });
    expect(client.start).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        taskQueue: 'test-queue',
        args: [{ city: 'Paris', checkIn: '2027-01-10', checkOut: '2027-01-12' }],
        workflowExecutionTimeout: SEARCH_TIMEOUT,
      }),
    );
  });

  test('Scenario 7 over HTTP: both return empty → 200 with "No hotels found"', async () => {
    const { workflowClient } = fakeClient(async () => ({
      status: 'no_hotels',
      message: 'No hotels found',
      unavailableSuppliers: [],
    }));
    const url = await startApi(workflowClient);

    const response = await fetch(`${url}?${QUERY}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'no_hotels', message: 'No hotels found' });
  });

  test('Scenario 5 over HTTP: both fail → 502 with a clear error message', async () => {
    const { workflowClient } = fakeClient(async () => {
      throw new WorkflowFailedError(
        'Workflow execution failed',
        ApplicationFailure.create({ message: 'Both suppliers are unavailable', type: ALL_SUPPLIERS_FAILED }),
        'NON_RETRYABLE_FAILURE',
      );
    });
    const url = await startApi(workflowClient);

    const response = await fetch(`${url}?${QUERY}`);

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'Both suppliers are unavailable right now. Please try again.' });
  });

  test('whole search takes longer than 15s (e.g. no worker running) → 504', async () => {
    const { workflowClient } = fakeClient(async () => {
      // The same error the real Temporal client throws when workflowExecutionTimeout expires.
      throw new WorkflowFailedError(
        'Workflow execution timed out',
        new TimeoutFailure('Workflow execution timed out', undefined, TimeoutType.START_TO_CLOSE),
        'TIMEOUT',
      );
    });
    const url = await startApi(workflowClient);

    const response = await fetch(`${url}?${QUERY}`);

    expect(response.status).toBe(504);
    expect(await response.json()).toEqual({ error: 'The search took too long. Please try again.' });
  });

  test('unexpected failure → 500 with a generic message', async () => {
    const { workflowClient } = fakeClient(async () => {
      throw new Error('Temporal is down');
    });
    const url = await startApi(workflowClient);

    const response = await fetch(`${url}?${QUERY}`);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Something went wrong while searching. Please try again.' });
  });

  test.each([
    ['missing city', 'checkIn=2027-01-10&checkOut=2027-01-12', 'City is required.'],
    ['impossible date', 'city=Paris&checkIn=2027-02-30&checkOut=2027-03-02', 'Check-in date must be a valid date (YYYY-MM-DD).'],
    ['check-out before check-in', 'city=Paris&checkIn=2027-01-12&checkOut=2027-01-10', 'Check-out date must be after check-in date.'],
  ])('invalid input (%s) → 400 and no workflow is started', async (_label, query, message) => {
    const { client, workflowClient } = fakeClient(async () => {
      throw new Error('should not run');
    });
    const url = await startApi(workflowClient);

    const response = await fetch(`${url}?${query}`);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: message });
    expect(client.start).not.toHaveBeenCalled();
  });

  test('Scenario 10 over HTTP: user cancels the request mid-way → the workflow is cancelled', async () => {
    let finishWorkflow!: (err: Error) => void;
    const { client, handle, workflowClient } = fakeClient(
      () => new Promise<SearchResult>((_resolve, reject) => (finishWorkflow = reject)),
    );
    // Like the real workflow: once cancelled, its result rejects with a cancellation.
    handle.cancel.mockImplementation(async () => {
      finishWorkflow(new WorkflowFailedError('Workflow cancelled', new CancelledFailure('CANCELLED'), 'NON_RETRYABLE_FAILURE'));
    });
    const url = await startApi(workflowClient);

    const browser = new AbortController();
    const request = fetch(`${url}?${QUERY}`, { signal: browser.signal });
    await new Promise((resolve) => setTimeout(resolve, 200)); // the search is now in progress
    expect(client.start).toHaveBeenCalledTimes(1);

    browser.abort(); // the Cancel button

    await expect(request).rejects.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(handle.cancel).toHaveBeenCalledTimes(1);
  });
});
