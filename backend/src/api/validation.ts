import type { SearchInput } from '../types';

const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type ParseResult = { ok: true; input: SearchInput; nights: number } | { ok: false; error: string };

function isRealDate(value: string): boolean {
  // Round-trip check rejects dates like 2027-02-30 that Date.parse would silently roll over.
  return DATE_FORMAT.test(value) && new Date(value).toISOString().startsWith(value);
}

/** Checks the query string of /api/search-hotels and works out the number of nights. */
export function parseSearchQuery(query: Record<string, unknown>): ParseResult {
  const city = typeof query.city === 'string' ? query.city.trim() : '';
  const checkIn = typeof query.checkIn === 'string' ? query.checkIn : '';
  const checkOut = typeof query.checkOut === 'string' ? query.checkOut : '';

  if (!city) return { ok: false, error: 'City is required.' };
  if (!isRealDate(checkIn)) return { ok: false, error: 'Check-in date must be a valid date (YYYY-MM-DD).' };
  if (!isRealDate(checkOut)) return { ok: false, error: 'Check-out date must be a valid date (YYYY-MM-DD).' };

  const nights = Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / MS_PER_DAY);
  if (nights < 1) return { ok: false, error: 'Check-out date must be after check-in date.' };

  return { ok: true, input: { city, checkIn, checkOut }, nights };
}
