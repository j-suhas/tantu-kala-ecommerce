// Does the shared fixture notice a wrong engine? Each entry breaks src/lib/pricing.ts on purpose, runs
// all cases, and must fail at least one. A rule no case notices is a rule Apps Script could get wrong.
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/pricing-cases.json';

const source = readFileSync(new URL('../../src/lib/pricing.ts', import.meta.url), 'utf8');
const { products, settings, cases } = fixture as any;

/** Names of the cases an engine built from this source gets wrong. */
function failures(code: string): string[] {
  const js = stripTypeScriptTypes(code).replace(/^export /gm, '');
  const computeTotals = new Function(`${js}\nreturn computeTotals;`)();
  return cases
    .filter((c: any) => {
      try {
        expect(computeTotals({ ...c.input, products, settings: settings[c.settings], now: c.now })).toEqual(c.expected);
        return false;
      } catch {
        return true;
      }
    })
    .map((c: any) => c.name);
}

const SUM = 'afterPercentOff(fullPriceSubtotal, percent)';
const OLD = 'Math.ceil(fullPriceSubtotal * (1 - percent / 100))';
const WRAP = 'input.giftWrap === true';

const wrong: [string, string, string][] = [
  ['wrap charged per line', 'settings.giftWrap.fee : 0', 'settings.giftWrap.fee * lines.length : 0'],
  ['offer rounded per line', SUM, 'lines.reduce((n, l) => n + (l.fullPrice ? afterPercentOff(l.lineTotal, percent) : 0), 0)'],
  ['old rounding in the automatic offer', SUM, `(offer && offer.source === 'auto' ? ${OLD} : ${SUM})`],
  ['old rounding in codes', SUM, `(offer && offer.source === 'code' ? ${OLD} : ${SUM})`],
  ['first tier in the list wins', 't.minGoods > tier.minGoods', 'false'],
  ['wrap added for the text "false"', WRAP, 'input.giftWrap'],
];

describe('the shared fixture catches a wrong engine', () => {
  it('control: the real source passes every case', () => {
    expect(failures(source)).toEqual([]);
  });

  for (const [name, from, to] of wrong) {
    it(name, () => {
      expect(source.split(from).length, `"${from}" must appear once in pricing.ts`).toBe(2);
      const caught = failures(source.replace(from, () => to));
      console.log(`${name}: ${caught.length} case(s) fail, first: ${caught[0]}`);
      expect(caught.length).toBeGreaterThan(0);
    });
  }
});
