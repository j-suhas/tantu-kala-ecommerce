// R1-BADGE: the number on the cart link is whole and positive, whatever is in storage.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { countPieces } from '../../src/lib/bag';

const stored = (key: string, ...qty: number[]) => {
  const store = new Map([[key, JSON.stringify(qty.map((n, i) => ({ slug: `sample-${i}`, name: 'Sample', price: 100, qty: n })))]]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return countPieces();
};
afterEach(() => vi.unstubAllGlobals());

describe.each(['tk_cart_v1', 'tk_cart_v2'])('cart badge count from %s', (key) => {
  it('counts a normal cart', () => {
    expect(stored(key, 1)).toBe(1);
    expect(stored(key, 1, 2)).toBe(3);
    expect(stored(key, 2, 3)).toBe(5);
  });

  it.each([-2, 0, 2.7, -0.4, Number.MAX_SAFE_INTEGER])('shows a whole, positive count for a stored quantity of %s', (q) => {
    const n = stored(key, q);
    expect(Number.isInteger(n)).toBe(true);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(1000);
  });

  it('uses the same rule as the cart page: whole pieces, at least 1, capped', () => {
    expect(stored(key, -2)).toBe(1);
    expect(stored(key, 0)).toBe(1);
    expect(stored(key, 2.7)).toBe(2);
    expect(stored(key, 2.7, 1)).toBe(3);
  });
});
