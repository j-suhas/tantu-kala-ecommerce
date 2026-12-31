// L3-3: "I've paid" stays with its own order, also when the browser cannot store it.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { load } from '../contracts/load.mjs';

const { reply } = load('order.create').cases[0];
const A = { ...reply.data, status: 'Placed', serverTime: reply.serverTime, firstSent: Date.now() };
const B = { ...A, ref: 'TK-000000-FAKB' };
const KEY = 'tk_last_order_v2';
let map: Map<string, string>;
let full: boolean;
let r: typeof import('../../src/components/checkout/record');
beforeEach(async () => {
  map = new Map([[KEY, JSON.stringify(A)]]);
  full = false;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new Error('full');
      map.set(k, v);
    },
    removeItem: (k: string) => void map.delete(k),
  });
  vi.resetModules();
  r = await import('../../src/components/checkout/record');
});
afterEach(() => vi.unstubAllGlobals());

it('is written on its own order only', () => {
  r.keep(B.ref, { claimed: 0 });
  expect(r.keptOrder()).toEqual(A);
  r.keep(A.ref, { claimed: 0 });
  expect(r.keptOrder()).toEqual({ ...A, claimed: 0 });
});
it('the storage was full at the tap: the next order of the phone does not get it', () => {
  full = true;
  r.keep(A.ref, { claimed: 5 });
  expect(map.has(KEY)).toBe(false); // no pay screen is better than paying twice
  full = false;
  map.set(KEY, JSON.stringify(B)); // another tab
  expect(r.keptOrder()).toEqual(B);
  r.keep(A.ref, { claimed: 0 });
  expect(r.keptOrder()).toEqual(B);
});
