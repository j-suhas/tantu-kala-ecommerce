/**
 * The bag of the new checkout (LLD-04 §6): which pieces, how many, with which choices. Names and prices
 * always come from the product data, never from storage. Every change is announced on `window` as
 * `cart:changed`. No storage problem ever throws.
 */
import type { CartLine } from './types.ts';

/** The most of one line, as in tests/contracts/contract.json. */
export const MAX_QTY = 1000;
export const BAG_EVENT = 'cart:changed';
/** Why the bag changed. "sync": in another tab. */
export type CartChangeCause = 'add' | 'remove' | 'qty' | 'clear' | 'sync';

export interface BagChange {
  items: CartLine[];
  cause: CartChangeCause;
}

/**
 * One JSON value in browser storage. When the browser refuses storage, the value lives as long as the page.
 * `get` gives null when nothing is stored and undefined for something that cannot be read.
 */
export function slot(area: 'localStorage' | 'sessionStorage', key: string) {
  let memory: string | null | undefined;
  return {
    get(): any {
      try {
        const raw = memory === undefined ? globalThis[area].getItem(key) : memory;
        return raw === null ? null : JSON.parse(raw);
      } catch {
        return undefined;
      }
    },
    /** True when it is really stored. If not, `orRemove` takes the old value away (that works in a full storage). */
    set(value: unknown, orRemove = false): boolean {
      const text = JSON.stringify(value);
      try {
        globalThis[area].setItem(key, text);
        memory = undefined;
        return true;
      } catch {
        if (orRemove) this.clear();
        memory = text;
        return false;
      }
    },
    clear(): void {
      try {
        globalThis[area].removeItem(key);
        memory = undefined;
      } catch {
        memory = null;
      }
    },
    /** Forget what only this page holds. */
    reread(): void {
      memory = undefined;
    },
  };
}

const KEY = 'tk_cart_v2';
const stored = slot('localStorage', KEY);
const v1 = slot('localStorage', 'tk_cart_v1');
/** Storage takes nothing, so the old pieces stay there and this page holds them in memory: do not add them again. */
let moved = false;

const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const wholePieces = (n: number): number => Math.min(MAX_QTY, Math.max(1, Math.floor(n) || 1));

/** Tells two lines of one piece with other choices apart. The order of the choices does not matter. */
export const lineKey = (line: CartLine): string =>
  JSON.stringify([line.slug, ...Object.entries(line.personalisation ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))]);

/** Whole lines only, each one once: storage is the customer's own and can hold anything. */
function tidy(value: any): CartLine[] {
  const lines = new Map<string, CartLine>();
  for (const v of Array.isArray(value) ? value : []) {
    if (typeof v?.slug !== 'string' || !NAME.test(v.slug) || typeof v.qty !== 'number') continue;
    const line: CartLine = { slug: v.slug, qty: wholePieces(v.qty) };
    const choices = Object.entries(v.personalisation ?? {}).filter(
      ([name, text]) => NAME.test(name) && typeof text === 'string',
    );
    if (choices.length) line.personalisation = Object.fromEntries(choices) as Record<string, string>;
    const key = lineKey(line);
    const same = lines.get(key);
    if (same) same.qty = wholePieces(same.qty + line.qty);
    else lines.set(key, line);
  }
  return [...lines.values()];
}

export function getBag(): CartLine[] {
  const lines = tidy(stored.get());
  const old = moved ? [] : tidy(v1.get());
  if (!old.length) return lines;
  // A bag of version 1, also one that a page left open filled later. It joins this bag once.
  // The old one goes first: the write below wakes the other tabs, and they would add what is still there.
  // Writing it back as it is only shows whether storage takes anything; if the new bag does not fit, it comes back.
  const all = tidy([...lines, ...old]);
  const kept = v1.get();
  if (v1.set(kept)) v1.clear();
  else moved = true;
  if (!stored.set(all) && !moved) moved = v1.set(kept);
  return all;
}

function forgetV1(): void {
  v1.clear();
  moved = false;
}

function announce(items: CartLine[], cause: CartChangeCause): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<BagChange>(BAG_EVENT, { detail: { items, cause } }));
}

function save(lines: CartLine[], cause: CartChangeCause): void {
  const items = tidy(lines);
  // Storage takes the bag again, with the pieces of version 1 in it.
  if (stored.set(items) && moved) forgetV1();
  announce(items, cause);
}

/** Check the choices first (`checkPersonalisation` in form-checks.ts). The same choices add up. */
export const addLine = (line: CartLine): void =>
  save([...getBag(), { ...line, qty: wholePieces(line.qty) }], 'add');

/**
 * `key` comes from `lineKey`. Below 1 takes the line out. A field that is empty or holds no number changes
 * nothing: somebody is still typing.
 */
export function setLineQty(key: string, typed: number | string): void {
  const qty = typeof typed === 'string' && typed.trim() ? Number(typed) : typed;
  if (typeof qty !== 'number' || Number.isNaN(qty)) return;
  const keep = qty >= 1;
  save(
    getBag().flatMap((l) => (lineKey(l) !== key ? [l] : keep ? [{ ...l, qty }] : [])),
    'qty',
  );
}

export const removeLine = (key: string): void =>
  save(
    getBag().filter((l) => lineKey(l) !== key),
    'remove',
  );

/** Removes instead of writing an empty list: that works in a full storage too (R-26). */
export function clearBag(): void {
  stored.clear();
  forgetV1();
  announce([], 'clear');
}

/** What is left after an order. A bag that cannot be stored may not come back with the ordered pieces. */
export function keepInBag(lines: CartLine[]): void {
  if (!lines.length) return clearBag();
  forgetV1();
  stored.set(lines, true);
  announce(lines, 'remove');
}

/** For the number in the header. */
export const countPieces = (lines: CartLine[] = getBag()): number => lines.reduce((n, l) => n + l.qty, 0);

if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
    stored.reread();
    announce(getBag(), 'sync');
  });
