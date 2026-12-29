import { ApplicationFailure } from '@temporalio/common';
import type { Hotel, Offer, SearchResult, SupplierId, SupplierOutcome } from '../types';

export const ALL_SUPPLIERS_FAILED = 'AllSuppliersFailed';

/** Cheapest hotel in one supplier's list. On equal prices the first one in the list wins. */
function cheapestOffer(supplier: SupplierId, hotels: Hotel[]): Offer | null {
  let best: Hotel | null = null;
  for (const hotel of hotels) {
    if (best === null || hotel.price < best.price) best = hotel;
  }
  return best ? { ...best, supplier } : null;
}

/**
 * Compares Supplier A's and Supplier B's outcomes and picks the cheapest hotel.
 * On a price tie Supplier A wins, because A is checked first and only a strictly lower price replaces it.
 * Pure function: no Temporal calls, so it is safe inside a workflow and easy to unit test.
 */
export function pickCheapest(a: SupplierOutcome, b: SupplierOutcome): SearchResult {
  const unavailableSuppliers = [a, b].filter((o) => !o.ok).map((o) => o.supplier);

  if (unavailableSuppliers.length === 2) {
    // Non-retryable: running the comparison again cannot fix two failed suppliers.
    throw ApplicationFailure.nonRetryable('Both suppliers are unavailable', ALL_SUPPLIERS_FAILED);
  }

  const offers: Offer[] = [];
  for (const outcome of [a, b]) {
    const offer = outcome.ok ? cheapestOffer(outcome.supplier, outcome.hotels) : null;
    if (offer) offers.push(offer);
  }

  if (offers.length === 0) {
    return { status: 'no_hotels', message: 'No hotels found', unavailableSuppliers };
  }

  let bestDeal = offers[0];
  for (const offer of offers) {
    if (offer.price < bestDeal.price) bestDeal = offer;
  }
  const otherSupplierCheapest = offers.find((offer) => offer !== bestDeal) ?? null;

  return { status: 'found', bestDeal, otherSupplierCheapest, unavailableSuppliers };
}
