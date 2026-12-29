import { ApplicationFailure } from '@temporalio/common';
import { ALL_SUPPLIERS_FAILED, pickCheapest } from '../src/temporal/pickCheapest';
import type { Hotel, SupplierId, SupplierOutcome } from '../src/types';

const ok = (supplier: SupplierId, hotels: Hotel[]): SupplierOutcome => ({ supplier, ok: true, hotels });
const failed = (supplier: SupplierId, reason: 'error' | 'timeout' = 'error'): SupplierOutcome => ({
  supplier,
  ok: false,
  reason,
});
const hotel = (hotelId: string, price: number): Hotel => ({ hotelId, name: `Hotel ${hotelId}`, price });

describe('pickCheapest — basic scenarios (unit)', () => {
  test('Scenario 1: Supplier A cheaper → returns A’s result', () => {
    const result = pickCheapest(ok('A', [hotel('a1', 100), hotel('a2', 300)]), ok('B', [hotel('b1', 150)]));

    expect(result).toEqual({
      status: 'found',
      bestDeal: { hotelId: 'a1', name: 'Hotel a1', price: 100, supplier: 'A' },
      otherSupplierCheapest: { hotelId: 'b1', name: 'Hotel b1', price: 150, supplier: 'B' },
      unavailableSuppliers: [],
    });
  });

  test('Scenario 2: Supplier B cheaper → returns B’s result', () => {
    const result = pickCheapest(ok('A', [hotel('a1', 200)]), ok('B', [hotel('b1', 180), hotel('b2', 120)]));

    expect(result.status).toBe('found');
    if (result.status !== 'found') return;
    expect(result.bestDeal).toEqual({ hotelId: 'b2', name: 'Hotel b2', price: 120, supplier: 'B' });
    expect(result.otherSupplierCheapest?.supplier).toBe('A');
  });

  test('Scenario 3: both return same rate → picks Supplier A deterministically', () => {
    const result = pickCheapest(ok('A', [hotel('a1', 100)]), ok('B', [hotel('b1', 100)]));

    expect(result.status).toBe('found');
    if (result.status !== 'found') return;
    expect(result.bestDeal.supplier).toBe('A');
    expect(result.otherSupplierCheapest).toMatchObject({ supplier: 'B', price: 100 });
  });

  test('Scenario 4: Supplier A fails, B succeeds → returns B’s result', () => {
    const result = pickCheapest(failed('A'), ok('B', [hotel('b1', 150)]));

    expect(result).toEqual({
      status: 'found',
      bestDeal: { hotelId: 'b1', name: 'Hotel b1', price: 150, supplier: 'B' },
      otherSupplierCheapest: null,
      unavailableSuppliers: ['A'],
    });
  });

  test('Scenario 5: both fail → returns an error (non-retryable ApplicationFailure)', () => {
    let thrown: unknown;
    try {
      pickCheapest(failed('A'), failed('B', 'timeout'));
    } catch (err) {
      thrown = err;
    }

    expect(thrown).toBeInstanceOf(ApplicationFailure);
    expect((thrown as ApplicationFailure).type).toBe(ALL_SUPPLIERS_FAILED);
    expect((thrown as ApplicationFailure).nonRetryable).toBe(true);
  });

  test('Scenario 6: one returns empty → uses the available result', () => {
    const result = pickCheapest(ok('A', []), ok('B', [hotel('b1', 150)]));

    expect(result.status).toBe('found');
    if (result.status !== 'found') return;
    expect(result.bestDeal.supplier).toBe('B');
    expect(result.otherSupplierCheapest).toBeNull();
    expect(result.unavailableSuppliers).toEqual([]);
  });

  test('Scenario 7: both return empty → "No hotels found"', () => {
    expect(pickCheapest(ok('A', []), ok('B', []))).toEqual({
      status: 'no_hotels',
      message: 'No hotels found',
      unavailableSuppliers: [],
    });
  });
});

describe('pickCheapest — edge rules (unit)', () => {
  test('one supplier fails and the other is empty → "No hotels found" and names the failed supplier', () => {
    expect(pickCheapest(ok('A', []), failed('B', 'timeout'))).toEqual({
      status: 'no_hotels',
      message: 'No hotels found',
      unavailableSuppliers: ['B'],
    });
  });

  test('tie inside one supplier’s list → first hotel in the list wins', () => {
    const result = pickCheapest(ok('A', [hotel('a1', 100), hotel('a2', 100)]), ok('B', []));

    expect(result.status === 'found' && result.bestDeal.hotelId).toBe('a1');
  });
});
