// F-5 breaker (work/F-5/tests/breaker.md). Tests named "FINDING" fail until fixed; "control" tests
// show what already holds. Run: npx vitest run tests/unit/f5-breaker.test.ts
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { computeTotals, payablePrice } from '../../src/lib/pricing';
import fixture from '../fixtures/pricing-cases.json';

const NOON = '2026-12-23T12:00:00+05:30';
const settings = () => ({
  shipping: { standard: 89, freeAbove: 599 },
  giftWrap: { fee: 30 },
  cart: { bulkPitchQty: 10, quoteAboveQty: 25 },
  offers: {
    auto: [{ minGoods: 500, percentOff: 20, label: '20% off' }],
    codes: [{ code: 'TEN', percentOff: 10, validUntil: '2026-12-31' } as Record<string, unknown>],
  },
});
const piece = (over = {}) => ({ slug: 'a', price: 100, status: 'available', ...over });
const run = (over: Record<string, unknown> = {}) =>
  computeTotals({
    lines: [{ slug: 'a', qty: 2 }],
    products: [piece()],
    settings: settings(),
    now: NOON,
    ...over,
  } as any) as any;

/** A total the customer may be asked to pay: a whole number of rupees, 0 or more, exact. */
const payable = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
/** What the engine answered, or "refused" when it gave no total (a refusal or an error). */
const totalOf = (f: () => any) => {
  let r: any;
  try {
    r = f();
  } catch {
    return 'refused';
  }
  return r.ok ? r.total : 'refused';
};

describe('F5-B1: a mistyped product discount', () => {
  for (const discountPercent of ['20%', 'abc', {}, '20', [20], true]) {
    it(`FINDING F5-B1: ${JSON.stringify(discountPercent)} is refused, or priced as the card shows it`, () => {
      const p = piece({ discountPercent });
      const total = totalOf(() => run({ products: [p] }));
      if (total !== 'refused') expect(total).toBe(payablePrice(p as any) * 2 + 89);
    });
  }
});

describe('F5-B2: a mistyped shop setting', () => {
  const cases: [string, (s: any) => void][] = [
    ['delivery "89" in quotes', (s) => (s.shipping.standard = '89')],
    ['delivery missing', (s) => delete s.shipping.standard],
    ['delivery 89.5', (s) => (s.shipping.standard = 89.5)],
    ['wrap "30" in quotes', (s) => (s.giftWrap.fee = '30')],
    ['wrap missing', (s) => delete s.giftWrap.fee],
    [
      'automatic offer of 150%',
      (s) => (s.offers.auto = [{ minGoods: 0, percentOff: 150, label: 'x' }]),
    ],
  ];
  for (const [name, change] of cases) {
    it(`FINDING F5-B2: ${name} never gives a total that is text, negative, paise or not a number`, () => {
      const s = settings();
      change(s);
      const total = totalOf(() =>
        run({ lines: [{ slug: 'a', qty: 4 }], settings: s, giftWrap: true }),
      );
      expect(total === 'refused' || payable(total), `total was ${typeof total} ${total}`).toBe(
        true,
      );
    });
  }
});

describe('F5-B3: the order script rounds as the site does', () => {
  // F-6: Code.gs still has the old rounding. This turns red once Code.gs is fixed; then use plain `it`.
  it.fails('FINDING F5-B3 (expected to fail until F-6): unitPrice_ in Code.gs equals payablePrice for every price 1 to 5000 and percent 1 to 99', () => {
    const ctx: any = vm.createContext({
      console,
      PropertiesService: {
        getScriptProperties: () => ({ getProperty: () => '', getProperties: () => ({}) }),
      },
    });
    vm.runInContext(
      readFileSync(new URL('../../apps-script/Code.gs', import.meta.url), 'utf8'),
      ctx,
    );
    const differ: string[] = [];
    for (let price = 1; price <= 5000; price++) {
      for (let discountPercent = 1; discountPercent <= 99; discountPercent++) {
        const p = { price, discountPercent };
        const [site, script] = [payablePrice(p as any), ctx.unitPrice_(p)];
        if (site !== script)
          differ.push(`${discountPercent}% off ${price}: site ${site}, script ${script}`);
      }
    }
    expect(differ.length, differ.slice(0, 3).join(' | ')).toBe(0);
  });
});

describe('F5-B4: the shared fixture catches a script that breaks a rule', () => {
  const { cases } = fixture as any;
  const ok = cases.filter((c: any) => c.expected.ok);
  const up = (amount: number, percent: number) => Math.ceil((amount * (100 - percent)) / 100);
  const withPercent = ok
    .filter((c: any) => c.expected.offer?.percentOff > 0)
    .map((c: any) => ({
      percent: c.expected.offer.percentOff as number,
      full: c.expected.lines
        .filter((l: any) => l.fullPrice)
        .map((l: any) => l.lineTotal) as number[],
    }));
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

  it('FINDING F5-B4: gift wrap charged per line would fail at least one case', () => {
    expect(ok.some((c: any) => c.input.giftWrap === true && c.input.lines.length > 1)).toBe(true);
  });
  it('FINDING F5-B4: an offer rounded on each line, not on the sum, would fail at least one case', () => {
    expect(
      withPercent.some(
        (c: any) => sum(c.full.map((t: number) => up(t, c.percent))) !== up(sum(c.full), c.percent),
      ),
    ).toBe(true);
  });
  it('FINDING F5-B4: the old rounding left in the offer would fail at least one case', () => {
    expect(
      withPercent.some(
        (c: any) => Math.ceil(sum(c.full) * (1 - c.percent / 100)) !== up(sum(c.full), c.percent),
      ),
    ).toBe(true);
  });
});

describe('controls that hold', () => {
  it('control: only real whole numbers from 1 to 1000 are quantities', () => {
    for (const qty of [
      '2',
      NaN,
      Infinity,
      -0,
      0,
      -1,
      1.5,
      1001,
      1e21,
      {},
      [2],
      true,
      null,
      undefined,
      2n,
      { valueOf: () => 2 },
    ]) {
      const r = run({ lines: [{ slug: 'a', qty }] });
      expect(r.ok).toBe(false);
      expect(r.problems[0].reason).toBe('bad-quantity');
    }
  });
  it('control: prototype-like and near-miss slugs and codes are unknown', () => {
    for (const slug of [
      '__proto__',
      'constructor',
      'toString',
      null,
      undefined,
      {},
      ['a'],
      'A',
      ' a',
      'a\u0000',
    ]) {
      expect(run({ lines: [{ slug, qty: 1 }] }).problems[0].reason).toBe('unknown');
    }
    expect(run({ code: '__proto__' }).codeResult.status).toBe('unknown');
  });
  it('control: one piece split over many lines still reaches the quote limit', () => {
    const lines = (n: number) => Array.from({ length: n }, () => ({ slug: 'a', qty: 1 }));
    expect(run({ lines: lines(25) }).total).toBe(2000);
    expect(run({ lines: lines(26) })).toMatchObject({ total: null, quoteReason: 'quantity' });
  });
  it('control: a code ends at midnight in India, to the millisecond', () => {
    const status = (now: string) => run({ code: 'ten', now }).codeResult.status;
    expect(status('2026-12-31T18:29:59.999Z')).toBe('applied');
    expect(status('2026-12-31T18:30:00.000Z')).toBe('expired');
  });
});
