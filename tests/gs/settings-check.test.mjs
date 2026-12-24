// PB-2 step 1: the Settings tab and the approved reviews, by the same rules as the build (LLD-07 section 4).
// The build's own code is the judge here: src/lib/settings-schema.ts and scripts/site-export.mjs.
import { describe, expect, test } from 'vitest';
import { checkExport } from '../../scripts/site-export.mjs';
import { RULES } from '../../scripts/ci/check-pii.mjs';
import { checkSettings } from '../../src/lib/settings-schema.ts';
import { EMAIL, PHONE } from '../contracts/load.mjs';
import { settingsCases } from '../fixtures/settings-cases.mjs';
import { readyScript } from './harness.mjs';
import { approve, KEYS, putSettings, rowsOf } from './publish-kit.mjs';

const base = settingsCases[0].settings;
const pure = readyScript();
const here = (settings) => JSON.parse(JSON.stringify(pure.ctx.settingsProblems_(settings)));
const inBuild = (settings) => { const r = checkSettings(settings); return r.ok ? [] : r.problems; };
/** Where the build says something is wrong. */
const places = (settings) => inBuild(settings).map((p) => p.slice(0, p.indexOf(': ')));

describe('one set of cases, two checks', () => {
  test.each(settingsCases)('the same verdict at the same place: $id', ({ settings, ok, at, says }) => {
    const found = here(settings);
    expect(found.length === 0).toBe(ok);
    expect(found.map((p) => p.at)).toEqual(places(settings));
    if (!ok) {
      expect(found[0].at.startsWith(at)).toBe(true);
      expect(`${found[0].at}: ${found[0].text}`).toContain(says);
    }
  });
  test('thousands of settings with one to three things changed', () => {
    let seed = 7;
    const pick = (list) => list[(seed = (seed * 48271) % 2147483647) % list.length];
    const paths = ['shipping.standard', 'shipping.freeAbove', 'giftWrap.fee', 'giftMessage.maxLength', 'cart.bulkPitchQty', 'cart.quoteAboveQty', 'offers.auto.0.minGoods', 'offers.auto.1.minGoods', 'offers.auto.0.percentOff', 'offers.auto.1.percentOff', 'offers.auto.1.label', 'offers.codes.0.code', 'offers.codes.1.code', 'offers.codes.0.percentOff', 'offers.codes.1.freeDelivery', 'offers.codes.1.minGoods', 'offers.codes.0.validFrom', 'offers.codes.0.validUntil', 'offers.auto.0', 'offers.codes.1', 'offers.auto', 'shipping.extra', 'offers.codes.0.upi'];
    const values = [undefined, null, '', ' ', 0, 1, 10, 25, 50, 51, 89, 500, 501, 1000, 1001, 10000, 10001, 1e7, -1, 1.5, NaN, '10', true, false, [], {}, 'SAMPLE10', 'SAMPLESHIP', '2027-01-15', '2027-02-30', '10% off', 'a\u200db', '\u0915\u094d\u200d\u0937', 'x\ty', 'x\r', '\ufffd', '<b>', 'x'.repeat(80), 'x'.repeat(81)];
    let refused = 0;
    for (let i = 0; i < 6000; i++) {
      const s = structuredClone(base);
      for (let k = 0; k <= i % 3; k++) {
        const names = pick(paths).split('.');
        const last = names.pop();
        const spot = names.reduce((at, name) => at?.[name], s);
        if (spot && typeof spot === 'object') spot[last] = structuredClone(pick(values));
      }
      const wanted = places(s);
      if (wanted.length) refused++;
      expect(here(s).map((p) => p.at), JSON.stringify(s)).toEqual(wanted);
    }
    expect(refused).toBeGreaterThan(3000);
    expect(refused).toBeLessThan(6000);
  });
  test('every example for a list can be pasted into the cell as it stands', () => {
    for (const [change, path] of [[{ auto: 'x', codes: [] }, 'auto'], [{ auto: [], codes: 'x' }, 'codes']]) {
      const [{ text }] = here({ ...base, offers: change });
      const example = JSON.parse(text.match(/\[\{.*\}\]/)[0]);
      expect(inBuild({ ...base, offers: { auto: [], codes: [], [path]: example } })).toEqual([]);
    }
  });
});

describe('the Settings tab', () => {
  const problems = (s) => [...s.ctx.contentCheck_().problems];
  const shop = (settings, more) => putSettings(readyScript(), settings, more);

  // What cannot stand in a tab: groups that are lists, or no settings at all. The row "couriers" is allowed there.
  const inTab = settingsCases.filter((c) => rowsOf(c.settings) && !c.settings.couriers);
  test('most cases can stand in a tab', () => expect(inTab.length).toBeGreaterThan(70));
  test.each(inTab)('$id', ({ settings, ok, at }) => {
    const s = shop(settings);
    const found = problems(s);
    expect(found.length === 0, found.join('\n')).toBe(ok);
    const reply = s.ctx.readSettings_();
    if (ok) expect(JSON.parse(JSON.stringify(reply))).toEqual(settings); // the build gets exactly this
    else {
      const n = s.sheet('Settings').rows.findIndex(([key], i) => i > 0 && (at === key || at.startsWith(`${key}, `) || at.startsWith(`${key}.`) || key.startsWith(`${at}.`))) + 1;
      expect(found[0]).toMatch(n > 0 ? new RegExp(`^Settings, row ${n}, `) : /^Settings has no row "/);
    }
  });
  test('one failing value for each key: its row, its name and what to write', () => {
    const wrong = { 'shipping.standard': 501, 'shipping.freeAbove': 89, 'giftWrap.fee': 30.5, 'giftMessage.maxLength': 501, 'cart.bulkPitchQty': 25, 'cart.quoteAboveQty': 1001, 'offers.auto': '[{"minGoods":500,"percentOff":100,"label":"All free"}]', 'offers.codes': '[{"code":"FREE","percentOff":100}]' };
    expect(Object.keys(wrong)).toEqual(KEYS);
    for (const [i, key] of KEYS.entries()) {
      const s = shop(base);
      s.setCell('Settings', i, 'value', wrong[key]);
      const found = problems(s);
      expect(found).toHaveLength(1);
      expect(found[0]).toContain(`Settings, row ${i + 2}, ${key}`);
      expect(found[0]).toMatch(/such as|Write/);
    }
  });
  test('a missing row, a doubled row, a name nobody knows, a value without a name', () => {
    const s = shop(base);
    s.sheet('Settings').rows.splice(1, 1);
    expect(problems(s)).toEqual([expect.stringMatching(/^Settings has no row "shipping\.standard"\. Add one: .*89/)]);
    const twice = shop(base);
    twice.seed('Settings', { key: 'giftWrap.fee', value: 0, notes: '' });
    expect(problems(twice)).toEqual([expect.stringMatching(/giftWrap\.fee.*rows 4 and 10.*delete/i)]);
    for (const key of ['shipping.express', 'upi.vpa', 'UPI ID', 'revenueTarget', ' giftWrap.fee']) {
      const other = shop(base);
      other.seed('Settings', { key, value: 'secret-value', notes: '' });
      expect(problems(other), key).toEqual([expect.stringMatching(/^Settings, row 10, /)]);
      expect(problems(other)[0]).not.toContain('secret-value');
    }
    const bare = shop(base);
    bare.seed('Settings', { key: '', value: 5, notes: '' });
    expect(problems(bare)).toEqual([expect.stringMatching(/^Settings, row 10, .*no name/)]);
    const notes = shop(base);
    notes.seed('Settings', { key: '', value: '', notes: 'my own line' });
    expect(problems(notes)).toEqual([]);
  });
  test('a number kept as text says how to repair the cell; a list that cannot be read shows one that can', () => {
    const s = shop(base);
    s.setCell('Settings', 0, 'value', '89');
    expect(problems(s)[0]).toMatch(/Format.*Number.*Automatic/);
    for (const value of ['', '[{minGoods: 500}]', '[{\u201cminGoods\u201d:500}]', '20%', 5]) {
      const l = shop(base);
      l.setCell('Settings', 6, 'value', value);
      expect(problems(l), String(value)).toEqual([expect.stringMatching(/^Settings, row 8, offers\.auto.*Write \[\] for none/)]);
    }
  });
  test('the couriers row is no mistake and is never published', () => {
    const s = shop(base);
    s.seed('Settings', { key: 'couriers', value: '[]', notes: '' });
    const check = s.ctx.contentCheck_();
    expect([...check.problems]).toEqual([]);
    expect(JSON.stringify(check.settings)).toBe(JSON.stringify(base));
  });
  test('an empty tab names all eight rows', () => {
    expect(problems(readyScript())).toHaveLength(8);
  });
});

describe('approved reviews', () => {
  const found = (over) => [...approve(putSettings(readyScript(), base), over).ctx.contentCheck_().problems];
  test('a good one passes, and one that is not approved is not looked at', () => {
    expect(found({})).toEqual([]);
    expect(found({ approved: false, text: `call ${PHONE}`, rating: 9, consent: false })).toEqual([]);
    expect(found({ approved: '', text: '' })).toEqual([]);
  });
  test('each mistake names its row and a step, and never the text', () => {
    const bad = { productSlug: ['', 'Not A Slug', 5], rating: [0, 6, 4.5, '5', ''], text: ['', 'x'.repeat(501), `Call ${PHONE}`, EMAIL, 7], displayName: ['x'.repeat(41), EMAIL, PHONE], consent: [false, '', 'TRUE'], createdAt: ['2026-01-01', ''], approved: ['yes', 'TRUE', 1] };
    for (const [column, values] of Object.entries(bad)) for (const value of values) {
      const problems = found({ [column]: value });
      expect(problems, `${column} ${value}`).toHaveLength(1);
      expect(problems[0]).toMatch(/^Reviews, row 2, /);
      expect(problems[0]).toMatch(/approved/);
      expect(problems[0]).not.toContain(PHONE);
      expect(problems[0]).not.toContain(EMAIL);
    }
  });
  test('what the export leaves out in silence is named: an order reference, a lone @, ten digits', () => {
    for (const text of ['My order TK-260101-AAAA was lovely', 'Lovely @ home', 'Parcel 1234567890 came'])
      expect(found({ text }), text).toEqual([expect.stringMatching(/^Reviews, row 2, the text or the name/)]);
  });
  test('what looks like a phone, an email or a UPI ID: the same verdict as the build', () => {
    const [a, b] = [PHONE.slice(0, 5), PHONE.slice(5)];
    const texts = [PHONE, `${a} ${b}`, `${a}\u200d${b}`, `${a}\u200c \u2014 ${b}`, `${a}\u2212${b}`, `98,${PHONE.slice(2, 5)},${b}`, [...PHONE].join('\ufe0f\u20e3'), [...PHONE].map((d) => String.fromCodePoint(0x966 + Number(d))).join(''), `+91${PHONE}`, `0${PHONE}`, EMAIL, EMAIL.replace('@', '\uff20'), ['sample', 'upi'].join('@'), 'sample\uff20ybl', 'Sizes 6, 7, 8, 9, 10, 11, 12', 'Order 1234567890', 'Paid 599 in 2026', '10/10, lovely @ home', `x${a}y${b}`, `${a}\n${b}`, '12345678901234567890'];
    let refused = 0;
    for (const text of texts) {
      const review = { productSlug: 'sample-rakhi-red', rating: 5, text: pure.ctx.clean_(text, 'text'), date: '2026-01-01' };
      let wanted = false;
      try { checkExport({ settings: base, settingsVersion: 'v1', reviews: [review] }); } catch { wanted = true; }
      expect(pure.ctx.showsPerson_(text), text).toBe(wanted);
      refused += Number(wanted);
    }
    expect(refused).toBeGreaterThan(10);
    expect(refused).toBeLessThan(texts.length - 3);
  });
  test('the patterns are those of check:pii', () => {
    const mine = Object.fromEntries(Object.entries(pure.ctx.PERSON_RULES_).map(([name, source]) => [name, source]));
    const theirs = Object.fromEntries(RULES.filter((r) => ['phone', 'email', 'upi-id'].includes(r.name)).map((r) => [r.name, r.re.source]));
    expect(mine).toEqual(theirs);
  });
  test('a label with a phone number is refused as in the build', () => {
    const s = putSettings(readyScript(), { ...base, offers: { auto: [{ minGoods: 1, percentOff: 5, label: `Call ${PHONE}` }], codes: [] } });
    const problems = [...s.ctx.contentCheck_().problems];
    expect(problems).toEqual([expect.stringMatching(/^Settings, row 8, offers\.auto, number 1, label: /)]);
    expect(problems[0]).not.toContain(PHONE);
  });
});
