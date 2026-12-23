// F-5 data tester: the engine against the contract cases. The tester's 12 extra cases now live in the
// main fixture, so there is one file for F-6 to run.
import { expect, it } from 'vitest';
import { computeTotals } from '../../src/lib/pricing';
import fixture from '../fixtures/pricing-cases.json';

const { products, settings, cases } = fixture as any;

for (const c of cases)
  it(c.name, () => {
    expect(computeTotals({ ...c.input, products, settings: settings[c.settings], now: c.now })).toEqual(c.expected);
  });
