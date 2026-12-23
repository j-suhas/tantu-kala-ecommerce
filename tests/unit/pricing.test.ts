import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { computeTotals, payablePrice, priceInfo } from '../../src/lib/pricing';
import { SETTINGS } from '../../src/config/settings.mjs';
import fixture from '../fixtures/pricing-cases.json';
import realProducts from '../../src/data/products.json';

const { products, cases } = fixture as any;
const settingsSets = (fixture as any).settings;

const run = (over: Record<string, unknown> = {}) =>
  computeTotals({
    lines: [{ slug: 'test-a', qty: 1 }],
    products,
    settings: settingsSets.default,
    now: '2026-12-23T12:00:00+05:30',
    ...over,
  } as any) as any;

describe('shared pricing fixture', () => {
  it('has at least 40 cases with unique names and known settings', () => {
    expect(cases.length).toBeGreaterThanOrEqual(40);
    expect(new Set(cases.map((c: any) => c.name)).size).toBe(cases.length);
    for (const c of cases) expect(settingsSets[c.settings], c.name).toBeDefined();
  });

  for (const c of cases) {
    it(c.name, () => {
      const settings = settingsSets[c.settings];
      const before = JSON.stringify([products, settings, c.input]);
      const result = computeTotals({ ...c.input, products, settings, now: c.now });
      expect(result).toEqual(c.expected);
      expect(JSON.stringify([products, settings, c.input])).toBe(before); // inputs untouched
    });
  }
});

describe('computeTotals inputs', () => {
  it('takes now as text, a number of milliseconds or a Date', () => {
    const lines = [{ slug: 'test-a', qty: 2 }];
    const at = '2026-12-25T18:30:00Z';
    for (const now of [at, Date.parse(at), new Date(at)]) {
      expect(run({ lines, code: 'DATED', now }).codeResult.status).toBe('expired');
    }
  });

  it('wraps only for a real true, so the text "false" never adds the fee', () => {
    expect(run({ giftWrap: true }).wrapFee).toBe(30);
    for (const giftWrap of ['false', 'true', 1, null, undefined]) {
      expect(run({ giftWrap }).wrapFee).toBe(0);
    }
  });

  it('treats a code that is not text as no code', () => {
    for (const code of [null, undefined, 5, {}, ['TEST10']]) {
      expect(run({ code }).codeResult).toBeNull();
    }
  });

  it('refuses a product whose status nobody knows, and sells one with no status', () => {
    const list = [
      { slug: 'x', price: 10, status: 'archived' },
      { slug: 'y', price: 10 },
    ];
    expect(run({ products: list, lines: [{ slug: 'x', qty: 1 }] }).problems).toEqual([
      { slug: 'x', reason: 'sold-out' },
    ]);
    expect(run({ products: list, lines: [{ slug: 'y', qty: 1 }] }).total).toBe(99);
  });
});

describe('settings defaults', () => {
  it('hold the values from DEFAULTS rows 8 to 13 and no UPI details', () => {
    expect(SETTINGS).toEqual({
      shipping: { standard: 89, freeAbove: 599 },
      giftWrap: { fee: 30 },
      giftMessage: { maxLength: 500 },
      cart: { bulkPitchQty: 10, quoteAboveQty: 25 },
      offers: {
        auto: [{ minGoods: 500, percentOff: 20, label: '20% off orders of ₹500 or more' }],
        codes: [],
      },
    });
    expect(JSON.stringify(SETTINGS)).not.toMatch(/vpa|payee|upi/i);
  });

  it('are never imported by the engine, which takes them as an argument', () => {
    const source = readFileSync(new URL('../../src/lib/pricing.ts', import.meta.url), 'utf8');
    const imports = source.split('\n').filter((l) => /^\s*import\b/.test(l));
    expect(imports.filter((l) => !/^\s*import type\b/.test(l))).toEqual([]);
  });
});

describe('rounding', () => {
  it('priceInfo is exact for every price 1 to 5000 and percent 1 to 90', () => {
    let wrong = 0;
    let oldFormDiffers = 0;
    for (let price = 1; price <= 5000; price++) {
      for (let d = 1; d <= 90; d++) {
        // Exact answer without any division that can go wrong: whole rupees plus one if anything is left.
        const hundredths = price * (100 - d);
        const left = hundredths % 100;
        const exact = (hundredths - left) / 100 + (left > 0 ? 1 : 0);
        if (priceInfo({ price, discountPercent: d } as any).final !== exact) wrong++;
        if (Math.ceil(price * (1 - d / 100)) !== exact) oldFormDiffers++;
      }
    }
    expect({ wrong, oldFormDiffers }).toEqual({ wrong: 0, oldFormDiffers: 2143 });
  });

  it('changes no price in the current products.json', () => {
    const changed = (realProducts as any[]).filter(
      (p) =>
        p.price > 0 &&
        p.discountPercent > 0 &&
        payablePrice(p) !== Math.ceil(p.price * (1 - p.discountPercent / 100)),
    );
    expect(changed.map((p) => p.slug)).toEqual([]);
  });

  it('keeps the shape of priceInfo', () => {
    expect(priceInfo({ price: 179, discountPercent: 10 } as any)).toEqual({
      original: 179,
      final: 162,
      discountPercent: 10,
      hasDiscount: true,
      saving: 17,
    });
    expect(priceInfo({ price: 80 } as any).final).toBe(80);
  });
});
