// L3-1 step 1: the new bag (LLD-04 §6, brief part A 1).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Json = any;
const V1 = 'tk_cart_v1';
const V2 = 'tk_cart_v2';

let bag: typeof import('../../src/lib/bag');
let store: Map<string, string>;
let heard: Json[];
let win: EventTarget;

const storage = (more = {}) => ({
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  ...more,
});
const boom = () => {
  throw new Error('refused');
};
const saved = () => JSON.parse(store.get(V2) ?? 'null');
async function load(area: Json = storage()) {
  vi.stubGlobal('localStorage', area);
  win = new EventTarget();
  vi.stubGlobal('window', win);
  heard = [];
  win.addEventListener('cart:changed', (e: Json) => heard.push(e.detail));
  vi.resetModules();
  bag = await import('../../src/lib/bag');
}
const otherTab = (key: string | null) =>
  win.dispatchEvent(Object.assign(new Event('storage'), { key }));

beforeEach(async () => {
  store = new Map();
  await load();
});
afterEach(() => vi.unstubAllGlobals());

describe('adding pieces', () => {
  it('keeps slug and quantity only, and says so', () => {
    bag.addLine({ slug: 'a', qty: 2, name: 'Sample', price: 100 } as Json);
    expect(saved()).toEqual([{ slug: 'a', qty: 2 }]);
    expect(heard).toEqual([{ items: [{ slug: 'a', qty: 2 }], cause: 'add' }]);
  });

  it('adds up the same choices, in whatever order they come', () => {
    bag.addLine({ slug: 'a', qty: 1, personalisation: { initials: 'AB', colour: 'Red' } });
    bag.addLine({ slug: 'a', qty: 2, personalisation: { colour: 'Red', initials: 'AB' } });
    expect(bag.getBag()).toEqual([
      { slug: 'a', qty: 3, personalisation: { initials: 'AB', colour: 'Red' } },
    ]);
  });

  it('keeps different choices, and no choices, apart', () => {
    bag.addLine({ slug: 'a', qty: 1, personalisation: { initials: 'AB' } });
    bag.addLine({ slug: 'a', qty: 1, personalisation: { initials: 'CD' } });
    bag.addLine({ slug: 'a', qty: 1 });
    bag.addLine({ slug: 'a', qty: 1, personalisation: {} });
    expect(bag.getBag().map((l) => l.qty)).toEqual([1, 1, 2]);
    expect(bag.countPieces()).toBe(4);
  });

  it('two lines whose choices read alike are not mixed up', () => {
    bag.addLine({ slug: 'a', qty: 1, personalisation: { x: 'b,y:c' } });
    bag.addLine({ slug: 'a', qty: 1, personalisation: { x: 'b', y: 'c' } });
    expect(bag.getBag()).toHaveLength(2);
  });

  it.each([
    [0, 1],
    [-2, 1],
    [2.7, 2],
    [NaN, 1],
    [1000, 1000],
    [1001, 1000],
  ])('quantity %s becomes %s', (qty, want) => {
    bag.addLine({ slug: 'a', qty });
    expect(bag.getBag()[0].qty).toBe(want);
  });

  it('never goes over 1000 by adding', () => {
    bag.addLine({ slug: 'a', qty: 999 });
    bag.addLine({ slug: 'a', qty: 5 });
    expect(bag.getBag()[0].qty).toBe(1000);
  });
});

describe('changing one line', () => {
  beforeEach(() => {
    bag.addLine({ slug: 'a', qty: 1, personalisation: { initials: 'AB' } });
    bag.addLine({ slug: 'a', qty: 1, personalisation: { initials: 'CD' } });
    heard.length = 0;
  });
  const key = () => bag.lineKey(bag.getBag()[1]);

  it('sets the quantity of that line only', () => {
    bag.setLineQty(key(), 7);
    expect(bag.getBag().map((l) => l.qty)).toEqual([1, 7]);
    expect(heard[0].cause).toBe('qty');
    bag.setLineQty(key(), 1001);
    expect(bag.getBag()[1].qty).toBe(1000);
  });
  it.each([0, -1, 0.5])('quantity %s takes the line out', (qty) => {
    bag.setLineQty(key(), qty);
    expect(bag.getBag()).toEqual([{ slug: 'a', qty: 1, personalisation: { initials: 'AB' } }]);
  });
  it.each(['', '  ', 'two', undefined, null, NaN])('an empty or odd field (%j) changes nothing', (typed) => {
    const before = bag.getBag();
    bag.setLineQty(key(), typed as Json);
    expect(bag.getBag()).toEqual(before);
    expect(heard).toEqual([]);
  });
  it('a typed number counts', () => {
    bag.setLineQty(key(), ' 4 ');
    expect(bag.getBag()[1].qty).toBe(4);
  });
  it('removes that line only', () => {
    bag.removeLine(key());
    expect(bag.getBag()).toHaveLength(1);
    expect(heard[0].cause).toBe('remove');
  });
  it('clears everything, also the choices (R-26)', () => {
    store.set(V1, '[]');
    bag.clearBag();
    expect(bag.getBag()).toEqual([]);
    expect([...store.values()].join()).not.toMatch(/AB|CD/);
    expect(store.has(V1)).toBe(false);
    expect(heard[0]).toEqual({ items: [], cause: 'clear' });
  });
});

describe('the v1 bag', () => {
  const old = JSON.stringify([
    { slug: 'a', name: 'Sample A', price: 100, qty: 2 },
    { slug: 'b', name: 'Sample B', price: 50, qty: 0 },
  ]);
  it('is moved over once', () => {
    store.set(V1, old);
    const want = [
      { slug: 'a', qty: 2 },
      { slug: 'b', qty: 1 },
    ];
    expect(bag.getBag()).toEqual(want);
    expect(saved()).toEqual(want);
    expect(store.has(V1)).toBe(false);
  });
  it('a page of version 1 that stayed open fills it later: the pieces join the v2 bag, once', () => {
    store.set(V2, JSON.stringify([{ slug: 'a', qty: 1 }, { slug: 'c', qty: 1 }]));
    store.set(V1, old);
    const want = [
      { slug: 'a', qty: 3 },
      { slug: 'c', qty: 1 },
      { slug: 'b', qty: 1 },
    ];
    expect(bag.getBag()).toEqual(want);
    expect(bag.getBag()).toEqual(want);
    expect(saved()).toEqual(want);
    expect(store.has(V1)).toBe(false);
  });
  it('stays where it is when the new one cannot be written', async () => {
    store.set(V1, old);
    await load(storage({ setItem: boom }));
    expect(bag.countPieces()).toBe(3);
    expect(bag.countPieces()).toBe(3); // not added again
    expect(store.get(V1)).toBe(old);
  });
  it('does not come back after an order when storage is full', async () => {
    store.set(V1, old);
    await load(storage({ setItem: boom }));
    bag.getBag();
    bag.clearBag();
    await load(storage({ setItem: boom }));
    expect(bag.getBag()).toEqual([]);
  });
});

describe('storage that does not work', () => {
  it.each([
    'not json', 'null', '5', '{}', '"a"', '[null,1,"a",[]]', '[{"slug":"A b","qty":1}]',
    '[{"slug":"a"}]', '[{"slug":"a","qty":"2"}]', '[{"slug":7,"qty":2}]',
  ])('rubbish %s is an empty bag', (raw) => {
    store.set(V2, raw);
    expect(bag.getBag()).toEqual([]);
    bag.addLine({ slug: 'b', qty: 1 });
    expect(bag.getBag()).toEqual([{ slug: 'b', qty: 1 }]);
  });
  it('drops choices that are no text, and unsafe names', () => {
    store.set(V2, '[{"slug":"a","qty":1,"personalisation":{"x":1,"__proto__":"p","ok":"v"}},{"slug":"b","qty":1,"personalisation":[1]}]');
    expect(bag.getBag()).toEqual([
      { slug: 'a', qty: 1, personalisation: { ok: 'v' } },
      { slug: 'b', qty: 1 },
    ]);
  });
  it('joins two stored lines that are the same', () => {
    store.set(V2, '[{"slug":"a","qty":1},{"slug":"a","qty":2}]');
    expect(bag.getBag()).toEqual([{ slug: 'a', qty: 3 }]);
  });
  it('blocked storage: the bag works while the page is open', async () => {
    await load({ getItem: boom, setItem: boom, removeItem: boom });
    expect(bag.getBag()).toEqual([]);
    bag.addLine({ slug: 'a', qty: 1 });
    bag.addLine({ slug: 'a', qty: 1 });
    expect(bag.getBag()).toEqual([{ slug: 'a', qty: 2 }]);
    bag.clearBag();
    expect(bag.getBag()).toEqual([]);
  });
  it('no storage and no window at all (the build)', async () => {
    vi.unstubAllGlobals();
    vi.resetModules();
    bag = await import('../../src/lib/bag');
    expect(bag.getBag()).toEqual([]);
    expect(() => bag.addLine({ slug: 'a', qty: 1 })).not.toThrow();
  });
});

describe('another tab', () => {
  it.each([V2, null])('a change of %s is announced', (key) => {
    store.set(V2, '[{"slug":"b","qty":1}]');
    otherTab(key);
    expect(heard).toEqual([{ items: [{ slug: 'b', qty: 1 }], cause: 'sync' }]);
  });
  it('other keys are not', () => {
    otherTab('tk_events_v2');
    expect(heard).toEqual([]);
  });
  it('wins over a bag that only this page holds', async () => {
    await load(storage({ setItem: boom }));
    bag.addLine({ slug: 'a', qty: 1 });
    otherTab(V2); // ordered there: the bag is empty now
    expect(bag.getBag()).toEqual([]);
  });
});
