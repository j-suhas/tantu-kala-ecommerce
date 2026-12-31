// L3-3 part B, tk-test-breaker, seed L3-3-b. A name says what must be true. F: fails at 780f0b6, that is the finding. H: held.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { orderAddresses, BuildStop } from '../../scripts/build-target.mjs';
import { promoBarText } from '../../src/components/campaign/promo';
import { withPieces } from '../../src/components/campaign/pieces';
import { SETTINGS } from '../../src/config/settings.mjs';
import { oldOrder } from '../../src/components/checkout/old-order';

const V1 = 'tk_cart_v1';
const V2 = 'tk_cart_v2';
let store: Map<string, string>;
let room = Infinity;
/** Storage with a size, as in a browser: setItem throws when the new value does not fit, and leaves the old one. */
const area = (on: { get?: (k: string) => void; set?: (k: string) => void } = {}) => ({
  getItem: (k: string) => { on.get?.(k); return store.get(k) ?? null; },
  setItem: (k: string, v: string) => {
    const others = [...store].filter(([key]) => key !== k).reduce((n, [key, val]) => n + key.length + val.length, 0);
    if (others + k.length + v.length > room) throw new Error('full');
    store.set(k, v);
    on.set?.(k);
  },
  removeItem: (k: string) => void store.delete(k),
});
/** A page: its own copy of the module, the same storage. */
async function page(a = area()) {
  vi.stubGlobal('localStorage', a);
  vi.stubGlobal('window', new EventTarget());
  vi.resetModules();
  return import('../../src/lib/bag');
}
const old = [{ slug: 'a', name: 'Sample A', price: 100, qty: 2 }, { slug: 'b', name: 'Sample B', price: 50, qty: 1 }];
const size = () => [...store].reduce((n, [k, v]) => n + k.length + v.length, 0);
afterEach(() => { vi.unstubAllGlobals(); room = Infinity; });

describe('the cart of version 1 moves while storage is full', () => {
  it('F4a: there is room again before the next change: the pieces are not doubled by the next page', async () => {
    store = new Map([[V1, JSON.stringify(old)]]);
    room = size() + 10; // no room for a second cart
    const first = await page();
    expect(first.countPieces()).toBe(3);
    room = Infinity; // another tab made room
    first.addLine({ slug: 'c', qty: 1 });
    expect(first.countPieces()).toBe(4);
    expect((await page()).getBag()).toEqual([{ slug: 'a', qty: 2 }, { slug: 'b', qty: 1 }, { slug: 'c', qty: 1 }]);
  });
  it('F4b: she takes a piece out and what is left fits: it does not come back, nothing doubles', async () => {
    store = new Map([[V1, JSON.stringify(old)]]);
    room = size() + V2.length + 24; // one line fits, two do not
    const first = await page();
    first.removeLine(first.lineKey({ slug: 'b', qty: 1 }));
    expect(first.getBag()).toEqual([{ slug: 'a', qty: 2 }]);
    expect((await page()).getBag()).toEqual([{ slug: 'a', qty: 2 }]);
  });
  it('F4c: after an order, with a piece left that was added meanwhile: the ordered pieces do not come back', async () => {
    store = new Map([[V1, JSON.stringify(old)]]);
    room = size() + 10;
    const first = await page();
    first.getBag();
    first.keepInBag([{ slug: 'c', qty: 1 }]); // what checkout-store does when the order is saved
    expect((await page()).getBag()).toEqual([{ slug: 'c', qty: 1 }]);
  });
  it('the new cart does not fit where the old one was: the pieces are still there on the next page, once', async () => {
    store = new Map([[V1, JSON.stringify([{ slug: 'a', qty: 2 }])], [V2, JSON.stringify([{ slug: 'b', qty: 1 }])], ['x', '']]);
    const a = area();
    const refuse = a.setItem;
    a.setItem = (k, v) => { if (k === V2) throw new Error('full'); refuse(k, v); };
    const both = [{ slug: 'b', qty: 1 }, { slug: 'a', qty: 2 }];
    const first = await page(a);
    expect([first.getBag(), first.getBag()]).toEqual([both, both]);
    expect((await page()).getBag()).toEqual(both);
  });
  it('storage takes nothing while the cart moves and while the order is saved: the ordered pieces do not come back', async () => {
    store = new Map([[V1, JSON.stringify(old)]]);
    const a = area();
    a.setItem = () => { throw new Error('full'); };
    const first = await page(a);
    first.getBag();
    first.keepInBag([{ slug: 'c', qty: 1 }]);
    expect((await page()).getBag()).toEqual([]);
  });
  it('H: after an order of everything nothing comes back', async () => {
    store = new Map([[V1, JSON.stringify(old)]]);
    room = size() + 10;
    const first = await page();
    first.getBag();
    first.keepInBag([]);
    expect((await page()).getBag()).toEqual([]);
  });
});

describe('two tabs', () => {
  it('F1: the second tab reads between the two steps of the first (new cart written, old one not gone yet): 3 pieces, not 6', async () => {
    store = new Map([[V1, JSON.stringify(old)]]);
    const second = await page();
    let count = 0;
    const first = await page(area({ set: (k) => { if (k === V2 && !count) { count = 1; second.getBag(); } } }));
    first.getBag();
    expect((await page()).countPieces()).toBe(3);
  });
});

describe('the addresses of the live site', () => {
  const main = { WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' };
  const real = (n: string) => `https://script.google.com/macros/s/${n}-${'0'.repeat(40)}/exec`;
  const OLD = real('OLD');
  it('H: two real scripts build', () => expect(orderAddresses(main, { PUBLIC_API_URL: real('NEW'), PUBLIC_ORDER_WEBHOOK_URL: OLD }).api).toBe(real('NEW')));
  it.each([
    ['an example that was never filled in', 'https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec'],
    ['a word', 'later'],
    ['another host, which the policy of the shop blocks', `https://example.com/macros/s/${'0'.repeat(40)}/exec`],
    ['http, which the policy blocks too', real('NEW').replace('https', 'http')],
    ['the /dev address, which works only for the owner', real('NEW').replace('/exec', '/dev')],
    ['the address of the editor', `https://script.google.com/home/projects/${'0'.repeat(40)}/edit`],
    ['cut off, without /exec', real('NEW').replace('/exec', '')],
  ])('F3: main stops for PUBLIC_API_URL = %s, as it does for PREVIEW_API_URL', (_, url) => {
    expect(() => orderAddresses(main, { PUBLIC_API_URL: url, PUBLIC_ORDER_WEBHOOK_URL: OLD })).toThrow(BuildStop);
  });
  it('F3: main stops when the new cart got the address of the old script (GO-LIVE-SHEET step 10: "another address than the old one, and that is right")', () => {
    expect(() => orderAddresses(main, { PUBLIC_API_URL: OLD, PUBLIC_ORDER_WEBHOOK_URL: OLD })).toThrow(BuildStop);
  });
});

describe('stock 0 and the offer bar', () => {
  const p = (more = {}) => ({ slug: 'a', price: 600, status: 'available', tags: ['occasion:sample'], ...more });
  const NOW = Date.parse('2026-12-26T10:00:00Z');
  it('H: an available piece with stock 0 brings no offer', () => expect(promoBarText([p({ stock: 0 })] as any, SETTINGS as any, NOW)).toBeNull());
  it('F5: neither does a made-to-order piece with stock 0: every page and the cart say it is sold out', () => {
    for (const status of ['made-to-order', 'made_to_order']) expect(promoBarText([p({ status, stock: 0 })] as any, SETTINGS as any, NOW)).toBeNull();
  });
  it('F6: a festival whose only piece has stock 0 is hidden, as with "sold-out"', () => {
    const c = [{ occasionTag: 'occasion:sample' }];
    expect(withPieces(c, [p({ status: 'sold-out' })])).toEqual([]);
    expect(withPieces(c, [p({ stock: 0 })] as any)).toEqual([]);
  });
});

it('F8: an old order "from the future" does not stay above the cart for years', () => {
  const now = Date.parse('2026-12-26T10:00:00Z');
  expect(oldOrder({ ref: 'TK-2612-ABCD', payable: 360, ts: now + 400 * 864e5 }, now)).toBeNull();
});
