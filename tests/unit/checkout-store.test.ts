// L3-1 step 4: what the browser keeps (LLD-04 §4a and §6, R-12, R-26).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PHONE, contract, load } from '../contracts/load.mjs';

type Json = any;
const HOUR = 3_600_000;
const NOW = Date.parse('2026-01-01T06:30:00.000Z');
const { reply, request } = load('order.create').cases[0];
const payload = request.payload;
const DRAFT = { name: 'Sample Customer', phone: PHONE, address: '1 Sample Street', note: 'Sample note', giftWrap: true };

let s: typeof import('../../src/lib/checkout-store');
let bag: typeof import('../../src/lib/bag');
let local: Map<string, string>;
let session: Map<string, string>;
const area = (map: Map<string, string>, more = {}) => ({
  getItem: (k: string) => map.get(k) ?? null,
  setItem: (k: string, v: string) => void map.set(k, v),
  removeItem: (k: string) => void map.delete(k),
  ...more,
});
const boom = () => {
  throw new Error('refused');
};
const blocked = { getItem: boom, setItem: boom, removeItem: boom };
/** Loading the page again: the modules start fresh, storage stays. */
async function reload(l: Json = area(local), t: Json = area(session)) {
  vi.stubGlobal('localStorage', l);
  vi.stubGlobal('sessionStorage', t);
  vi.resetModules();
  s = await import('../../src/lib/checkout-store');
  bag = await import('../../src/lib/bag');
}
beforeEach(async () => {
  local = new Map();
  session = new Map();
  await reload();
});
afterEach(() => vi.unstubAllGlobals());

describe('the draft', () => {
  it('is kept in this tab only', async () => {
    s.saveDraft(DRAFT);
    await reload();
    expect(s.readDraft()).toEqual(DRAFT);
    expect([...local.values()].join()).not.toContain(DRAFT.name);
  });
  it.each(['nope', 'null', '5', '[]', '{"draft":5}', '{"draft":{"name":5,"giftWrap":"yes","other":"x"}}'])(
    'rubbish %s gives an empty draft',
    async (raw) => {
      session.set('tk_checkout_v2', raw);
      expect(s.readDraft()).toEqual({});
      s.saveDraft({ name: 'A' });
      expect(s.readDraft()).toEqual({ name: 'A' });
    },
  );
});

describe('the key', () => {
  it('is one for the whole checkout, also after loading again (R-12)', async () => {
    const key = s.checkoutKey();
    expect(key).toMatch(new RegExp(contract.rules.token));
    s.saveDraft(DRAFT);
    await reload();
    expect(s.checkoutKey()).toBe(key);
  });
  it('a stored key of the wrong shape is replaced', () => {
    local.set('tk_checkout_key_v2', '{"key":"short"}');
    expect(s.checkoutKey()).toMatch(new RegExp(contract.rules.token));
  });
  it('is null without random bytes, and nothing is sent then', () => {
    vi.stubGlobal('crypto', {});
    expect(s.checkoutKey()).toBe(null);
    expect(s.startSending(payload, NOW)).toBe(null);
    expect(s.pending()).toBe(null);
  });
  it('stays the same while storage is blocked', async () => {
    await reload(blocked, blocked);
    expect(s.checkoutKey()).toBe(s.checkoutKey());
  });
});

describe('sending', () => {
  it('keeps the exact payload; a retry gets the same bytes whatever changed since', async () => {
    const mine = structuredClone(payload);
    const first = s.startSending(mine, NOW)!;
    mine.customer.name = 'Other';
    s.saveDraft({ name: 'Other' });
    await reload();
    expect(s.startSending(undefined, NOW + HOUR)).toEqual(first);
    expect(JSON.stringify(s.pending())).toBe(JSON.stringify(first));
    expect(JSON.stringify(first.payload)).toBe(JSON.stringify(payload));
  });
  it('a new payload takes the place of the one before, with the same key and first send time', () => {
    const { key } = s.startSending(payload, NOW)!;
    const edited = { ...payload, note: 'Edited' };
    expect(s.startSending(edited, NOW + HOUR)).toEqual({ key, payload: edited });
    expect(s.pending()).toEqual({ key, payload: edited });
  });
  it('a retry without a payload sends nothing', () => expect(s.startSending(undefined, NOW)).toBe(null));
  it('the first send time stays with a second send, and starts again after a clear refusal', () => {
    s.startSending(payload, NOW);
    s.startSending(undefined, NOW + HOUR);
    expect(s.orderSaved(reply.data, reply.serverTime, NOW + HOUR).firstSent).toBe(NOW);
    s.startSending(payload, NOW);
    s.forget('firstSent');
    s.startSending(undefined, NOW + HOUR);
    expect(s.orderSaved(reply.data, reply.serverTime, NOW + HOUR).firstSent).toBe(NOW + HOUR);
  });
  it('is pending only while the server may have it', () => {
    expect(s.pending()).toBe(null);
    const sent = s.startSending(payload, NOW);
    expect(s.pending()).toEqual(sent);
    s.forget('firstSent');
    expect(s.pending()).toBe(null);
  });
  it('forgetting the payload keeps the key and the draft', () => {
    s.saveDraft(DRAFT);
    const { key } = s.startSending(payload, NOW)!;
    s.forget('payload');
    expect(s.pending()).toBe(null);
    expect(s.checkoutKey(NOW)).toBe(key);
    expect(s.readDraft()).toEqual(DRAFT);
  });
});

describe('an order that is saved', () => {
  const sent = structuredClone(payload);
  sent.items[0].personalisation.initials = 'ZQX';
  const save = (status = 'Placed') => {
    for (const line of sent.items) bag.addLine(line);
    s.saveDraft(DRAFT);
    s.startSending(sent, NOW);
    return s.orderSaved({ ...reply.data, status }, reply.serverTime, NOW);
  };
  it('a late answer takes nothing back: neither "I\'ve paid" nor a later status, and nothing of another order', () => {
    const kept = () => JSON.parse(local.get('tk_last_order_v2')!);
    const again = (more: object, status = 'Placed') => {
      local.set('tk_last_order_v2', JSON.stringify({ ...reply.data, serverTime: reply.serverTime, firstSent: NOW, ...more }));
      s.startSending(sent, NOW);
      const order = s.orderSaved({ ...reply.data, status }, reply.serverTime, NOW);
      expect(kept()).toEqual(JSON.parse(JSON.stringify(order)));
      return order;
    };
    expect(again({ claimed: 0 })).toMatchObject({ status: 'Placed', claimed: 0 });
    expect(again({ claimed: 5, status: 'Payment claimed' })).toMatchObject({ status: 'Payment claimed', claimed: 5 });
    expect(again({ status: 'Payment claimed' }, 'Paid').status).toBe('Paid'); // the server knows better
    const other = again({ ref: 'TK-000000-FAKB', status: 'Payment claimed', claimed: 5 });
    expect(other.status).toBe('Placed');
    expect(kept()).not.toHaveProperty('claimed');
  });
  it('leaves nothing personal in any storage (R-26)', () => {
    save();
    // Without the random keys: one in a hundred holds "AB" by chance.
    const all = [...local.values(), ...session.values()].join().replace(/"[\w-]{22}"/g, '""');
    for (const text of [...Object.values(payload.customer), payload.note, payload.giftMessage, 'ZQX', 'AB', 'Sample'])
      expect(all).not.toContain(text as string);
    expect(Object.keys(JSON.parse(local.get('tk_last_order_v2')!)).sort()).toEqual(
      ['claimToken', 'firstSent', 'ref', 'serverTime', 'status', 'total'],
    );
    expect(bag.getBag()).toEqual([]);
    expect(s.readDraft()).toEqual({});
  });
  it('gives the next checkout a new key', () => {
    const before = s.checkoutKey();
    save();
    expect(s.checkoutKey()).not.toBe(before);
  });
  it('comes back on a later visit, with its status', async () => {
    save('Paid');
    await reload();
    expect(s.lastOrder(NOW + HOUR)).toEqual({ ...reply.data, status: 'Paid', serverTime: reply.serverTime, firstSent: NOW });
  });
  it('a claim is kept, so the next visit does not ask to pay again', async () => {
    save();
    s.saveStatus(reply.data.ref, 'Payment claimed');
    await reload();
    expect(s.lastOrder(NOW)?.status).toBe('Payment claimed');
  });
  it('is forgotten after 7 days', () => {
    save();
    const days = contract.numbers.lastOrderDays * 24 * HOUR;
    expect(s.lastOrder(NOW + days)).not.toBe(null);
    expect(s.lastOrder(NOW + days + 1)).toBe(null);
    expect(local.has('tk_last_order_v2')).toBe(false);
  });
  it.each(['nope', 'null', '[]', '{}', '{"ref":"<b>","total":1}'])('rubbish %s is no order', (raw) => {
    local.set('tk_last_order_v2', raw);
    expect(s.lastOrder(NOW)).toBe(null);
    expect(() => s.saveStatus(reply.data.ref, 'Paid')).not.toThrow();
  });
  it('a record without its first send time is no order', () => {
    local.set('tk_last_order_v2', JSON.stringify({ ...reply.data, serverTime: reply.serverTime }));
    expect(s.lastOrder(NOW)).toBe(null);
  });
  it('works while the page is open when storage is blocked', async () => {
    await reload(blocked, blocked);
    save();
    expect(s.lastOrder(NOW)?.ref).toBe(reply.data.ref);
    expect(s.readDraft()).toEqual({});
    expect(bag.getBag()).toEqual([]);
  });
});

describe('the age of an order (LLD-04 §4a)', () => {
  const max = contract.numbers.payScreenHours * HOUR;
  const back = contract.numbers.clockSetBackHours * HOUR;
  it.each([
    [0, 'open'],
    [max, 'open'],
    [max + 1, 'late'],
    [-back, 'open'],
    [-back - 1, 'clock'],
    [NaN, 'clock'],
  ])('%s ms later: %s', (ms, want) => expect(s.orderAge(NOW, NOW + ms)).toBe(want));
});

describe('the screen for a saved order', () => {
  const order = (status: string) => ({ ...reply.data, status, serverTime: reply.serverTime, firstSent: NOW });
  it('asks for payment only while Placed and open', () => {
    expect(s.orderEvent(order('Placed'), NOW)).toBe('placed');
    expect(s.orderEvent(order('Placed'), NOW + 73 * HOUR)).toBe('tooOld');
    expect(s.orderEvent(order('Placed'), NOW - 2 * HOUR)).toBe('tooOld');
    expect(s.orderEvent(order('Paid'), NOW + 73 * HOUR)).toBe('claimed');
    expect(s.orderEvent(order('Expired'), NOW + 73 * HOUR)).toBe('expired');
  });
});

describe('one key for the whole browser (F2, F3)', () => {
  const KEYS = 'tk_checkout_key_v2';
  const DAY = 24 * HOUR;
  /** A second tab: its own page and session, the same localStorage. */
  async function newTab() {
    session = new Map();
    await reload();
    return { s, bag };
  }
  it('a new tab has the same key; nothing personal is next to it', async () => {
    const { key } = s.startSending(payload, NOW)!;
    expect(JSON.parse(local.get(KEYS)!)).toEqual({ key, firstSent: NOW, done: [] });
    const two = await newTab();
    expect(two.s.checkoutKey(NOW)).toBe(key);
    expect(two.s.pending()).toBe(null);
  });
  it('goes 24 hours after the first send; an unsent key stays', async () => {
    const key = s.checkoutKey(NOW);
    expect(s.checkoutKey(NOW + 9 * DAY)).toBe(key);
    s.startSending(payload, NOW);
    const two = await newTab();
    expect(two.s.checkoutKey(NOW + DAY)).toBe(key);
    expect(two.s.checkoutKey(NOW + DAY + 1)).not.toBe(key);
  });
  it('Retry keeps the key of its payload, also after 24 hours or when another tab has a newer key', async () => {
    const first = s.startSending(payload, NOW)!;
    const one = s;
    const itsSession = session;
    const two = await newTab();
    two.s.startSending(payload, NOW);
    two.s.orderSaved(reply.data, reply.serverTime, NOW);
    const newer = two.s.checkoutKey(NOW);
    expect(newer).not.toBe(first.key);
    vi.stubGlobal('sessionStorage', area(itsSession));
    expect(one.startSending(undefined, NOW + 2 * DAY)).toEqual(first);
    expect(one.checkoutKey(NOW)).toBe(newer); // its own key is finished
    expect(JSON.parse(local.get(KEYS)!).firstSent).toBe(undefined); // the newer key was not sent
  });
  it('an order saved in one tab gives every open tab the new key', async () => {
    const one = s;
    const key = one.checkoutKey(NOW);
    const two = await newTab();
    two.s.startSending(payload, NOW);
    two.s.orderSaved(reply.data, reply.serverTime, NOW);
    expect(one.checkoutKey(NOW)).toBe(two.s.checkoutKey(NOW));
    expect(one.checkoutKey(NOW)).not.toBe(key);
  });
  it('a fresh checkout has a new key and no payload, and keeps what was typed', () => {
    s.saveDraft(DRAFT);
    const { key } = s.startSending(payload, NOW)!;
    s.freshCheckout();
    expect(s.pending()).toBe(null);
    expect(s.startSending(undefined, NOW)).toBe(null);
    expect(s.checkoutKey(NOW)).not.toBe(key);
    expect(s.readDraft()).toEqual(DRAFT);
  });
  it.each(['setItem', 'getItem'])('%s starts to fail after sending: this page keeps key, payload and time', (what) => {
    const first = s.startSending(payload, NOW)!;
    const more = what === 'setItem' ? { setItem: boom } : blocked;
    vi.stubGlobal('localStorage', area(local, more));
    vi.stubGlobal('sessionStorage', area(session, more));
    expect(s.startSending(undefined, NOW + HOUR)).toEqual(first);
    expect(s.checkoutKey(NOW + HOUR)).toBe(first.key);
    expect(s.orderSaved(reply.data, reply.serverTime, NOW + HOUR).firstSent).toBe(NOW);
    expect(s.checkoutKey(NOW + HOUR)).not.toBe(first.key);
  });
  it('a payload that cannot be stored leaves no older one behind', async () => {
    s.startSending(payload, NOW);
    vi.stubGlobal('sessionStorage', area(session, { setItem: boom }));
    s.startSending({ ...payload, note: 'Edited' }, NOW);
    expect(s.pending()!.payload.note).toBe('Edited');
    await reload();
    expect(s.pending()).toBe(null);
  });
  it('a page whose write failed still sees the key of another tab', () => {
    s.checkoutKey(NOW);
    vi.stubGlobal('localStorage', area(local, { setItem: boom }));
    s.startSending(payload, NOW);
    s.forget('firstSent');
    local.set(KEYS, JSON.stringify({ key: 'n'.repeat(22), done: [] }));
    expect(s.checkoutKey(NOW)).toBe('n'.repeat(22));
  });
  it('rubbish next to the key does no harm', () => {
    local.set(KEYS, JSON.stringify({ key: 'x'.repeat(22), firstSent: 'soon', done: 5 }));
    expect(s.checkoutKey(NOW)).toBe('x'.repeat(22));
    expect(s.startSending(payload, NOW)!.key).toBe('x'.repeat(22));
  });

  describe('what leaves the bag (F4)', () => {
    const item = { slug: 'a', qty: 2, personalisation: { x: 'AB' } };
    const order = { ...payload, items: [item, { slug: 'b', qty: 1 }] };
    const done = () => s.orderSaved(reply.data, reply.serverTime, NOW);
    it('the pieces of the order, by choices and number; the rest stays', () => {
      bag.addLine({ ...item, qty: 3 });
      bag.addLine({ slug: 'a', qty: 2 });
      bag.addLine({ slug: 'b', qty: 1 });
      s.startSending(order, NOW);
      done();
      expect(bag.getBag()).toEqual([{ ...item, qty: 1 }, { slug: 'a', qty: 2 }]);
    });
    it('also when the bag holds the choice as it was typed, or fewer pieces', () => {
      bag.addLine({ slug: 'a', qty: 1, personalisation: { x: ' AB\u200b' } });
      s.startSending(order, NOW);
      done();
      expect(bag.getBag()).toEqual([]);
    });
    it('no more than was ordered, when two lines come to the same', () => {
      bag.addLine({ slug: 'a', qty: 2, personalisation: { x: 'AB' } });
      bag.addLine({ slug: 'a', qty: 2, personalisation: { x: 'AB ' } });
      s.startSending(order, NOW);
      done();
      expect(bag.countPieces()).toBe(2);
    });
    it('only once: the same order answered in a second tab, an hour and one more order later', async () => {
      s.startSending(order, NOW);
      const one = s;
      const two = await newTab();
      for (const l of order.items) two.bag.addLine(l);
      two.s.startSending(order, NOW);
      two.s.orderSaved(reply.data, reply.serverTime, NOW);
      expect(two.bag.getBag()).toEqual([]);
      two.s.startSending(payload, NOW);
      two.s.orderSaved({ ...reply.data, ref: 'TK-000000-FAKB' }, reply.serverTime, NOW);
      two.bag.addLine(item); // wants the same again
      one.startSending(undefined, NOW + HOUR);
      one.orderSaved(reply.data, reply.serverTime, NOW + HOUR);
      expect(two.bag.getBag()).toEqual([item]);
    });
    it('a bag that cannot be written does not come back with the ordered pieces', async () => {
      bag.addLine(item);
      bag.addLine({ slug: 'c', qty: 1 });
      s.startSending(order, NOW);
      vi.stubGlobal('localStorage', area(local, { setItem: boom }));
      done();
      expect(bag.getBag()).toEqual([{ slug: 'c', qty: 1 }]);
      expect([...local.values()].join()).not.toContain('AB');
    });
  });
});

describe('a message without an answer keeps its key in this tab (round 2)', () => {
  const DAY = 24 * HOUR;
  const other = 'n'.repeat(22);
  const replace = () => local.set('tk_checkout_key_v2', JSON.stringify({ key: other, done: [] }));
  it('after 24 hours, and after another tab replaced the shared key, also after a reload', async () => {
    const { key } = s.startSending(payload, NOW)!;
    expect(s.checkoutKey(NOW + 2 * DAY)).toBe(key);
    replace();
    await reload();
    expect(s.checkoutKey(NOW)).toBe(key);
    expect(s.startSending({ ...payload, note: 'Edited' }, NOW)!.key).toBe(key);
  });
  it('also after a refusal: the message goes, its key stays', async () => {
    const sent = s.startSending(payload, NOW)!;
    s.forget('payload');
    expect(s.lastSent()).toEqual(sent);
    replace();
    await reload();
    expect([s.checkoutKey(NOW), s.pending(), s.lastSent()]).toEqual([sent.key, null, null]);
    expect([...session.values()].join()).not.toContain(PHONE);
  });
  it('Retry sends nothing after a refusal; the next message counts again', () => {
    s.startSending(payload, NOW);
    s.forget('payload');
    expect(s.startSending(undefined, NOW)).toBe(null);
    expect(s.pending()).toBe(null);
    const sent = s.startSending({ ...payload, note: 'Edited' }, NOW);
    expect(s.pending()).toEqual(sent);
  });
  it('not when nothing can be saved under it, when it is finished, or when she wants another order', () => {
    s.startSending(payload, NOW);
    s.forget('firstSent');
    replace();
    expect(s.checkoutKey(NOW)).toBe(other);
    const { key } = s.startSending(payload, NOW)!;
    local.set('tk_checkout_key_v2', JSON.stringify({ key: 'm'.repeat(22), done: [key] }));
    expect(s.checkoutKey(NOW)).toBe('m'.repeat(22));
    expect(s.pending()).toBe(null); // another tab has the answer
    s.startSending(payload, NOW);
    s.freshCheckout();
    expect(s.checkoutKey(NOW)).not.toBe('m'.repeat(22));
  });
  it('a full storage keeps at least the key', async () => {
    const { key } = s.startSending(payload, NOW)!;
    const max = JSON.stringify(payload).length;
    const small = { setItem: (k: string, v: string) => (v.length > max ? boom() : void session.set(k, v)) };
    vi.stubGlobal('sessionStorage', area(session, small));
    s.startSending({ ...payload, note: 'Edited' }, NOW);
    replace();
    await reload();
    expect([s.checkoutKey(NOW), s.pending()]).toEqual([key, null]);
  });
});

describe('the first step after a load (round 2)', () => {
  const save = (status = 'Placed') => {
    s.startSending(payload, NOW);
    s.orderSaved({ ...reply.data, status }, reply.serverTime, NOW);
  };
  const first = (bagEvent: Json, now = NOW) => s.firstStep(bagEvent, now).state;
  it('an open order comes first, whatever is in the bag', async () => {
    save();
    for (const e of ['bagEmpty', 'bagReady', 'bagQuote']) expect(first(e)).toBe('placed');
    await reload();
    expect(s.firstStep('bagReady', NOW)).toMatchObject({ state: 'placed', order: { ref: reply.data.ref } });
  });
  it('a message without an answer comes before that: nobody pays the older order by mistake', () => {
    save();
    s.startSending(payload, NOW);
    expect(first('bagReady')).toBe('placeFailed');
    s.forget('payload'); // refused, but the server may have it
    expect(first('bagReady')).toBe('cart');
    const shared = local.get('tk_checkout_key_v2')!;
    local.set('tk_checkout_key_v2', JSON.stringify({ key: 'n'.repeat(22), done: [] })); // another tab took a new key
    expect(first('bagReady')).toBe('cart');
    local.set('tk_checkout_key_v2', shared);
    s.forget('firstSent'); // proven: nothing was saved
    expect(first('bagReady')).toBe('placed');
  });
  it('a message without an answer in a tab that is closed: the bag first, with the way to the older order', async () => {
    save();
    s.startSending(payload, NOW);
    session.clear();
    await reload();
    for (const [e, state] of [['bagEmpty', 'empty'], ['bagReady', 'cart'], ['bagQuote', 'quoteOnly']] as const)
      expect(s.firstStep(e, NOW)).toMatchObject({ state, order: { ref: reply.data.ref } });
    s.startSending(payload, NOW);
    s.orderSaved(reply.data, reply.serverTime, NOW);
    await reload();
    expect(first('bagReady')).toBe('placed'); // answered
  });
  it.each([['Paid', 0, 'paymentClaimed'], ['Expired', 0, 'expired'], ['Cancelled', 0, 'cancelled'], ['Placed', 73 * HOUR, 'closed']])(
    'an order that is %s, %s ms later, waits behind a bag with pieces',
    (status, ms, state) => {
      save(status);
      expect([first('bagEmpty', NOW + ms), first('bagReady', NOW + ms), first('bagQuote', NOW + ms)]).toEqual([state, 'cart', 'quoteOnly']);
      expect(s.firstStep('bagReady', NOW + ms).order).not.toBe(null);
    },
  );
  it('without an order the bag decides', () =>
    expect(['bagEmpty', 'bagReady', 'bagQuote'].map((e) => first(e))).toEqual(['empty', 'cart', 'quoteOnly']));
  it('going to the bag or to a new order leaves the record, so a reload shows it again', async () => {
    save();
    const { next } = await import('../../src/lib/checkout-machine');
    expect(next(next('placed', 'toBag'), 'bagQuote')).toBe('quoteOnly');
    expect(next('cart', s.orderEvent(s.lastOrder(NOW)!, NOW))).toBe('placed');
    await reload();
    expect(first('bagReady')).toBe('placed');
  });
});

describe('two pages of one tab: the first comes back from the memory of the browser (round 2, R-26)', () => {
  let firstPage: typeof s;
  const old = () => [...session.values(), ...local.values()].join();
  /** She types on the first page, opens a second one, orders there, and goes back. */
  beforeEach(async () => {
    s.saveDraft(DRAFT);
    s.startSending(payload, NOW);
    firstPage = s;
    await reload();
    s.startSending(undefined, NOW);
    s.orderSaved(reply.data, reply.serverTime, NOW);
  });
  it.each([true, false])('nothing comes back (page reads again: %s)', async (told) => {
    if (told) firstPage.reread();
    firstPage.saveDraft({ ...DRAFT, note: 'late' });
    expect(old()).not.toContain(PHONE);
    expect(old()).not.toContain(DRAFT.name);
    expect([firstPage.readDraft(), firstPage.pending(), firstPage.lastSent()]).toEqual([{}, null, null]);
    expect(firstPage.startSending(undefined, NOW)).toBe(null);
    expect(firstPage.firstStep('bagEmpty', NOW).state).toBe('placed');
  });
  it('a late draft of the page that ordered does not come back either; the next checkout is kept', () => {
    s.saveDraft(DRAFT);
    expect(old()).not.toContain(DRAFT.name);
    expect(s.readDraft()).toEqual({});
    s.checkoutKey(NOW); // she enters the details again
    s.saveDraft({ name: 'Next' });
    expect(s.readDraft()).toEqual({ name: 'Next' });
    firstPage.checkoutKey(NOW);
    firstPage.saveDraft({ name: 'Third' });
    expect(firstPage.readDraft()).toEqual({ name: 'Third' });
  });
  it('a page loaded after the order keeps what is typed, without any call before', async () => {
    await reload();
    s.saveDraft({ name: 'Next' });
    await reload();
    expect(s.readDraft()).toEqual({ name: 'Next' });
  });
});
describe('reading again without an order in between', () => {
  it('a late answer counts for the message of its own page, not for a newer one', async () => {
    const mine = s.startSending(payload, NOW)!;
    const firstPage = s;
    await reload();
    s.freshCheckout();
    const newer = s.startSending({ ...payload, note: 'Another' }, NOW + HOUR)!;
    expect(newer.key).not.toBe(mine.key);
    firstPage.reread();
    firstPage.forget('firstSent');
    firstPage.forget('payload');
    expect(firstPage.pending()).toEqual(newer);
    firstPage.orderSaved(reply.data, reply.serverTime, NOW + HOUR);
    expect(firstPage.lastOrder(NOW + HOUR)!.firstSent).toBe(NOW);
    expect(JSON.parse(local.get('tk_checkout_key_v2')!).done).toEqual([mine.key]);
  });
  it('takes what a later page of this tab typed, and typing goes on', async () => {
    s.saveDraft({ name: 'One' });
    const firstPage = s;
    await reload();
    s.saveDraft({ name: 'Two' });
    firstPage.reread();
    expect(firstPage.readDraft()).toEqual({ name: 'Two' });
    firstPage.saveDraft({ name: 'Three' });
    expect(firstPage.readDraft()).toEqual({ name: 'Three' });
  });
  it('the browser says so itself: pageshow with persisted', async () => {
    const win = new EventTarget();
    vi.stubGlobal('window', win);
    await reload();
    s.saveDraft({ name: 'One' });
    session.set('tk_checkout_v2', '{"draft":{"name":"Two"}}');
    win.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: false }));
    expect(s.readDraft()).toEqual({ name: 'One' });
    win.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
    expect(s.readDraft()).toEqual({ name: 'Two' });
  });
  it('blocked storage changes nothing; storage that was emptied does', async () => {
    s.saveDraft({ name: 'One' });
    vi.stubGlobal('sessionStorage', blocked);
    s.reread();
    expect(s.readDraft()).toEqual({ name: 'One' });
    vi.stubGlobal('sessionStorage', area(new Map()));
    s.reread();
    s.saveDraft({ name: 'One' });
    expect(s.readDraft()).toEqual({});
  });
});

describe('another tab saved the order of this one (round 3, R-26)', () => {
  const KEY = 'tk_checkout_key_v2';
  const DONE = 'z'.repeat(22);
  /** What the other tab leaves in the storage of the browser. */
  const saveElsewhere = () => {
    const { key } = JSON.parse(session.get('tk_checkout_v2')!).sent;
    local.set(KEY, JSON.stringify({ key: DONE, done: [key] }));
  };
  const heard = (win: EventTarget, key: string | null) => win.dispatchEvent(Object.assign(new Event('storage'), { key }));
  const expectGone = () => {
    expect([...session.values()].join()).not.toMatch(new RegExp(`${PHONE}|${DRAFT.name}`));
    expect([s.readDraft(), s.pending(), s.lastSent()]).toEqual([{}, null, null]);
  };
  let win: EventTarget;
  beforeEach(async () => {
    win = new EventTarget();
    vi.stubGlobal('window', win);
    await reload();
    s.saveDraft(DRAFT);
  });
  it('draft and message go on the first step after a load, and a late draft stays out', async () => {
    s.startSending(payload, NOW);
    saveElsewhere();
    await reload();
    expect(s.firstStep('bagEmpty', NOW).state).toBe('empty');
    expectGone();
    s.saveDraft(DRAFT);
    expectGone();
    expect(s.checkoutKey(NOW)).toBe(DONE);
    s.saveDraft({ name: 'Next' });
    s.firstStep('bagEmpty', NOW);
    expect(s.readDraft()).toEqual({ name: 'Next' });
  });
  it('they go at once when the key changes in an open tab', () => {
    s.startSending(payload, NOW);
    saveElsewhere();
    heard(win, 'tk_cart_v2');
    expect([...session.values()].join()).toContain(PHONE);
    heard(win, KEY);
    expectGone();
  });
  it('a refused message goes too', () => {
    s.startSending(payload, NOW);
    s.forget('payload');
    saveElsewhere();
    heard(win, KEY);
    expectGone();
  });
  it('a draft that was never sent stays (K-6), and so does a message that nobody saved', () => {
    local.set(KEY, JSON.stringify({ key: DONE, done: ['y'.repeat(22)] }));
    heard(win, KEY);
    s.firstStep('bagEmpty', NOW);
    expect(s.readDraft()).toEqual(DRAFT);
    const sent = s.startSending(payload, NOW);
    heard(win, KEY);
    heard(win, null);
    expect([s.readDraft(), s.pending()]).toEqual([DRAFT, sent]);
  });
});
