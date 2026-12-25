// L3-1 step 5: building, sending and answering an order; the free-delivery line (LLD-04 §5, R-12, R-15, R-16).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PHONE, contract, load } from '../contracts/load.mjs';
import { requestProblems } from '../contracts/guards.mjs';
import { next } from '../../src/lib/checkout-machine';
import { computeTotals, type Totals } from '../../src/lib/pricing';
import { orderMessage } from '../../src/lib/whatsapp';

type Json = any;
const { products, settings } = load('pricing-feed').feed;
const cases: Json[] = load('order.create').cases;
const NOW = Date.parse('2026-01-01T06:30:00.000Z');
const FORM = { name: ' Sample Customer', phone: `+91 ${PHONE}`, address: '1 Sample Street, Sample Area', pincode: '110 001' };
const KEYCHAIN = { slug: 'sample-keychain', qty: 1, personalisation: { initials: 'AB', colour: 'Sample colour 1' } };
const RAKHI = { slug: 'sample-rakhi-red', qty: 1 };

let o: typeof import('../../src/lib/checkout-order');
let store: typeof import('../../src/lib/checkout-store');
let bag: typeof import('../../src/lib/bag');
let bodies: Json[];
let raw: string[];

const area = () => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
};
/** The server gives this reply, or the network fails. */
const answer = (reply: Json) =>
  vi.stubGlobal('fetch', async (_u: string, { body }: Json) => {
    raw.push(body);
    bodies.push(JSON.parse(body));
    if (reply instanceof Error) throw reply;
    return new Response(JSON.stringify(reply));
  });
async function send(payload?: Json, opts?: Json) {
  const p = o.sendOrder(payload, opts);
  await vi.runAllTimersAsync();
  return p;
}
const totalsOf = (lines: Json[], more: Json = {}) => computeTotals({ lines, products, settings, now: NOW, ...more }) as Totals;
const build = (lines: Json[], form: Json = {}, more: Json = {}): Json => {
  const all = { ...FORM, ...form };
  const totals = totalsOf(lines, { giftWrap: all.giftWrap, code: all.offerCode, ...more });
  return o.buildOrder({ lines, products, form: all, totals });
};

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW });
  vi.stubEnv('PUBLIC_API_URL', 'https://script.invalid/exec');
  vi.stubGlobal('localStorage', area());
  vi.stubGlobal('sessionStorage', area());
  bodies = [];
  raw = [];
  vi.resetModules();
  o = await import('../../src/lib/checkout-order');
  store = await import('../../src/lib/checkout-store');
  bag = await import('../../src/lib/bag');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('building the payload', () => {
  const problems = (payload: Json) =>
    requestProblems({ v: 1, action: 'order.create', key: 'FAKE-order-key-0000001', buildId: 'x', hp: '', payload });

  it.each([
    ['a small bag', [RAKHI], {}],
    ['choices', [KEYCHAIN, { ...KEYCHAIN, personalisation: { initials: ' CD', colour: 'Sample colour 2' } }], {}],
    ['gift wrap and texts', [KEYCHAIN], { giftWrap: true, giftMessage: 'One.\r\nTwo.', note: '=1+1', city: 'Pune', state: 'MH' }],
    ['an offer code', [KEYCHAIN, RAKHI], { offerCode: 'sampleship' }],
  ])('%s passes the check of the contract', (_n, lines, form) => {
    const r = build(lines, form);
    expect(r.ok).toBe(true);
    expect(problems(r.payload)).toEqual([]);
  });
  it('is exactly the small example', () => {
    expect(build([RAKHI]).payload).toEqual(cases.find((c) => c.id === 'smallest order').request.payload);
  });
  it('is exactly the full example, but for its source', () => {
    const { source, ...want } = cases[0].request.payload;
    const { customer, giftMessage, note } = want;
    expect(build(want.items, { ...customer, giftMessage, note, giftWrap: true }).payload).toEqual(want);
  });
  it('sends a code only when it gives the offer that is shown', () => {
    expect(build([KEYCHAIN, RAKHI], { offerCode: ' sampleship ' }).payload.offerCode).toBe('SAMPLESHIP');
    for (const offerCode of ['SAMPLE10', 'nope!', 'x']) expect(build([RAKHI], { offerCode }).payload).not.toHaveProperty('offerCode');
  });
  it('an applied code that breaks the contract gives a message at the code, not a lost discount (F9)', () => {
    const odd = { ...settings, offers: { auto: [], codes: [{ code: 'NEW', percentOff: 10 }] } };
    const r: Json = o.buildOrder({ lines: [KEYCHAIN], products, form: FORM, totals: totalsOf([KEYCHAIN], { settings: odd, code: 'NEW' }) });
    expect(Object.keys(r.errors)).toEqual(['offerCode']);
  });
  it('names every problem with the path of the contract', () => {
    const r = build([{ ...KEYCHAIN, personalisation: { initials: 'ABCD' } }], { name: '', phone: '1', address: '', pincode: '', note: 'a'.repeat(501) });
    expect(r.ok).toBe(false);
    expect(Object.keys(r.errors)).toEqual([
      'items[0].personalisation.initials', 'items[0].personalisation.colour',
      'customer.name', 'customer.phone', 'customer.address', 'customer.pincode', 'note',
    ]);
    expect(build([{ ...RAKHI, personalisation: { x: 'y' } }]).errors).toHaveProperty(['items[0].personalisation']);
  });
  it('takes the lower limit of the settings for the gift message', () => {
    const totals = totalsOf([RAKHI]);
    const r: Json = o.buildOrder({ lines: [RAKHI], products, form: { ...FORM, giftMessage: 'abcd' }, totals, giftMessageMax: 3 });
    expect(Object.keys(r.errors)).toEqual(['giftMessage']);
  });
  it('never builds an order that is empty, a quote, not priced, too long, or not what the total was made of', () => {
    const go = (lines: Json[], totals: Json) => Object.keys((o.buildOrder({ lines, products, form: FORM, totals }) as Json).errors ?? {});
    expect(go([], totalsOf([]))).toEqual(['items']);
    expect(go([{ ...RAKHI, qty: 26 }], totalsOf([{ ...RAKHI, qty: 26 }]))).toEqual(['items']);
    expect(go([{ slug: 'sample-sold-out', qty: 1 }], totalsOf([{ slug: 'sample-sold-out', qty: 1 }]))).toEqual(['items']);
    expect(go([{ ...RAKHI, qty: 2 }], totalsOf([RAKHI]))).toEqual(['items']);
    expect(go([RAKHI, KEYCHAIN], totalsOf([RAKHI]))).toEqual(['items']);
    const roomy = { ...settings, cart: { bulkPitchQty: 90, quoteAboveQty: 100 } };
    const many = Array(51).fill(RAKHI);
    expect(go(many, totalsOf(many, { settings: roomy }))).toEqual(['items']);
    expect(go(many.slice(1), totalsOf(many.slice(1), { settings: roomy }))).toEqual([]);
  });
});

describe('every example reply leads to the right action', () => {
  const wants: Record<string, Json> = {
    'full order': { event: 'placed' },
    'same key, same message again': { event: 'placed' },
    'same key, same message, order paid since': { event: 'claimed' },
    'same key, same message, order expired since': { event: 'expired' },
    'same key, same message, ordering switched off since': { event: 'placed' },
    'same key, other phone': { event: 'refused', retry: false, known: true },
    'key too short': { event: 'refused', retry: false, known: true },
    'smallest order': { event: 'placed' },
    'fourth order from one phone in an hour': { event: 'placed' },
    'free-delivery code': { event: 'placed' },
    combo: { event: 'placed' },
    'text that looks like a formula': { event: 'placed' },
    'page from another build, same prices': { event: 'placed' },
    'bad pincode': { event: 'fixForm', field: 'customer.pincode' },
    'address with only hidden characters': { event: 'fixForm', field: 'customer.address' },
    'empty bag': { event: 'refused', retry: false },
    'half a piece': { event: 'fixBag', field: 'items[0].qty' },
    'initials too long for this product': { event: 'fixBag', field: 'items[0].personalisation.initials' },
    'choice left out': { event: 'fixBag', field: 'items[0].personalisation.colour' },
    'field the product does not have': { event: 'fixBag', field: 'items[0].personalisation' },
    'personalisation name that is not a name': { event: 'fixBag', field: 'items[0].personalisation' },
    'price went up': { event: 'fixForm', kind: 'prices' },
    'price went up, tab left open': { event: 'fixForm', kind: 'prices' },
    'same total, other parts': { event: 'fixForm', kind: 'prices' },
    'price went up, one piece on two lines': { event: 'fixForm', kind: 'prices' },
    'code expired': { event: 'fixForm', kind: 'prices' },
    'piece sold out': { event: 'fixBag', slugs: ['sample-sold-out'] },
    'piece not in the price list': { event: 'fixBag', slugs: ['sample-gone'] },
    'combo with a sold-out piece inside': { event: 'fixBag', slugs: ['sample-combo-gap'] },
    'large piece': { event: 'needsQuote', reason: 'large-item' },
    'more than 25 pieces': { event: 'needsQuote', reason: 'quantity' },
    'too many orders': { event: 'failed', retry: true },
    'try again': { event: 'failed', retry: true },
    'our fault, or ordering is off': { event: 'refused', retry: false },
    'hidden field filled': { event: 'refused', retry: false },
  };
  it('has every example', () => expect(cases.map((c) => c.id).sort()).toEqual(Object.keys(wants).sort()));

  it.each(cases.map((c) => [c.id, c]))('%s', async (id, c: Json) => {
    answer(c.reply);
    bag.addLine(RAKHI);
    store.saveDraft({ name: 'Sample' });
    const key = store.checkoutKey();
    const step: Json = await send(c.request.payload, { hp: c.request.hp });
    expect(step).toMatchObject(wants[id as string]);
    expect(bodies[0]).toMatchObject({ key, hp: c.request.hp, payload: c.request.payload });
    const screen = next('placing', step.event);
    if (c.reply.ok && c.reply.data.ref) {
      expect(step.order.ref).toBe(c.reply.data.ref);
      const ordered = c.request.payload.items.some((i: Json) => i.slug === RAKHI.slug);
      expect(bag.getBag()).toEqual(ordered ? [] : [RAKHI]);
      expect(store.readDraft()).toEqual({});
    } else {
      expect(['placed', 'paymentClaimed']).not.toContain(screen);
      expect(step).not.toHaveProperty('order');
      expect(bag.getBag()).toHaveLength(1);
      expect(store.readDraft()).toEqual({ name: 'Sample' });
      expect(store.checkoutKey()).toBe(key);
      expect(store.lastOrder(NOW)).toBe(null);
    }
    if ('message' in step) expect(step.message).toMatch(/^[A-Z][^<>{}]{10,220}\.$/);
  });

  it.each([['OFFLINE', new Error('down')], ['BAD_REPLY', 'not an answer']])('%s: Retry and WhatsApp, after two tries of the same bytes', async (_c, reply) => {
    answer(reply);
    const step = await send(build([RAKHI]).payload);
    expect(step).toMatchObject({ event: 'failed', retry: true });
    expect(raw).toHaveLength(2);
    expect(raw[0]).toBe(raw[1]);
    expect(store.pending()).toEqual({ key: bodies[0].key, payload: bodies[0].payload });
  });
  it('an order that comes back with another total asks for no payment', async () => {
    answer({ ...cases[0].reply, data: { ...cases[0].reply.data, total: 1 } });
    expect(await send(build([RAKHI]).payload)).toMatchObject({ event: 'failed', retry: true });
  });
});

describe('one order, one key, one payload (R-12)', () => {
  it('Retry gives the same bytes after the form, the bag and the prices changed', async () => {
    answer(new Error('down'));
    const payload = build([KEYCHAIN], { note: 'First' }).payload;
    await send(payload);
    payload.customer.name = 'Changed';
    store.saveDraft({ name: 'Changed' });
    bag.addLine(RAKHI);
    answer(cases.find((c) => c.id === 'price went up').reply);
    await send();
    expect(raw).toHaveLength(3);
    expect(new Set(raw).size).toBe(1);
  });
  it('a double tap sends once and both get the same answer', async () => {
    answer(cases.find((c) => c.id === 'smallest order').reply);
    const payload = build([RAKHI]).payload;
    const both = [o.sendOrder(payload), o.sendOrder(payload)];
    await vi.runAllTimersAsync();
    const [a, b] = await Promise.all(both);
    expect(raw).toHaveLength(1);
    expect(a).toEqual(b);
    expect(a.event).toBe('placed');
  });
  it('after the first answer the next order goes out with a new key', async () => {
    answer(cases.find((c) => c.id === 'smallest order').reply);
    await send(build([RAKHI]).payload);
    await send(build([RAKHI]).payload);
    expect(bodies).toHaveLength(2);
    expect(bodies[0].key).not.toBe(bodies[1].key);
  });
  it.each([
    ['price went up', null, 'again'],
    ['piece sold out', null, 'again'],
    ['more than 25 pieces', null, 'again'],
    ['too many orders', null, 'again'],
    ['bad pincode', null, 'first'],
    ['try again', 'kept', 'first'],
    ['our fault, or ordering is off', null, 'first'],
    ['hidden field filled', null, 'first'],
    ['same key, other phone', null, 'first'],
  ])('%s: pending %s, the first send time is the %s one', async (id, pending, time) => {
    answer(cases.find((c) => c.id === id).reply);
    const payload = build([RAKHI]).payload;
    await send(payload);
    expect(store.pending()).toEqual(pending && { key: bodies[0].key, payload });
    vi.setSystemTime(NOW + 3_600_000);
    if (id === 'too many orders') expect(store.startSending(undefined, NOW + 3_600_000)).not.toBe(null);
    answer(cases.find((c) => c.id === 'smallest order').reply);
    const step: Json = await send(payload);
    expect(step.order.firstSent - NOW < 3_600_000).toBe(time === 'first');
  });
  it('Retry works after "too many orders"', async () => {
    answer(cases.find((c) => c.id === 'too many orders').reply);
    await send(build([RAKHI]).payload);
    await send();
    expect(raw).toHaveLength(2);
    expect(raw[0]).toBe(raw[1]);
  });
  it('an order first sent more than 72 hours ago asks for no payment', async () => {
    answer(new Error('down'));
    await send(build([RAKHI]).payload);
    vi.setSystemTime(NOW + 73 * 3_600_000);
    answer(cases.find((c) => c.id === 'smallest order').reply);
    expect((await send()).event).toBe('tooOld');
  });
  it('no key, or nothing to send again: WhatsApp only, nothing is sent', async () => {
    answer(cases[0].reply);
    vi.stubGlobal('crypto', {});
    expect(await send(build([RAKHI]).payload)).toMatchObject({ event: 'refused', retry: false });
    vi.unstubAllGlobals();
    vi.stubGlobal('localStorage', area());
    vi.stubGlobal('sessionStorage', area());
    answer(cases[0].reply);
    expect(await send()).toMatchObject({ event: 'refused', retry: false });
    expect(raw).toEqual([]);
  });
});

describe('new prices (F12)', () => {
  const old = products.map((p: Json) => (p.slug === RAKHI.slug ? { ...p, price: 160, discountPercent: 0 } : p));
  const page = (more: Json = {}): Json => ({ lines: [RAKHI], products: old, settings, now: NOW, ...more });
  /** What a page does at each press: it works the totals out again, shows them, and sends them. */
  const press = (totals: Json) =>
    send((o.buildOrder({ lines: [RAKHI], products: old, form: FORM, totals }) as Json).payload);
  const up = () => structuredClone(cases.find((c) => c.id === 'price went up').reply);

  it('after the answer the page shows the new totals by itself, and the next press sends those', async () => {
    expect(o.orderTotals(page())).toEqual(computeTotals(page()));
    answer(up());
    const seen: Json = o.orderTotals(page());
    expect(seen.total).toBe(249);
    expect((await press(seen)).kind).toBe('prices');
    const now: Json = o.orderTotals(page());
    expect(now).toMatchObject({ ...up().error.detail.totals, goods: 180, offer: null });
    expect(now.lines).toMatchObject([{ slug: RAKHI.slug, qty: 1, unitPrice: 180, lineTotal: 180 }]);
    expect(o.addForFreeDelivery(page())).toBe(null);
    answer(cases.find((c) => c.id === 'smallest order').reply);
    expect((await press(now)).event).toBe('placed');
    expect(bodies.at(-1).payload.clientTotals).toEqual(up().error.detail.totals);
  });
  it('totals from before the change are never replaced behind her back', async () => {
    answer(up());
    const seen = o.orderTotals(page());
    await press(seen);
    await press(seen);
    expect(bodies.map((b) => b.payload.clientTotals.total)).toEqual([249, 249]);
  });
  it('a second change follows the first', async () => {
    answer(up());
    await press(o.orderTotals(page()));
    const again = up();
    Object.assign(again.error.detail.totals, { itemsSubtotal: 190, total: 279 });
    answer(again);
    await press(o.orderTotals(page()));
    expect((o.orderTotals(page()) as Json).total).toBe(279);
  });
  it('another bag is worked out as always', async () => {
    answer(up());
    await press(o.orderTotals(page()));
    for (const more of [{ lines: [KEYCHAIN] }, { lines: [KEYCHAIN], giftWrap: true }, { lines: [] }])
      expect(o.orderTotals(page(more))).toEqual(computeTotals(page(more)));
  });
  it('a code that has ended is said and not sent again', async () => {
    const live = { ...settings, offers: { auto: [], codes: [{ code: 'SAMPLE10', percentOff: 10 }] } };
    const input = { lines: [KEYCHAIN], products, settings: live, now: NOW, code: 'sample10' };
    answer(cases.find((c) => c.id === 'code expired').reply);
    const go = (totals: Json) => send((o.buildOrder({ lines: [KEYCHAIN], products, form: FORM, totals }) as Json).payload);
    await go(o.orderTotals(input));
    expect(bodies[0].payload.offerCode).toBe('SAMPLE10');
    const now: Json = o.orderTotals(input);
    expect(now).toMatchObject({ total: 339, discount: 0, offer: null, codeResult: { code: 'SAMPLE10', status: 'expired' } });
    await go(now);
    expect(bodies[1].payload).not.toHaveProperty('offerCode');
  });
  it('an offer the page did not know has its label', async () => {
    const other = up();
    other.error.detail.offerLabel = 'Sample offer';
    answer(other);
    await press(o.orderTotals(page()));
    expect((o.orderTotals(page()) as Json).offer).toMatchObject({ source: 'auto', label: 'Sample offer' });
  });
});

describe('new prices and another bag, code or quote (round 2)', () => {
  const old = products.map((p: Json) => (p.slug === RAKHI.slug ? { ...p, price: 178 } : p)); // 10% off: 161
  const page = (more: Json = {}): Json => ({ lines: [RAKHI], products: old, settings, now: NOW, ...more });
  const press = (input: Json) =>
    send((o.buildOrder({ lines: input.lines, products: input.products, form: { ...FORM, giftWrap: input.giftWrap }, totals: o.orderTotals(input) }) as Json).payload);
  const up = (totals: Json = {}) => {
    const r = structuredClone(cases.find((c) => c.id === 'price went up').reply);
    Object.assign(r.error.detail.totals, totals);
    return r;
  };

  it('a change of the bag keeps the new price of each piece, delivery charge and gift wrap fee', async () => {
    expect(o.orderTotals(page())).toMatchObject({ itemsSubtotal: 161 });
    answer(up({ delivery: 95, wrapFee: 40, total: 315 }));
    await press(page({ giftWrap: true }));
    const two: Json = o.orderTotals(page({ lines: [{ ...RAKHI, qty: 2 }], giftWrap: true }));
    expect(two).toMatchObject({ itemsSubtotal: 360, delivery: 95, wrapFee: 40, total: 495 });
    expect(two.lines[0]).toMatchObject({ unitPrice: 180, lineTotal: 360, fullPrice: false });
    expect((o.orderTotals(page({ lines: [KEYCHAIN, RAKHI] })) as Json).lines.map((l: Json) => l.unitPrice)).toEqual([250, 180]);
    expect(o.addForFreeDelivery(page({ lines: [{ ...RAKHI, qty: 2 }] }))).toBe(null);
    expect(old[0].price).toBe(178); // the data of the page is not touched
  });
  it('a second correction keeps what the first one said about other pieces and about delivery', async () => {
    answer(up({ delivery: 95, total: 275 }));
    await press(page());
    const second = up({ itemsSubtotal: 260, delivery: 0, total: 260 });
    Object.assign(second.error.detail.lines[0], { slug: KEYCHAIN.slug, unitPrice: 260, lineTotal: 260 });
    answer(second);
    await press(page({ lines: [KEYCHAIN] }));
    expect(o.orderTotals(page())).toMatchObject({ itemsSubtotal: 180, delivery: 95 });
  });
  it('a code that gives nothing is part of the bag that was sent', async () => {
    const input = page({ code: 'NOPE' });
    expect((o.orderTotals(input) as Json).codeResult.status).not.toBe('applied');
    answer(up({ delivery: 0, total: 180 }));
    await press(input);
    expect(o.orderTotals(input)).toMatchObject({ delivery: 0, total: 180 });
  });
  it('any new unit price can be reached, with any discount', async () => {
    for (const discountPercent of [0, 1, 10, 33, 50, 70, 99])
      for (const unitPrice of [1, 2, 7, 180, 999]) {
        const input = page({ products: [{ ...old[0], discountPercent }] });
        const r = up();
        Object.assign(r.error.detail.lines[0], { unitPrice, lineTotal: unitPrice });
        answer(r);
        await press(input);
        expect((o.orderTotals({ ...input, lines: [{ ...RAKHI, qty: 2 }] }) as Json).lines[0].unitPrice).toBe(unitPrice);
      }
  });
  it('the correction for one code does not touch another code with the same percentage', async () => {
    const codes = ['SAMPLEX', 'SAMPLEY'].map((code) => ({ code, percentOff: 10 }));
    const input = (code: string) => ({ lines: [KEYCHAIN], products, settings: { ...settings, offers: { auto: [], codes } }, now: NOW, code });
    answer(cases.find((c) => c.id === 'code expired').reply);
    await press(input('samplex'));
    expect(o.orderTotals(input('SampleX '))).toMatchObject({ total: 339, codeResult: { code: 'SAMPLEX', status: 'expired' } });
    expect(o.orderTotals(input('sampley'))).toMatchObject({ discount: 25, codeResult: { code: 'SAMPLEY', status: 'applied' } });
    expect((o.orderTotals({ ...input('x'), code: null }) as Json).codeResult).toBe(null);
  });
  it('after a quote the same bag, or more of it, stays a quote; less of it can be ordered', async () => {
    const say = (input: Json) => o.bagEvent(o.orderTotals(input));
    expect([say(page()), say(page({ lines: [] })), say(page({ lines: [{ ...RAKHI, qty: 26 }] }))]).toEqual(['bagReady', 'bagEmpty', 'bagQuote']);
    expect(say(page({ lines: [{ slug: 'sample-sold-out', qty: 1 }] }))).toBe('bagReady');
    answer(cases.find((c) => c.id === 'large piece').reply);
    const bagOf = (qty: number) => page({ lines: [{ ...RAKHI, qty }, KEYCHAIN] });
    const step = await press(bagOf(2));
    expect(next(next('placing', step.event), say(bagOf(2)))).toBe('quoteOnly');
    expect(o.orderTotals(bagOf(2))).toMatchObject({ quoteOnly: true, quoteReason: 'large-item', total: null, delivery: 0 });
    expect(say(bagOf(3))).toBe('bagQuote');
    expect(say(bagOf(1))).toBe('bagReady');
    expect(o.addForFreeDelivery(bagOf(2))).toBe(null);
    expect((o.buildOrder({ lines: bagOf(2).lines, products, form: FORM, totals: o.orderTotals(bagOf(2)) }) as Json).errors).toHaveProperty('items');
  });
  it('a code the server refuses gives a message at the code', async () => {
    const r = structuredClone(cases.find((c) => c.id === 'bad pincode').reply);
    r.error.field = 'offerCode';
    answer(r);
    expect(await press(page())).toMatchObject({ kind: 'field', event: 'fixForm', field: 'offerCode' });
  });
});

describe('the order for WhatsApp is the one that was sent (round 2)', () => {
  it.each(['try again', 'our fault, or ordering is off', 'same key, other phone'])('%s: its key, total, name and city, whatever the bag and the key are today', async (id) => {
    expect(o.unconfirmedOrder(products)).toBe(null);
    answer(cases.find((c) => c.id === id).reply);
    await send(build([KEYCHAIN], { city: 'Pune' }).payload);
    bag.addLine(RAKHI);
    store.saveDraft({ name: 'Other' });
    expect(o.unconfirmedOrder(products)).toEqual({
      items: o.whatsappItems([KEYCHAIN], products), total: 339, name: 'Sample Customer', city: 'Pune', key: bodies[0].key,
    });
  });
  it('is gone after the order is saved', async () => {
    answer(cases.find((c) => c.id === 'smallest order').reply);
    await send(build([RAKHI]).payload);
    expect(o.unconfirmedOrder(products)).toBe(null);
  });
  it('the text for a page that was loaded again says not to pay yet', () => expect(o.UNCONFIRMED).toMatch(/don't pay yet/));
});

describe('several tabs, one browser (F3)', () => {
  /** Another tab: its own page, the same localStorage. */
  const tab = async () => {
    vi.resetModules();
    vi.stubGlobal('sessionStorage', area());
    return { o: await import('../../src/lib/checkout-order'), store: await import('../../src/lib/checkout-store'), bag: await import('../../src/lib/bag') };
  };
  const run = async <T,>(p: Promise<T>) => (await vi.runAllTimersAsync(), p);
  /** One row for each key; the same key with other details is refused. */
  const shop = () => {
    const rows = new Map<string, string>();
    const handle = ({ key, payload }: Json) => {
      const text = JSON.stringify(payload);
      if (rows.has(key) && rows.get(key) !== text) return cases.find((c) => c.id === 'same key, other phone').reply;
      rows.set(key, text);
      const n = [...rows.keys()].indexOf(key);
      return { ok: true, data: { ref: `TK-000000-FAK${'ABCDE'[n]}`, total: payload.clientTotals.total, status: 'Placed', claimToken: key }, serverTime: '2026-01-01T06:30:00.000Z' };
    };
    return { rows, handle };
  };
  const talk = (f: (b: Json) => Json) =>
    vi.stubGlobal('fetch', async (_u: string, { body }: Json) => {
      const r = f(JSON.parse(body));
      if (r instanceof Error) throw r;
      return new Response(JSON.stringify(r));
    });

  it('both press together: one order, both see it, the bag is emptied once', async () => {
    const { rows, handle } = shop();
    const [one, two] = [await tab(), await tab()];
    one.bag.addLine({ ...RAKHI, qty: 1 });
    talk(handle);
    const { payload } = build([RAKHI]);
    const [a, b]: Json[] = await run(Promise.all([one.o.sendOrder(payload), two.o.sendOrder(payload)]));
    expect([a.event, b.event, a.order.ref]).toEqual(['placed', 'placed', b.order.ref]);
    expect(rows.size).toBe(1);
    expect(one.bag.getBag()).toEqual([]);
  });
  it('both press together with other details: one order, the other is told', async () => {
    const { rows, handle } = shop();
    const [one, two] = [await tab(), await tab()];
    talk(handle);
    const steps: Json[] = await run(Promise.all([one.o.sendOrder(build([RAKHI]).payload), two.o.sendOrder(build([RAKHI], { note: 'x' }).payload)]));
    expect(steps[0].event).toBe('placed');
    expect(steps[1]).toMatchObject({ event: 'refused', retry: false, known: true });
    expect(rows.size).toBe(1);
  });
  it('two real orders one after the other: two orders, without a question', async () => {
    const { rows, handle } = shop();
    talk(handle);
    for (const note of ['one', 'two']) expect((await send(build([RAKHI], { note }).payload)).event).toBe('placed');
    expect(rows.size).toBe(2);
  });
  it.each([[20, true], [25, false]])('a shared phone, %s hours after an answer that was lost: asked first is %s, and both orders exist', async (hours, asked) => {
    const { rows, handle } = shop();
    talk((b) => (handle(b), new Error('lost')));
    await send(build([RAKHI]).payload);
    vi.setSystemTime(NOW + hours * 3_600_000);
    const herSession = globalThis.sessionStorage;
    const two = await tab();
    talk(handle);
    const { payload } = build([KEYCHAIN], { name: 'Other Person' });
    let step: Json = await run(two.o.sendOrder(payload));
    expect(step.known === true).toBe(asked);
    if (asked) {
      expect(rows.size).toBe(1);
      two.store.freshCheckout(); // she says: this is another order
      step = await run(two.o.sendOrder(payload));
    }
    expect(step.event).toBe('placed');
    expect(rows.size).toBe(2);
    // The first tab wakes up and presses Retry: her own order, not a third one.
    vi.stubGlobal('sessionStorage', herSession);
    const late: Json = await send();
    expect(late.order.ref).toBe('TK-000000-FAKA');
    expect(rows.size).toBe(2);
  });
});

describe('the bag for WhatsApp', () => {
  it('has name, number and choices, in the order of the product', () => {
    const line = { ...KEYCHAIN, qty: 2, personalisation: { colour: 'Sample colour 1', initials: 'AB' } };
    expect(o.whatsappItems([line, RAKHI], products)).toEqual([
      { name: 'Sample Keychain', qty: 2, choices: 'Initials: AB, Thread colour: Sample colour 1' },
      { name: 'Sample Rakhi Red', qty: 1 },
    ]);
  });
  it('takes the fields of the product only: never a phone or an address that got in', () => {
    const line = { ...KEYCHAIN, personalisation: { initials: 'AB', phone: PHONE, address: '1 Sample Street' } };
    expect(JSON.stringify(o.whatsappItems([line], products))).not.toMatch(new RegExp(`${PHONE}|Street`));
  });
  it('a piece that is gone keeps its slug', () =>
    expect(o.whatsappItems([{ slug: 'sample-gone', qty: 1 }], products)).toEqual([{ name: 'sample-gone', qty: 1 }]));
  it.each(['too many orders', 'our fault, or ordering is off'])('%s: the order is ready to send there (R-15, R-16)', async (id) => {
    answer(cases.find((c) => c.id === id).reply);
    const { payload } = build([KEYCHAIN]);
    const step: Json = await send(payload);
    expect(step.message).toMatch(/WhatsApp/);
    const text = orderMessage({
      items: o.whatsappItems(payload.items, products), total: payload.clientTotals.total,
      name: payload.customer.name, city: payload.customer.city, key: store.checkoutKey(),
    });
    expect(text).toMatch(/1 x Sample Keychain \(Initials: AB, Thread colour: Sample colour 1\)/);
    expect(text).not.toContain(PHONE);
  });
});

describe('add X more for free delivery', () => {
  const shop = (more: Json = {}) => ({ ...settings, ...more });
  const full = (slug: string, price: number, qty = 1) => ({ p: { slug, price, discountPercent: 0 }, l: { slug, qty } });
  const input = (parts: Json[], s: Json = settings, code?: string) => ({
    products: parts.map((x) => x.p), lines: parts.map((x) => x.l), settings: s, now: NOW, code,
  });
  const reaches = (i: Json, amount: number, pieces = 1) => {
    const each = Math.floor(amount / pieces);
    const extra = Array.from({ length: pieces }, (_, n) => full(`extra-${n}`, n ? each : amount - each * (pieces - 1)));
    const t = computeTotals({ ...i, products: [...i.products, ...extra.map((x) => x.p)], lines: [...i.lines, ...extra.map((x) => x.l)] }) as Totals;
    return t.ok && t.freeDelivery.reached;
  };

  it('the bag of the mockup: 700 needs 48 more, and 500 needs 248, not 199 or 99', () => {
    expect(o.addForFreeDelivery(input([full('a', 700)]))).toBe(48);
    expect(o.addForFreeDelivery(input([full('a', 500)]))).toBe(248);
    expect(o.addForFreeDelivery(input([full('a', 450)]))).toBe(298);
  });
  it('nothing in the shop is at full price: the pieces simply have to reach the line, as the product pages say', () => {
    const sale = (slug: string, price: number, discountPercent: number) => ({ p: { slug, price, discountPercent }, l: { slug, qty: 1 } });
    for (const [price, unit] of [[100, 90], [170, 153], [250, 225], [300, 270]]) {
      expect(o.addForFreeDelivery(input([sale('a', price, 10)])), String(unit)).toBe(599 - unit);
    }
    const other = (p: Json) => ({ ...input([sale('a', 100, 10)]), products: [{ slug: 'a', price: 100, discountPercent: 10 }, { slug: 'b', price: 300, ...p }] });
    expect(o.addForFreeDelivery(other({ status: 'sold_out' }))).toBe(509);
    expect(o.addForFreeDelivery(other({ shippingClass: 'large' }))).toBe(509); // needs a quote: never paid here
    expect(o.addForFreeDelivery(other({}))).toBeGreaterThan(509); // a full-price piece can bring the offer in
  });
  it('is null when delivery is free, never free, for a quote, an empty bag or a bag with a problem', () => {
    const none = (i: Json) => expect(o.addForFreeDelivery(i)).toBe(null);
    none(input([full('a', 900)]));
    none(input([full('a', 100)], shop({ shipping: { standard: 89, freeAbove: 0 } })));
    none(input([full('a', 10, 26)]));
    none(input([full('a', 10, 25)])); // one piece more makes it a quote
    expect(o.addForFreeDelivery(input([full('a', 10, 24)]))).toBe(508);
    none(input([]));
    none({ ...input([full('a', 100)]), products: [] });
    none(input([full('a', 100)], shop({ offers: { auto: null, codes: [] } })));
  });
  it('is null when a little more would lose it again', () => {
    // 15%: free at exactly 599 without the offer, not from 600 on, free again later.
    const s = shop({ offers: { auto: [{ minGoods: 500, percentOff: 15, label: 'x' }], codes: [] } });
    const i = input([full('a', 100)], s);
    expect([reaches(i, 499), reaches(i, 500)]).toEqual([true, false]);
    expect(o.addForFreeDelivery(i)).toBe(null);
  });

  it('is null when delivery costs nothing anyway, and for more than 25 lines (F6, F13)', () => {
    expect(o.addForFreeDelivery(input([full('a', 100)], shop({ shipping: { standard: 0, freeAbove: 599 } })))).toBe(null);
    const roomy = shop({ cart: { bulkPitchQty: 90, quoteAboveQty: 100 } });
    const many = (n: number) => input(Array.from({ length: n }, (_, k) => full(`m-${k}`, 1)), roomy);
    expect(o.addForFreeDelivery(many(25))).toBe(723);
    expect(o.addForFreeDelivery(many(26))).toBe(null);
  });
  it('looks at few amounts: this runs on a phone at every change of the bag', () => {
    let priced = 0;
    const i = input([full('a', 300)]);
    Object.defineProperty(i.products[0], 'price', { get: () => (priced++, 300) });
    expect(o.addForFreeDelivery(i)).toBe(448);
    expect(priced).toBeLessThan(500);
  });

  it('holds for 3000 made-up bags: X gives it, X - 1 does not, and more than X keeps it', () => {
    let seed = 7;
    const pick = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    let shown = 0;
    let hidden = 0;
    for (let n = 0; n < 3000; n++) {
      const s = n % 2 ? settings : shop({
        shipping: { standard: pick(120), freeAbove: 300 + pick(900) },
        offers: {
          auto: Array.from({ length: pick(3) }, () => ({ minGoods: pick(1500), percentOff: 1 + pick(50), label: 'x' })),
          codes: [pick(2) ? { code: 'CODE', percentOff: 1 + pick(40), minGoods: pick(900) } : { code: 'CODE', freeDelivery: true, minGoods: pick(900) }],
        },
      });
      const parts = Array.from({ length: 1 + pick(4) }, (_, k) => {
        const x: Json = full(`p-${k}`, 1 + pick(400), 1 + pick(3));
        if (pick(3) === 0) x.p.discountPercent = 1 + pick(60);
        return x;
      });
      const i = input(parts, s, pick(2) ? 'code' : undefined);
      i.products.push(full('other', 100).p); // the shop has a full-price piece, so the next one can be one
      const x = o.addForFreeDelivery(i);
      const base = computeTotals(i) as Totals;
      if (x === null) {
        if (base.delivery === 0) continue;
        hidden++;
        // Nothing is shown only because an amount that gives it is followed by one that loses it.
        const line = Array.from({ length: 2500 }, (_, k) => reaches(i, k + 1));
        expect([n, line.lastIndexOf(false) > line.indexOf(true)]).toEqual([n, true]);
        continue;
      }
      shown++;
      expect(base.freeDelivery.reached).toBe(false);
      expect([n, x, reaches(i, x), x === 1 ? false : reaches(i, x - 1)]).toEqual([n, x, true, false]);
      for (const more of [1, 2, 7, 60, pick(3000)]) expect([n, x, more, reaches(i, x + more)]).toEqual([n, x, more, true]);
      if (x > 2) expect(reaches(i, x, 2)).toBe(true); // the same amount as two pieces
    }
    expect(shown).toBeGreaterThan(1000);
    expect(hidden).toBeGreaterThan(0);
  });
});

describe('the contract', () => {
  it('has the number of lines this code allows', () =>
    expect(contract.actions['order.create'].fields.items.max).toBe(o.MAX_LINES));
});
