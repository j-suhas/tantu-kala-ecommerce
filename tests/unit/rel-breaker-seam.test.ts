// Release test (REL, tk-test-breaker): the page, the price list and the order script together, while the shop changes.
// The page logic of src/lib and the real apps-script/*.gs run against each other. A build can go online, a piece can go,
// an answer can get lost and the site can be down at any moment. Whatever happens: nobody is asked for another amount
// than the one that was shown, one key gives one order, and an unchanged shop never sends a customer round in circles.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { computeTotals } from '../../src/lib/pricing';
import { PHONE, load } from '../contracts/load.mjs';
import { NOON, readyScript } from '../gs/harness.mjs';

type Json = any;
const { feed } = load('pricing-feed');
const RUNS = Number(process.env['REL_RUNS'] ?? 150);
const MINUTE = 60_000;
const FORM = { name: 'Sample Customer', phone: PHONE, address: '1 Sample Street, Sample Area', pincode: '110001' };
const CHOICES = { initials: 'ZQX', colour: 'Sample colour 1' };

/** Numbers that look random and are the same in every run. */
function dice(seed: number) {
  let a = seed * 2654435761;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { chance: (p: number) => next() < p, pick: <T>(list: T[]): T => list[Math.floor(next() * list.length)] };
}
type Dice = ReturnType<typeof dice>;

function area() {
  const map = new Map<string, string>();
  return { map, getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
}

/** The shop after one or more changes by the owner. */
function changed(d: Dice, before: Json, id: string): Json {
  const shop = structuredClone(before);
  shop.buildId = id;
  for (let n = d.pick([1, 1, 2, 3]); n > 0; n--) {
    const p = d.pick(shop.products as Json[]);
    const s = shop.settings;
    d.pick([
      () => (p.price = d.pick([1, 99, 180, 200, 250, 501, 799])),
      () => (p.discountPercent = d.pick([0, 0, 10, 33, 99])),
      () => (p.status = d.pick(['available', 'sold_out', 'made_to_order', 'hidden'])),
      () => shop.products.length > 3 && shop.products.splice(shop.products.indexOf(p), 1),
      () => (s.shipping = { standard: d.pick([0, 49, 89, 120]), freeAbove: d.pick([0, 599, 999]) }),
      () => (s.giftWrap.fee = d.pick([0, 30, 45])),
      () => (s.offers.auto = d.pick<Json[]>([[], [{ minGoods: 300, percentOff: 15, label: 'Sample 15% off' }], [{ minGoods: 0, percentOff: 5, label: 'Sample 5% off' }]])),
      () => (s.offers.codes = d.pick<Json[]>([[], [{ code: 'SAMPLE10', percentOff: 10 }], [{ code: 'SAMPLE10', percentOff: 40, minGoods: 200 }, { code: 'SAMPLESHIP', freeDelivery: true }]])),
      () => (s.cart = { bulkPitchQty: 2, quoteAboveQty: d.pick([3, 5, 25]) }),
    ])();
  }
  return shop;
}

let local: Json;
beforeEach(() => {
  vi.useFakeTimers({ now: NOON });
  vi.stubEnv('PUBLIC_API_URL', 'https://script.invalid/exec');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** One customer and one shop. Gives what happened, for the counts at the end. */
async function story(seed: number): Promise<string[]> {
  const d = dice(seed);
  const seen: string[] = [];
  const at = `seed ${seed}`;
  vi.setSystemTime(NOON);
  local = area();
  let builds = 1;
  let shop = structuredClone(feed);
  for (const p of shop.products) if (p.shippingClass === 'large' && d.chance(0.7)) p.shippingClass = 'standard';
  shop.settings.offers.codes[0].validUntil = undefined;
  const s = readyScript();
  let online = true;
  let since = 0; // when the price list last changed, or the site came or went
  const serve = () => {
    s.g.now = Date.now();
    s.g.site = online ? { code: 200, text: JSON.stringify(shop) } : d.pick<Json>([null, { code: 500, text: 'x' }, { code: 200, text: '<html>' }]);
  };
  const world = (p: number) => {
    if (d.chance(p)) {
      shop = changed(d, shop, `build-${++builds}`);
      since = Date.now();
    }
    if (d.chance(p / 3)) {
      online = !online;
      since = Date.now();
    }
    if (d.chance(0.5)) vi.setSystemTime(Date.now() + d.pick([1, 10, 20, 70, 400]) * 1000);
  };
  // Somebody else ordered before: the script knows a list already.
  serve();
  if (d.chance(0.8)) {
    const wrong = { itemsSubtotal: 1, discount: 0, delivery: 0, wrapFee: 0, total: 1 };
    s.post({ v: 1, action: 'order.create', key: 'FAKE-first-key-0000001', buildId: shop.buildId, hp: '', payload: { items: [{ slug: shop.products[0].slug, qty: 1 }], customer: FORM, clientTotals: wrong } });
  }

  vi.stubGlobal('localStorage', local);
  vi.stubGlobal('sessionStorage', area());
  vi.resetModules();
  const o = await import('../../src/lib/checkout-order');
  const store = await import('../../src/lib/checkout-store');
  const bag = await import('../../src/lib/bag');

  const page = structuredClone(shop); // what this tab was loaded with
  const on = page.products.filter((p: Json) => ['available', 'made_to_order'].includes(p.status));
  let lines: Json[] = [];
  for (let n = d.pick([1, 2, 3]); n > 0; n--) {
    const p = d.pick(on as Json[]);
    if (lines.some((l) => l.slug === p.slug)) continue;
    lines.push({ slug: p.slug, qty: d.pick([1, 1, 2, 4]), ...(p.personalisation.length && { personalisation: CHOICES }) });
  }
  local.setItem('tk_cart_v2', JSON.stringify(lines));
  const form: Json = { ...FORM, giftWrap: d.chance(0.4) || undefined, offerCode: d.pick([undefined, 'SAMPLE10', 'SAMPLESHIP']) };
  const totals = (): Json => o.orderTotals({ lines, products: page.products, settings: page.settings, code: form.offerCode, giftWrap: form.giftWrap, now: Date.now() });

  let sent = 0;
  const old: string[] = []; // not expect() in there: the page takes any error of fetch for a lost connection
  let lost = 0.3; // how often the answer does not arrive
  vi.stubGlobal('fetch', async (_: string, { body }: Json) => {
    sent++;
    if (d.chance(lost / 2)) throw new Error('never arrived');
    if (lost) world(0.15); // while the message is on its way
    serve();
    const rowsBefore = s.rows('Orders').length;
    const { buildId: _old, ...message } = JSON.parse(body);
    const reply = s.post({ ...message, buildId: page.buildId });
    // The script may take the list of five minutes ago, never an older one while the site answers.
    if (online && Date.now() - since > 6 * MINUTE && s.rows('Orders').length > rowsBefore) {
      const { items, giftWrap, offerCode: code } = message.payload;
      const now: Json = computeTotals({ lines: items, products: shop.products, settings: shop.settings, giftWrap, code, now: Date.now() });
      if (now.total !== message.payload.clientTotals.total) old.push(`${at}: saved with a price list that is no longer online`);
    }
    if (d.chance(lost)) throw new Error('the answer got lost');
    return new Response(JSON.stringify(reply));
  });
  const press = async (payload?: Json): Promise<Json> => {
    const p = o.sendOrder(payload);
    await vi.runAllTimersAsync();
    return p;
  };

  world(0.8);
  world(0.4);
  let shown = 0; // the total on the button that she pressed
  let step: Json = null;
  let rounds = 0;
  let still = 0; // rounds since the shop last changed and the net last failed
  for (; rounds < 25; rounds++) {
    if (rounds < 6) world(0.35);
    else {
      online = true;
      lost = 0;
      if (still++ === 0) vi.setSystemTime(Date.now() + 2 * MINUTE);
      vi.setSystemTime(Date.now() + 20_000);
      expect(still, `${at}: a shop at rest sends her round in circles, last ${JSON.stringify(step)}`).toBeLessThan(8);
    }
    if (step?.kind === 'failed' && step.retry) step = await press();
    else {
      const t = totals();
      if (!t.ok || t.quoteOnly) {
        seen.push(t.ok ? 'quote' : 'cannot be ordered');
        break;
      }
      if (step?.kind === 'prices') expect(t.total, `${at}: after "Prices were updated" the page shows the total of the script`).toBe(step.detail.totals.total);
      const built: Json = o.buildOrder({ lines, products: page.products, form, totals: t, giftMessageMax: page.settings.giftMessage.maxLength });
      expect(built.ok, `${at}: ${JSON.stringify(built.errors)}`).toBe(true);
      shown = built.payload.clientTotals.total;
      expect(shown).toBe(t.total);
      step = await press(built.payload);
    }
    seen.push(step.kind === 'failed' ? `failed, ${step.retry ? 'retry' : 'WhatsApp'}` : step.kind);
    const rows = s.rows('Orders');
    expect(rows.length, `${at}: one order at most`).toBeLessThanOrEqual(1);
    for (const row of rows) {
      expect(row.total, `${at}: the row has the total of the button`).toBe(shown);
      expect(row.itemsSubtotal - row.discount + row.delivery + row.wrapFee, at).toBe(row.total);
      const items = s.rows('OrderItems').filter((i: Json) => i.ref === row.ref);
      expect(items.reduce((sum: number, i: Json) => sum + i.lineTotal, 0), at).toBe(row.itemsSubtotal);
    }
    if (rows.length) expect(['saved', 'failed'], `${at}: an order is there and the page says ${step.kind}`).toContain(step.kind);
    if (step.kind === 'saved') {
      expect(rows, at).toHaveLength(1);
      expect([step.order.total, step.order.ref], at).toEqual([shown, rows[0].ref]);
      expect(store.lastOrder(Date.now())!.total, at).toBe(shown);
      expect(bag.getBag(), at).toEqual([]);
      break;
    }
    if (step.kind === 'gone') {
      lines = lines.filter((l) => !step.slugs.includes(l.slug));
      local.setItem('tk_cart_v2', JSON.stringify(lines));
      if (!lines.length) break;
    }
    if (step.kind === 'failed' && !step.retry) break;
  }
  expect(old).toEqual([]);
  expect(sent + seen.length, at).toBeGreaterThan(0);
  return seen;
}

it(`${RUNS} customers while the shop changes: the total she saw or a question, never another amount`, async () => {
  const count: Record<string, number> = {};
  for (let seed = 1; seed <= RUNS; seed++) for (const word of await story(seed)) count[word] = (count[word] ?? 0) + 1;
  if (RUNS > 150) console.log(count);
  // The stories do reach every answer, or this test would prove nothing.
  for (const word of ['saved', 'prices', 'gone', 'quote', 'failed, retry']) expect(count[word] ?? 0, word).toBeGreaterThan(5);
  expect(count['failed, WhatsApp'] ?? 0).toBeLessThan(RUNS / 10);
}, 120_000);
