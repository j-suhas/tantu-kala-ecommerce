// F-5 data tester: the cart of version 1 and its order script (Code.gs) must reach the
// same rupee for every product on sale today. Code.gs runs here as it is, in a sandbox.
// Until F-6 gives Code.gs the whole-number rounding, a red test here means: a product now has a price and
// percent that the site and the Sheet round differently, so good orders would be flagged MISMATCH.
// It must not turn red when the owner changes a price, the delivery fee or the offer; the variants check that.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { SITE } from '../../src/config/site.mjs';
import { payablePrice } from '../../src/lib/pricing';
import { products } from '../../src/data/products';
import { GET } from '../../src/pages/pricing.json';

vi.setConfig({ testTimeout: 30_000 }); // 30,000 orders per run: 1 to 2 s, more on a busy laptop

const gs: any = vm.createContext({
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) },
});
vm.runInContext(readFileSync('apps-script/Code.gs', 'utf8'), gs);

const readFeed = async () => ((GET as any)({}) as Response).json();
const sellable = products.filter((p) => p.status !== 'sold_out');

/** The offer as the cart of version 1 worked it out (its lib/coupon.ts, removed in L3-3). Pages left open still do. */
function autoCoupon(subtotal: number) {
  const [tier] = SITE.coupons.autoOrderValue.filter((t) => subtotal >= t.minSubtotal).sort((a, b) => b.minSubtotal - a.minSubtotal);
  if (!tier) return null;
  return { percentOff: tier.percentOff, label: tier.label, discount: subtotal - Math.ceil(subtotal * (1 - tier.percentOff / 100)) };
}

/** The bag as that cart page built it. */
function siteOrder(picks: [any, number][]) {
  const items = picks.map(([p, qty]) => ({ slug: p.slug, name: p.name, price: payablePrice(p), qty }));
  const sub = items.reduce((n, i) => n + i.price * i.qty, 0);
  const coupon = autoCoupon(sub);
  const { flat, freeAbove } = SITE.shipping;
  const delivery = freeAbove && sub >= freeAbove ? 0 : flat || 0;
  return { items, coupon, delivery, payable: sub - (coupon?.discount ?? 0) + delivery };
}

/** Orders where site and script disagree: each product at 1 to 1000 pieces, then 5,000 mixed bags. */
function compare(feed: any) {
  const wrong: unknown[] = [];
  const seen = { orders: 0, withOffer: 0, freeDelivery: 0, paidDelivery: 0 };
  const check = (picks: [any, number][]) => {
    const o = siteOrder(picks);
    const verified = gs.expectedTotal_(o, feed);
    if (verified !== o.payable || gs.badLines_(o, feed).length) wrong.push([o.items, o.payable, verified]);
    seen.orders++;
    if (o.coupon) seen.withOffer++;
    if (o.delivery) seen.paidDelivery++;
    else seen.freeDelivery++;
  };
  for (const p of sellable) for (let qty = 1; qty <= 1000; qty++) check([[p, qty]]);
  let seed = 5; // fixed, so a failure can be repeated
  const next = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 5000; i++) {
    const bag = new Map<any, number>();
    for (let k = 1 + next(6); k > 0; k--) bag.set(sellable[next(sellable.length)], 1 + next(5));
    check([...bag]);
  }
  return { wrong, seen };
}

/** Runs with changed settings or a changed product, in memory only, and puts them back. */
async function withChange<T>(target: any, change: object, run: () => T | Promise<T>): Promise<T> {
  const before = { ...target };
  Object.assign(target, change);
  try {
    return await run();
  } finally {
    Object.assign(target, before);
  }
}
const expectAgreement = async () => {
  const { wrong, seen } = compare(await readFeed());
  expect(wrong.slice(0, 5)).toEqual([]);
  expect(seen.orders).toBe(sellable.length * 1000 + 5000);
  // An offer no order here can reach (a very high minimum) is allowed; one that can be reached must show up.
  const largest = Math.max(...sellable.map((p) => payablePrice(p))) * 1000;
  if (SITE.coupons.autoOrderValue.some((t) => t.minSubtotal <= largest)) expect(seen.withOffer).toBeGreaterThan(0);
  else expect(seen.withOffer).toBe(0);
  return seen;
};

describe('site and Code.gs agree today', () => {
  it('every product on sale costs the same on the site and in Code.gs', async () => {
    const feed = await readFeed();
    expect(sellable.length).toBeGreaterThan(0);
    const differ = sellable
      .map((p) => ({ slug: p.slug, site: payablePrice(p), sheet: gs.unitPrice_(feed.products.find((f: any) => f.slug === p.slug)) }))
      .filter((r) => r.site !== r.sheet);
    expect(differ, 'site and order script round these products differently').toEqual([]);
  });

  it('same total for every product at 1 to 1000 pieces and for 5,000 mixed bags, nothing flagged', async () => {
    await expectAgreement();
  });
});

describe('stays green when the owner changes a setting or a price', () => {
  // The free line is taken from the pieces, so there are orders on both sides of it whatever they cost.
  it('delivery 89, free from twice the cheapest piece', () =>
    withChange(SITE, { shipping: { ...SITE.shipping, flat: 89, freeAbove: 2 * Math.min(...sellable.map((p) => payablePrice(p))) } }, async () => {
      const seen = await expectAgreement();
      expect(seen.paidDelivery).toBeGreaterThan(0);
      expect(seen.freeDelivery).toBeGreaterThan(0);
    }));

  it('no automatic offer', () =>
    withChange(SITE, { coupons: { ...SITE.coupons, autoOrderValue: [] } }, expectAgreement));

  // No discount on it, so the two roundings can't differ here whatever the product has today.
  it("one product's price changed", () =>
    withChange(sellable[0], { price: 1000, discountPercent: undefined }, async () => {
      expect((await readFeed()).products.find((f: any) => f.slug === sellable[0].slug).price).toBe(1000);
      await expectAgreement();
    }));
});

describe('turns red when site and Code.gs disagree', () => {
  it('the script is given another price, delivery fee or offer than the site', async () => {
    const feed = await readFeed();
    const slug = sellable[0].slug;
    const disagreeing = {
      price: { ...feed, products: feed.products.map((f: any) => (f.slug === slug ? { ...f, price: f.price + 100 } : f)) },
      delivery: { ...feed, shipping: { ...feed.shipping, flat: feed.shipping.flat + 1, freeAbove: 0 } },
      offer: { ...feed, coupons: { autoOrderValue: [{ minSubtotal: 1, percentOff: 33 }] } },
    };
    for (const [what, other] of Object.entries(disagreeing)) {
      expect(compare(other).wrong.length, what).toBeGreaterThan(0);
    }
  });

  it('Code.gs rounds one piece ₹1 higher', async () => {
    const real = gs.unitPrice_;
    gs.unitPrice_ = (p: any) => real(p) + 1;
    try {
      expect(compare(await readFeed()).wrong.length).toBeGreaterThan(0);
    } finally {
      gs.unitPrice_ = real;
    }
  });
});
