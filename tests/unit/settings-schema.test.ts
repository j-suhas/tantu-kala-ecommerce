// The one check of the shop's settings (LLD-07 §4; THREATS R-48, R-05, R-21, R-34).
import { describe, expect, it } from 'vitest';
import { SETTINGS } from '../../src/config/settings.mjs';
import { computeTotals } from '../../src/lib/pricing';
import { checkSettings } from '../../src/lib/settings-schema';
import { load } from '../contracts/load.mjs';
import { settingsCases } from '../fixtures/settings-cases.mjs';

const good = settingsCases.filter((c) => c.ok);
const refused = settingsCases.filter((c) => !c.ok);
const problemsOf = (value: unknown) => {
  const result = checkSettings(value);
  return result.ok ? [] : result.problems;
};

describe('checkSettings', () => {
  it.each(good)('allows: $id', ({ settings }) => {
    expect(checkSettings(settings)).toEqual({ ok: true, settings });
  });

  it.each(refused)('refuses: $id', ({ settings, at, says }) => {
    const problems = problemsOf(settings);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^\S/);
    expect(problems[0].startsWith(at)).toBe(true);
    expect(problems[0]).toContain(says);
  });

  it('allows the settings in the repository and those of the contract', () => {
    expect(problemsOf(SETTINGS)).toEqual([]);
    for (const { reply } of load('site.export').cases) {
      if (reply.data?.settings) expect(problemsOf(reply.data.settings)).toEqual([]);
    }
  });

  it('has the limits of the contract, or tighter ones', () => {
    // Percent of a code: 99 in the contract, 50 here (LLD-07 §4). Every other limit is the same.
    const reply = load('contract').actions['site.export'].reply;
    const whole = Object.entries<any>(reply).filter(([path, r]) => path.startsWith('settings.') && r.rule === 'whole');
    expect(whole).toHaveLength(10);
    for (const [path, { min, max }] of whole) {
      const limit = path === 'settings.offers.codes[].percentOff' ? 50 : max;
      const said = (n: number) => {
        const s: any = structuredClone(good[0].settings);
        const names = path.replace('settings.', '').replaceAll('[]', '.0').split('.');
        const last = names.pop()!;
        names.reduce((x, name) => x[name], s)[last] = n;
        return problemsOf(s).some((p) => p.includes(`from ${min} to ${limit}`));
      };
      expect([path, said(min - 1), said(min), said(limit), said(limit + 1)]).toEqual([path, true, false, false, true]);
    }
  });

  it('counts at most 20 offers and 50 codes', () => {
    const codes = (n: number) => Array.from({ length: n }, (_, i) => ({ code: `CODE${i}`, percentOff: 5 }));
    const auto = (n: number) => Array.from({ length: n }, (_, i) => ({ minGoods: i, percentOff: 5, label: 'x' }));
    const using = (offers: object) => problemsOf({ ...(good[0].settings as object), offers });
    expect(using({ auto: auto(20), codes: codes(50) })).toEqual([]);
    expect(using({ auto: auto(21), codes: [] })[0]).toContain('20');
    expect(using({ auto: [], codes: codes(51) })[0]).toContain('50');
  });

  it('lists every problem at once', () => {
    const s: any = structuredClone(good[0].settings);
    s.shipping.standard = 'free';
    s.offers.codes[0].percentOff = 90;
    s.extra = 1;
    expect(problemsOf(s)).toHaveLength(3);
  });

  it('never repeats a text value or an odd name, which could be a phone number or a UPI ID', () => {
    const s: any = structuredClone(good[0].settings);
    s.shipping.standard = 'SECRETVALUE';
    s.offers.auto[0].label = '<b>SECRETVALUE</b>';
    s['SECRET VALUE@x'] = 1;
    expect(problemsOf(s)).toHaveLength(3);
    expect(problemsOf(s).join('\n')).not.toContain('SECRET');
  });

  it('gives a new object, and does not take names from the prototype', () => {
    const { settings } = good[0];
    const result = checkSettings(settings);
    expect(result.ok && result.settings).not.toBe(settings);
    expect(problemsOf(Object.create(settings as object)).length).toBeGreaterThan(0);
    const odd = JSON.parse(JSON.stringify(settings).replace('{', '{"__proto__":{"x":1},'));
    expect(problemsOf(odd)).toHaveLength(1);
  });

  it('never throws', () => {
    for (const v of [undefined, null, 0, '', 'x', true, [], () => 1, { shipping: null }, { offers: { auto: [null, , 3], codes: [[]] } }]) {
      expect(problemsOf(v).length).toBeGreaterThan(0);
    }
  });
});

describe('the pricing engine and the check agree', () => {
  it('the engine works with everything the check allows', () => {
    const products = [{ slug: 'piece', price: 100 }];
    for (const { id, settings } of good) {
      const codes = ['', ...(settings as typeof SETTINGS).offers.codes.map((c: any) => c.code)];
      for (const code of codes) {
        for (const qty of [1, 6, 11, 1000]) {
          const totals = computeTotals({ lines: [{ slug: 'piece', qty }], products, settings: settings as any, code, now: '2027-01-10T12:00:00Z' });
          expect([id, code, totals.ok]).toEqual([id, code, true]);
        }
      }
    }
  });
});
