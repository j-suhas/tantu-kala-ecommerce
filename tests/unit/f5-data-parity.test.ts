// F-5 data tester: the live cart (priceInfo + autoCoupon) and the order script (Code.gs) must reach the
// same rupee for every product on sale today. Code.gs runs here as it is, in a sandbox.
// Until F-6 gives Code.gs the whole-number rounding, a red test here means: a product now has a price and
// percent that the site and the Sheet round differently, so good orders would be flagged MISMATCH.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { expect, it } from 'vitest';
import { autoCoupon } from '../../src/lib/coupon';
import { payablePrice } from '../../src/lib/pricing';
import { products } from '../../src/data/products';
import { GET } from '../../src/pages/pricing.json';

const gs: any = vm.createContext({
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) },
});
vm.runInContext(readFileSync('apps-script/Code.gs', 'utf8'), gs);

const feed = await ((GET as any)({}) as Response).json();
const sellable = products.filter((p) => p.status !== 'sold_out');

/** The bag as the cart page builds it (src/scripts/checkout.ts computeTotals; delivery is free today). */
function siteOrder(picks: [any, number][]) {
  const items = picks.map(([p, qty]) => ({ slug: p.slug, name: p.name, price: payablePrice(p), qty }));
  const sub = items.reduce((n, i) => n + i.price * i.qty, 0);
  return { items, payable: sub - (autoCoupon(sub)?.discount ?? 0) + feed.shipping.flat };
}

it('every product on sale costs the same on the site and in Code.gs', () => {
  expect(sellable.length).toBeGreaterThan(0);
  const differ = sellable
    .map((p) => ({ slug: p.slug, site: payablePrice(p), sheet: gs.unitPrice_(feed.products.find((f: any) => f.slug === p.slug)) }))
    .filter((r) => r.site !== r.sheet);
  expect(differ, 'site and order script round these products differently').toEqual([]);
});

it('site total = verified total for every product at 1 to 1000 pieces, and nothing is flagged', () => {
  const wrong: unknown[] = [];
  for (const p of sellable)
    for (let qty = 1; qty <= 1000; qty++) {
      const o = siteOrder([[p, qty]]);
      const verified = gs.expectedTotal_(o, feed);
      if (verified !== o.payable || gs.badLines_(o, feed).length) wrong.push([p.slug, qty, o.payable, verified]);
    }
  expect(wrong).toEqual([]);
});

it('site total = verified total for 5,000 mixed bags', () => {
  let seed = 5; // fixed, so a failure can be repeated
  const next = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const wrong: unknown[] = [];
  let withOffer = 0;
  for (let i = 0; i < 5000; i++) {
    const bag = new Map<any, number>();
    for (let k = 1 + next(6); k > 0; k--) bag.set(sellable[next(sellable.length)], 1 + next(5));
    const o = siteOrder([...bag]);
    const verified = gs.expectedTotal_(o, feed);
    if (o.payable < o.items.reduce((n, l) => n + l.price * l.qty, 0)) withOffer++;
    if (verified !== o.payable || gs.badLines_(o, feed).length) wrong.push([o.items, o.payable, verified]);
  }
  expect(wrong).toEqual([]);
  expect(withOffer).toBeGreaterThan(500); // both sides of the offer line were really tried
  expect(withOffer).toBeLessThan(4500);
});
