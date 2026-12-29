// Mirrors the JSON returned by the backend's GET /api/search-hotels.
export type SupplierId = 'A' | 'B';

export interface Offer {
  hotelId: string;
  name: string;
  price: number;
  supplier: SupplierId;
}

export type SearchResponse =
  | {
      status: 'found';
      nights: number;
      bestDeal: Offer;
      otherSupplierCheapest: Offer | null;
      unavailableSuppliers: SupplierId[];
    }
  | {
      status: 'no_hotels';
      nights: number;
      message: string;
      unavailableSuppliers: SupplierId[];
    };

export interface SearchParams {
  city: string;
  checkIn: string;
  checkOut: string;
}

/**
 * Calls the backend. Throws an Error with a user-friendly message on failure.
 * When `signal` is aborted (Cancel button), fetch rejects with an AbortError, which the caller handles.
 */
export async function searchHotels(params: SearchParams, signal: AbortSignal): Promise<SearchResponse> {
  const query = new URLSearchParams({ ...params });

  let response: Response;
  try {
    response = await fetch(`/api/search-hotels?${query}`, { signal });
  } catch (err) {
    if (signal.aborted) throw err;
    throw new Error('Could not reach the server. Please check your connection and try again.');
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.error ?? 'The search service is not responding. Please try again.');
  }
  return body as SearchResponse;
}
