// The pricing engine of the order script runs the same cases as the site's (F-5 contract, D-29).
import { describe, expect, test } from 'vitest';
import fixture from '../fixtures/pricing-cases.json';
import { computeTotals } from '../../src/lib/pricing';
import { createScript } from './harness.mjs';

const { ctx } = createScript();
const run = (input) => JSON.parse(JSON.stringify(ctx.computeTotals_(input)));

describe('tests/fixtures/pricing-cases.json', () => {
  test('every case is there', () => expect(fixture.cases.length).toBeGreaterThanOrEqual(137));
  for (const c of fixture.cases) {
    test(c.name, () => {
      const settings = fixture.settings[c.settings];
      expect(run({ ...c.input, products: fixture.products, settings, now: c.now })).toEqual(c.expected);
    });
  }
});

test('the same answer as the site for 5,000 random bags', () => {
  let seed = 7;
  const next = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const names = ['default', 'no-auto', 'never-free', 'two-tiers', 'big-cart', 'auto-18', 'auto-70', 'more-codes'];
  const codes = ['', 'TEST10', 'test25', 'SHIP300', 'DATED', 'OLD300', 'NOPE', null];
  const seen = { payable: 0, refused: 0, quote: 0 };
  for (let i = 0; i < 5000; i++) {
    const input = {
      lines: Array.from({ length: 1 + next(4) }, () => ({ slug: fixture.products[next(30)].slug, qty: 1 + next(9) })),
      products: fixture.products,
      settings: fixture.settings[names[next(names.length)]],
      code: codes[next(codes.length)],
      giftWrap: next(2) === 1,
      now: '2026-12-23T12:00:00+05:30',
    };
    const site = computeTotals(input);
    seen[!site.ok ? 'refused' : site.quoteOnly ? 'quote' : 'payable']++;
    expect(run(input)).toEqual(JSON.parse(JSON.stringify(site)));
  }
  expect(Math.min(...Object.values(seen))).toBeGreaterThan(100);
});

test('bad input is refused and never throws', () => {
  const good = { lines: [{ slug: 'test-a', qty: 1 }], products: fixture.products, settings: fixture.settings.default, now: 0 };
  for (const now of [undefined, null, NaN, '2026-01-01', '2026-01-01T10:00:00', {}])
    expect(run({ ...good, now }).problems).toEqual([{ slug: '', reason: 'bad-time' }]);
  for (const settings of [undefined, null, {}, 5]) expect(run({ ...good, settings }).problems[0].reason).toBe('bad-settings');
  expect(run({ ...good, products: null }).problems[0].reason).toBe('unknown');
  expect(run({ ...good, lines: 'x' }).problems[0].reason).toBe('empty-cart');
  expect(run({ ...good, lines: [{ slug: 'constructor', qty: 1 }] }).problems[0].reason).toBe('unknown');
});
