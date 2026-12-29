import {
  ActivityCancellationType,
  ActivityFailure,
  isCancellation,
  log,
  proxyActivities,
  TimeoutFailure,
} from '@temporalio/workflow';
import type { createActivities } from './activities';
import type { SearchInput, SearchResult, SupplierId, SupplierOutcome } from '../types';
import { pickCheapest } from './pickCheapest';

const { fetchHotels } = proxyActivities<ReturnType<typeof createActivities>>({
  // Total budget per supplier, including all retries. After this the supplier is skipped.
  scheduleToCloseTimeout: '5s',
  // If no heartbeat arrives for 2s, Temporal treats the attempt as dead (e.g. the worker crashed).
  heartbeatTimeout: '2s',
  // Waits of 300ms then 600ms, so 2 failures + 1 success fit easily inside 5s.
  retry: { maximumAttempts: 3, initialInterval: '300ms', backoffCoefficient: 2, maximumInterval: '1s' },
  // On cancel, wait until the activity confirms it stopped, instead of just walking away.
  cancellationType: ActivityCancellationType.WAIT_CANCELLATION_COMPLETED,
});

/** Asks one supplier. A failure or timeout becomes "unavailable"; a user cancellation is re-thrown. */
async function askSupplier(supplier: SupplierId, input: SearchInput): Promise<SupplierOutcome> {
  try {
    const hotels = await fetchHotels(supplier, input);
    return { supplier, ok: true, hotels };
  } catch (err) {
    if (isCancellation(err)) throw err;
    const reason = err instanceof ActivityFailure && err.cause instanceof TimeoutFailure ? 'timeout' : 'error';
    log.warn('Supplier unavailable', { supplier, reason, error: String(err) });
    return { supplier, ok: false, reason };
  }
}

/** Asks Supplier A and Supplier B in parallel and returns the cheapest hotel. */
export async function searchHotelsWorkflow(input: SearchInput): Promise<SearchResult> {
  // allSettled (not all) so that on cancel we wait for BOTH activities to stop before ending.
  const [a, b] = await Promise.allSettled([askSupplier('A', input), askSupplier('B', input)]);

  // askSupplier only rejects on cancellation; re-throw so the workflow ends as "cancelled".
  if (a.status === 'rejected') throw a.reason;
  if (b.status === 'rejected') throw b.reason;

  return pickCheapest(a.value, b.value);
}
