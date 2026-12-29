import { ApplicationFailure, Context } from '@temporalio/activity';
import type { Hotel, SearchInput, SupplierId } from '../types';

const HEARTBEAT_INTERVAL_MS = 1000;

/**
 * Activities are created by a factory so the supplier URL can be passed in
 * (real URL in the worker, a test server's URL in tests).
 */
export function createActivities(supplierBaseUrl: string) {
  return {
    /** Calls one supplier's /hotels endpoint and returns its hotel list. Throws on failure so Temporal retries. */
    async fetchHotels(supplier: SupplierId, input: SearchInput): Promise<Hotel[]> {
      const context = Context.current();
      const url = new URL(`/supplier${supplier}/hotels`, supplierBaseUrl);
      url.searchParams.set('city', input.city);
      url.searchParams.set('checkIn', input.checkIn);
      url.searchParams.set('checkOut', input.checkOut);

      // Heartbeats tell Temporal we are alive; the reply is also how a cancellation or timeout reaches us.
      const heartbeat = setInterval(() => context.heartbeat(), HEARTBEAT_INTERVAL_MS);
      try {
        // When the activity is cancelled, this signal aborts the HTTP request so it really stops.
        const response = await fetch(url, { signal: context.cancellationSignal });
        if (!response.ok) {
          throw new Error(`Supplier ${supplier} responded with HTTP ${response.status}`);
        }
        const body = (await response.json()) as { hotels?: unknown };
        if (!Array.isArray(body.hotels)) {
          throw ApplicationFailure.nonRetryable(`Supplier ${supplier} sent an invalid response`);
        }
        return body.hotels as Hotel[];
      } finally {
        clearInterval(heartbeat);
      }
    },
  };
}
