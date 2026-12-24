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

/** What the engine refused with, or "ok". */
const reasonOf = (over: Record<string, unknown>) => {
  const r = run(over);
  return r.ok ? 'ok' : r.problems.map((p: any) => p.reason).join();
};

describe('bad input is refused and never throws', () => {
  it('a time that is not a time, with and without a code', () => {
    const bad = ['', 'garbage', '2026-12-23', '2026-13-45T00:00:00Z', NaN, Infinity, 8.64e15, null, undefined, true, {}, new Date(NaN)];
    for (const now of bad) {
      for (const code of ['', 'TEST10', 'NOPE1']) expect(reasonOf({ now, code }), String(now)).toBe('bad-time');
    }
  });

  it('missing lines, products or settings', () => {
    for (const lines of [null, undefined, 'x', {}]) expect(reasonOf({ lines })).toBe('empty-cart');
    for (const line of [null, undefined, 5, 'x']) expect(reasonOf({ lines: [line] })).toBe('unknown');
    for (const list of [null, undefined, {}, [], [null]]) expect(reasonOf({ products: list })).toBe('unknown');
    expect(run({ products: [null, { slug: 'test-a', price: 100 }] }).total).toBe(189);
    for (const settings of [null, undefined, {}, [], 'x']) expect(reasonOf({ settings })).toBe('bad-settings');
  });

  const good = settingsSets.default;
  const wholeNumbers: [string, (v: unknown) => object, number][] = [
    ['shipping.standard', (v) => ({ ...good, shipping: { ...good.shipping, standard: v } }), 0],
    ['shipping.freeAbove', (v) => ({ ...good, shipping: { ...good.shipping, freeAbove: v } }), 0],
    ['giftWrap.fee', (v) => ({ ...good, giftWrap: { fee: v } }), 0],
    ['cart.bulkPitchQty', (v) => ({ ...good, cart: { ...good.cart, bulkPitchQty: v } }), 1],
    ['cart.quoteAboveQty', (v) => ({ ...good, cart: { ...good.cart, quoteAboveQty: v } }), 1],
    ['offers.auto minGoods', (v) => ({ ...good, offers: { auto: [{ minGoods: v, percentOff: 20, label: 'x' }], codes: [] } }), 0],
    ['offers.auto percentOff', (v) => ({ ...good, offers: { auto: [{ minGoods: 9999, percentOff: v, label: 'x' }], codes: [] } }), 1],
    ['offers.codes percentOff', (v) => ({ ...good, offers: { auto: [], codes: [{ code: 'X', percentOff: v }] } }), 1],
  ];
  for (const [name, withValue, lowest] of wholeNumbers) {
    it(`settings: ${name} must be a whole number of ${lowest} or more`, () => {
      expect(reasonOf({ settings: withValue(lowest) })).toBe('ok');
      for (const v of [lowest - 1, 1.5, NaN, Infinity, '1', '', null, undefined, true, [1], {}]) {
        expect(reasonOf({ settings: withValue(v) }), String(v)).toBe('bad-settings');
      }
    });
  }

  it('settings: percentages stop at 99', () => {
    for (const [name, withValue] of wholeNumbers.filter(([n]) => n.endsWith('percentOff'))) {
      expect(reasonOf({ settings: withValue(99) }), name).toBe('ok');
      expect(reasonOf({ settings: withValue(100) }), name).toBe('bad-settings');
    }
  });

  it('settings: a code needs capitals, one benefit and real dates', () => {
    const withCode = (c: unknown) => reasonOf({ settings: { ...good, offers: { auto: [], codes: [c] } } });
    const ten = { code: 'TEN', percentOff: 10 };
    for (const c of [ten, { code: 'S', freeDelivery: true }, { ...ten, freeDelivery: false }, { ...ten, minGoods: null }, { ...ten, validFrom: '2028-02-29' }]) {
      expect(withCode(c), JSON.stringify(c)).toBe('ok');
    }
    const bad = [
      null, 'TEN', {}, { percentOff: 10 }, { code: '', percentOff: 10 }, { code: 'ten', percentOff: 10 }, { code: ' TEN', percentOff: 10 }, { code: 10, percentOff: 10 },
      { code: 'TEN' }, { ...ten, freeDelivery: true }, { code: 'S', freeDelivery: false }, { code: 'S', freeDelivery: 'yes' }, { ...ten, freeDelivery: 'no' },
      { ...ten, minGoods: -1 }, { ...ten, minGoods: '300' },
      { ...ten, validUntil: '2026-12-5' }, { ...ten, validUntil: '31-12-2026' }, { ...ten, validUntil: '2026-02-30' }, { ...ten, validFrom: 20261231 }, { ...ten, validFrom: '' },
    ];
    for (const c of bad) expect(withCode(c), JSON.stringify(c)).toBe('bad-settings');
  });
});

describe('priceInfo and the engine refuse the same prices', () => {
  it('shows ₹0, which the cards leave blank, whenever the engine would refuse', () => {
    for (const price of [null, undefined, 0, -5, 99.5, '100', NaN, Infinity, 100]) {
      for (const discountPercent of [undefined, null, 0, 1, 10, 99, 100, 150, -10, 13.6, NaN, '20', '20%', '', [20], true, false, {}]) {
        const p = { slug: 'x', price, discountPercent } as any;
        const shown = priceInfo(p);
        const charged = run({ products: [p], lines: [{ slug: 'x', qty: 1 }] });
        const label = `${String(price)} less ${JSON.stringify(discountPercent)}`;
        expect(shown.final, label).toBe(charged.ok ? charged.lines[0].unitPrice : 0);
        expect(payablePrice(p), label).toBe(shown.final);
        if (!charged.ok) expect(shown, label).toMatchObject({ discountPercent: 0, hasDiscount: false, saving: 0 });
      }
    }
  });
});

describe('settings file', () => {
  // Shape only: the owner can change a number without touching a test.
  it('has the shape the engine accepts, and no UPI details', () => {
    for (const key of ['shipping', 'giftWrap', 'giftMessage', 'cart', 'offers']) expect(SETTINGS).toHaveProperty(key);
    expect(reasonOf({ settings: SETTINGS })).toBe('ok');
    expect(Number.isInteger(SETTINGS.giftMessage.maxLength) && SETTINGS.giftMessage.maxLength > 0).toBe(true);
    expect(SETTINGS.cart.bulkPitchQty).toBeLessThan(SETTINGS.cart.quoteAboveQty);
    // Key names at every level, so the words of a label can say anything.
    const keys: string[] = [];
    JSON.stringify(SETTINGS, (key, value) => (keys.push(key), value));
    expect(keys).toContain('freeAbove'); // the walk really goes below the top level
    expect(keys.filter((k) => /vpa|payee|upi/i.test(k))).toEqual([]);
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

  // Holds for any catalogue. (The old comparison with the floating-point sum failed for fair discounts such
  // as 45% off ₹100, where that sum is one rupee too high.)
  it('charges every priced piece in the product file its price less the discount, rounded up to a whole rupee', () => {
    const wrong = (realProducts as any[])
      .filter((p) => Number.isInteger(p.price) && p.price > 0)
      .filter((p) => {
        const hundredths = p.price * (100 - (p.discountPercent ?? 0));
        const exact = (hundredths - (hundredths % 100)) / 100 + (hundredths % 100 ? 1 : 0);
        return payablePrice(p) !== exact;
      });
    expect(wrong.map((p) => p.slug)).toEqual([]);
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
