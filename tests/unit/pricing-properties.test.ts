import { describe, expect, it } from 'vitest';
import { computeTotals } from '../../src/lib/pricing';

const CARTS = 60000;

/** Small seeded generator (mulberry32), so every run sees the same carts. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Whole-number ceiling of amount × (100 − percent) / 100, written without a fraction. */
function pay(amount: number, percent: number) {
  const hundredths = amount * (100 - percent);
  const left = hundredths % 100;
  return (hundredths - left) / 100 + (left > 0 ? 1 : 0);
}

describe('random carts', () => {
  it(`keep every money rule over ${CARTS} carts`, () => {
    const next = random(20261223);
    const int = (from: number, to: number) => from + Math.floor(next() * (to - from + 1));
    const seen = { none: 0, auto: 0, percentCode: 0, shipCode: 0, quote: 0, offerDeclined: 0 };
    const broken: string[] = [];

    for (let i = 0; i < CARTS; i++) {
      const products = Array.from({ length: 6 }, (_, n) => ({
        slug: `test-${n}`,
        price: int(1, 700),
        discountPercent: next() < 0.5 ? int(1, 90) : 0,
        status: 'available',
        shippingClass: next() < 0.02 ? 'large' : 'standard',
      }));
      const codePercent = int(1, 50);
      const settings = {
        shipping: { standard: int(0, 150), freeAbove: next() < 0.1 ? 0 : int(1, 1500) },
        giftWrap: { fee: int(0, 60) },
        cart: { bulkPitchQty: 10, quoteAboveQty: 25 },
        offers: {
          auto: [
            { minGoods: 500, percentOff: int(1, 50), label: 'low' },
            { minGoods: 1200, percentOff: int(1, 50), label: 'high' },
          ],
          codes: [
            { code: 'PERCENT', percentOff: codePercent, minGoods: int(0, 600) },
            { code: 'SHIP', freeDelivery: true, minGoods: int(0, 600) },
          ],
        },
      };
      const lines = Array.from({ length: int(1, 4) }, () => ({
        slug: `test-${int(0, 5)}`,
        qty: next() < 0.03 ? int(1, 1000) : int(1, 5),
      }));
      const code = ['', 'PERCENT', 'SHIP', 'NOPE'][int(0, 3)];
      const giftWrap = next() < 0.3;
      const base = { lines, products, settings, giftWrap, now: '2026-12-23T12:00:00+05:30' };

      const t = computeTotals({ ...base, code });
      const plain = computeTotals({ ...base, code: '', settings: { ...settings, offers: { auto: [], codes: [] } } });
      const fail = (rule: string) => broken.push(`cart ${i}: ${rule}`);
      if (!t.ok || !plain.ok) {
        fail('refused a good cart');
        continue;
      }

      // The items, added up again from the price list.
      let subtotal = 0;
      let full = 0;
      let pieces = 0;
      let large = false;
      for (const l of lines) {
        const p = products.find((x) => x.slug === l.slug)!;
        const sum = pay(p.price, p.discountPercent) * l.qty;
        subtotal += sum;
        if (p.discountPercent === 0) full += sum;
        pieces += l.qty;
        if (p.shippingClass === 'large') large = true;
      }
      if (t.itemsSubtotal !== subtotal) fail('items subtotal');

      // One offer only: the whole discount is explained by the one offer shown.
      const percent = t.offer ? t.offer.percentOff : 0;
      if (t.discount !== full - pay(full, percent)) fail('discount is not the one offer shown');
      if (t.offer && percent > 0 && t.offer.freeDelivery) fail('two benefits together');
      if (t.offer?.source === 'code' && t.offer.label !== code) fail('offer from another code');
      if ((t.offer?.source === 'code') !== (t.codeResult?.status === 'applied')) fail('code status');
      if ((code === '') !== (t.codeResult === null)) fail('code without an answer');
      if (t.goods !== subtotal - t.discount) fail('goods');

      if (t.quoteOnly !== (large || pieces > 25)) fail('quote rule');
      if (t.wrapFee !== (giftWrap ? settings.giftWrap.fee : 0)) fail('wrap fee');

      if (t.quoteOnly) {
        seen.quote++;
        if (t.total !== null || t.delivery !== 0) fail('a quote must have no total or delivery');
        continue;
      }

      const { standard, freeAbove } = settings.shipping;
      const free = (freeAbove > 0 && t.goods >= freeAbove) || t.offer?.freeDelivery === true;
      if (t.delivery !== (free ? 0 : standard)) fail('delivery');
      if (t.freeDelivery.reached !== free) fail('free delivery flag');
      if (!free && freeAbove > 0 && t.goods + t.freeDelivery.missing! !== freeAbove) fail('missing');

      const total = t.total!;
      if (!Number.isInteger(total) || total < 0) fail('total is not a whole number of 0 or more');
      if (total !== t.goods + t.delivery + t.wrapFee) fail('parts do not add up to the total');
      if (total > plain.total!) fail('dearer than without an offer');

      // Never below the cheapest single offer: the best percentage on offer, or free delivery.
      const bestPercent = Math.max(
        codePercent,
        settings.offers.auto[0].percentOff,
        settings.offers.auto[1].percentOff,
      );
      const floor = subtotal - (full - pay(full, bestPercent)) + t.wrapFee;
      if (total < floor) fail('below what one offer allows');

      if (!t.offer) seen.none++;
      else if (t.offer.source === 'auto') seen.auto++;
      else if (t.offer.freeDelivery) seen.shipCode++;
      else seen.percentCode++;
      if (!t.offer && full > 0 && subtotal >= 500) seen.offerDeclined++;
    }

    expect(broken.slice(0, 10)).toEqual([]);
    // The carts must really reach every branch, or the checks above prove little.
    for (const [kind, count] of Object.entries(seen)) expect(count, kind).toBeGreaterThan(50);
  });
});
