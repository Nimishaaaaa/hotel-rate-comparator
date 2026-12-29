export type SupplierId = 'A' | 'B';

/** One hotel as a supplier returns it. */
export interface Hotel {
  hotelId: string;
  name: string;
  price: number;
}

/** A hotel plus the supplier that offered it. */
export interface Offer extends Hotel {
  supplier: SupplierId;
}

export interface SearchInput {
  city: string;
  checkIn: string;
  checkOut: string;
}

/** What one supplier gave us: a hotel list, or the reason it was unavailable. */
export type SupplierOutcome =
  | { supplier: SupplierId; ok: true; hotels: Hotel[] }
  | { supplier: SupplierId; ok: false; reason: 'error' | 'timeout' };

export type SearchResult =
  | {
      status: 'found';
      bestDeal: Offer;
      otherSupplierCheapest: Offer | null;
      unavailableSuppliers: SupplierId[];
    }
  | {
      status: 'no_hotels';
      message: 'No hotels found';
      unavailableSuppliers: SupplierId[];
    };
