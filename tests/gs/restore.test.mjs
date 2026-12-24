// PB-2 step 3: Restore. Earlier settings go back into the tab, through the same check, and nothing else changes.
import { describe, expect, test } from 'vitest';
import { EMAIL, PHONE } from '../contracts/load.mjs';
import { during, MINUTE } from './harness.mjs';
import { approve, BASE, newest, posts, published, setValue, shop, start } from './publish-kit.mjs';

const lastLog = (s) => s.rows('Log').at(-1);
const values = (s) => Object.fromEntries(s.rows('Settings').map((r) => [r.key, r.value]));
const START = { 'shipping.standard': 89, 'shipping.freeAbove': 599, 'giftWrap.fee': 30, 'giftMessage.maxLength': 500, 'cart.bulkPitchQty': 10, 'cart.quoteAboveQty': 25, 'offers.auto': '[{"minGoods":500,"percentOff":20,"label":"20% off from ₹500"}]', 'offers.codes': '[]' };

/** Two publishes: at 12:00 with the usual settings, at 12:10 with a delivery of 99 and a code. It is 12:20. */
function twice(more = {}) {
  const s = shop(more);
  start(s, 'publishSite', 'YES');
  s.g.now += 10 * MINUTE;
  setValue(s, 'shipping.standard', 99);
  setValue(s, 'offers.codes', '[{"code":"DIWALI10","percentOff":10}]');
  start(s, 'publishSite', 'YES');
  s.g.now += 10 * MINUTE;
  return s;
}

describe('Restore', () => {
  test('the list has the newest first with time and difference; the chosen one goes back, and the site is not touched', () => {
    const s = twice();
    const calls = s.calls.length;
    const text = start(s, 'restoreSettings', '2', 'YES');
    expect(s.dialogs[0].text).toMatch(/1 {2}01-01-2026 12:10.*the same as Settings now.*\n2 {2}01-01-2026 12:00.*Delivery charge, Codes/);
    expect(s.dialogs[1].text).toContain('Delivery charge: ₹89 (was ₹99)');
    expect(s.dialogs[1].text).toContain('Codes: none (was DIWALI10 10% off)');
    expect(values(s)).toEqual(START);
    expect(text).toMatch(/^Settings is again as it was published on 01-01-2026 12:00\. The site has not changed yet.*Publish/s);
    expect(lastLog(s)).toMatchObject({ action: 'publish.restore', code: 'OK', error: 'RESTORED' });
    expect([s.calls.length, published(s).length]).toEqual([calls, 2]);
    // And her next step works, to the end.
    expect(start(s, 'publishSite', 'YES')).toContain('has started');
    expect(JSON.parse(newest(s).snapshot)).toEqual(BASE);
  });
  test('only what differs is written; notes, order and own rows stay', () => {
    const s = twice();
    const { rows } = s.sheet('Settings');
    rows.splice(3, 0, ['', '', 'a line of my own'], ['couriers', '[]', 'keep']);
    rows.find((r) => r[0] === 'shipping.standard')[2] = 'my note';
    rows.push(...rows.splice(1).reverse());
    const before = rows.map((r) => [...r]);
    s.g.ops.length = 0;
    start(s, 'restoreSettings', '2', 'YES');
    expect(s.g.ops.filter((o) => o === 'write Settings')).toHaveLength(2);
    const wanted = before.map(([k, v, n]) => [k, k === 'shipping.standard' ? 89 : k === 'offers.codes' ? '[]' : v, n]);
    expect(s.sheet('Settings').rows).toEqual(wanted);
  });
  test('rows that are gone come back, broken values too, also from an empty tab', () => {
    const s = twice();
    s.sheet('Settings').rows.splice(1);
    expect(start(s, 'restoreSettings', '1', 'YES')).toMatch(/^Settings is again/);
    expect(values(s)).toEqual({ ...START, 'shipping.standard': 99, 'offers.codes': '[{"code":"DIWALI10","percentOff":10}]' });
    const broken = twice();
    setValue(broken, 'offers.auto', '[{oops');
    setValue(broken, 'giftWrap.fee', 'free');
    expect(start(broken, 'restoreSettings', '2', 'YES')).toMatch(/^Settings is again/);
    expect(values(broken)).toEqual(START);
  });
  test('Cancel, No and a wrong number: nothing changes, a wrong number is asked again', () => {
    for (const answers of [[null], ['2', 'NO'], ['2', null], ['9', 'x', '', '0', '1.5', null]]) {
      const s = twice();
      const before = JSON.stringify(s.g.sheets.map((t) => t.rows));
      start(s, 'restoreSettings', ...answers);
      expect(JSON.stringify(s.g.sheets.map((t) => t.rows))).toBe(before);
      expect(s.answers).toEqual([]);
    }
  });
  test('nothing published yet, or the same as now: said, with the next step', () => {
    expect(start(shop(), 'restoreSettings')).toMatch(/nothing was published.*yet/i);
    const s = twice();
    expect(start(s, 'restoreSettings', '1')).toMatch(/^Nothing was changed\. Settings is already/);
    expect(s.dialogs).toHaveLength(2);
  });
  test('what was never sent is not in the list; at most nine are', () => {
    const s = shop();
    for (let i = 0; i < 12; i++) {
      setValue(s, 'giftWrap.fee', 100 + i);
      s.web.hook = i === 11 ? { code: 404, body: {} } : { code: 200, body: { success: true } };
      start(s, 'publishSite', 'YES');
      s.g.now += 5 * MINUTE;
    }
    start(s, 'restoreSettings', null);
    expect(s.dialogs[0].text.match(/^\d+ {2}/gm)).toHaveLength(9);
    expect(s.dialogs[0].text).not.toContain('12:55'); // the twelfth
    expect(s.dialogs[0].text).toMatch(/^1 {2}01-01-2026 12:50/m);
  });
});

describe('R-48, P-3: an old snapshot goes through the same check', () => {
  const bad = {
    '100 percent off': { ...BASE, offers: { auto: [{ minGoods: 0, percentOff: 100, label: 'x' }], codes: [] } },
    'free delivery from one rupee': { ...BASE, shipping: { standard: 89, freeAbove: 1 } },
    'a UPI ID': { ...BASE, upi: { vpa: 'sample' } },
    'an unknown name': { ...BASE, shipping: { ...BASE.shipping, extra: 1 } },
    'markup in a label': { ...BASE, offers: { auto: [{ minGoods: 0, percentOff: 5, label: '<img src=x onerror=alert(1)>' }], codes: [] } },
    'a phone in a label': { ...BASE, offers: { auto: [{ minGoods: 0, percentOff: 5, label: `Call ${PHONE}` }], codes: [] } },
    'half of it': { shipping: BASE.shipping },
    'a list': [],
  };
  for (const [name, snapshot] of Object.entries({ ...bad, 'no JSON': '=1+1' })) test(name, () => {
    const s = twice();
    const before = JSON.stringify(s.sheet('Settings').rows);
    s.setCell('Publish log', 0, 'snapshot', typeof snapshot === 'string' ? snapshot : JSON.stringify(snapshot));
    const text = start(s, 'restoreSettings', '2', 'YES');
    expect(text).toMatch(/^Nothing was changed\. .*not allowed|^Nothing was changed\. .*cannot be read/s);
    expect(text).toMatch(/another|by hand/);
    expect(JSON.stringify(s.sheet('Settings').rows)).toBe(before);
    for (const secret of [PHONE, EMAIL, 'onerror']) expect(s.dialogs.map((d) => d.text).join()).not.toContain(secret);
    expect(lastLog(s)).toMatchObject({ code: 'STOPPED', error: 'BAD_SNAPSHOT' });
  });
});

describe('the owner works in Settings meanwhile', () => {
  test('a value changed while a window was open: refused, nothing written', () => {
    const s = twice();
    const text = start(s, 'restoreSettings', '2', () => { setValue(s, 'giftWrap.fee', 45); return 'YES'; });
    expect(text).toMatch(/^Nothing was changed\. .*changed while.*Restore again/s);
    expect(values(s)).toMatchObject({ 'giftWrap.fee': 45, 'shipping.standard': 99 });
    expect(start(s, 'restoreSettings', '2', 'YES')).toMatch(/^Settings is again/);
  });
  test('a column put in while the last window was open: nothing is written in the wrong column', () => {
    const s = twice();
    const { rows } = s.sheet('Settings');
    const text = start(s, 'restoreSettings', '2', () => { rows.forEach((r) => r.splice(1, 0, 'x')); return 'YES'; });
    expect(text).toMatch(/^Nothing was changed\. .*first row was changed/);
    expect(rows.every((r) => r[1] === 'x')).toBe(true);
    rows.forEach((r) => r.splice(1, 1));
    expect(start(s, 'restoreSettings', '2', 'YES')).toMatch(/^Settings is again/);
  });
  test('sorted while a window was open, or between two writes: each value lands at its name', () => {
    const flip = (s) => { const { rows } = s.sheet('Settings'); rows.push(...rows.splice(1).reverse()); };
    const s = twice();
    expect(start(s, 'restoreSettings', '2', () => { flip(s); return 'YES'; })).toMatch(/^Settings is again/);
    expect(values(s)).toEqual(START);
    const t = twice();
    const done = during(t, 'Settings.setValues', 'after', () => flip(t));
    expect(start(t, 'restoreSettings', '2', 'YES')).toMatch(/^Settings is again/);
    expect([done.yet, values(t)]).toEqual([true, START]);
  });
  test('sorted right before a write: another row got the value; not called done, and the row is named', () => {
    const s = twice();
    const done = during(s, 'Settings.setValues', 'before', () => { const { rows } = s.sheet('Settings'); rows.push(...rows.splice(1).reverse()); });
    const text = start(s, 'restoreSettings', '2', 'YES');
    expect(done.yet).toBe(true);
    expect(text).not.toMatch(/^Settings is again/);
    expect(text).toMatch(/Delivery charge.*Restore again/s);
    // 89 went to offers.codes, or what stood opposite; the second start repairs all of it.
    expect(start(s, 'restoreSettings', '2', 'YES')).toMatch(/^Settings is again/);
    expect(values(s)).toEqual(START);
  });
  test('a row of her own got the value: she is told where to find the old one', () => {
    const s = twice();
    s.seed('Settings', { key: 'couriers', value: '["mine"]', notes: '' });
    const done = during(s, 'Settings.setValues', 'before', () => { const { rows } = s.sheet('Settings'); rows.splice(1, 0, rows.pop()); });
    const text = start(s, 'restoreSettings', '2', 'YES');
    expect([done.yet, values(s).couriers]).toEqual([true, 89]);
    expect(text).toMatch(/couriers.*Version history/s);
  });
  test('a name that is there twice: refused with both rows, and after deleting one it works', () => {
    const s = twice();
    s.seed('Settings', { key: 'giftWrap.fee', value: 5, notes: '' });
    expect(start(s, 'restoreSettings', '2', 'YES')).toMatch(/^Nothing was changed\. .*giftWrap\.fee.*rows 4 and 10.*[Dd]elete/s);
    s.sheet('Settings').rows.pop();
    expect(start(s, 'restoreSettings', '2', 'YES')).toMatch(/^Settings is again/);
  });
  test('other mistakes that Restore does not touch are named', () => {
    const s = twice();
    s.seed('Settings', { key: 'my idea', value: 5, notes: '' });
    const text = start(s, 'restoreSettings', '2', 'YES');
    expect(text).toMatch(/^Settings is again.*Settings, row 10/s);
    expect(values(s)['my idea']).toBe(5);
  });
  test('a cell that keeps numbers as text: seen, and the repair is named', () => {
    const s = twice();
    const { rows } = s.sheet('Settings');
    const row = rows.find((r) => r[0] === 'shipping.standard');
    // Whatever is written in this cell stays text, as at Google with the format "plain text".
    let cell = 99;
    Object.defineProperty(row, 1, { get: () => cell, set: (v) => { cell = String(v); }, enumerable: true, configurable: true });
    const text = start(s, 'restoreSettings', '2', 'YES');
    expect(text).toMatch(/Delivery charge.*Format.*Number.*Automatic.*Restore again/s);
    expect(lastLog(s).error).toBe('NOT_ALL');
  });
});

test('faults: each call of Google fails once; the window is true, and Restore again repairs it', () => {
  const run = (n) => {
    const s = approve(twice());
    let count = 0;
    const fail = () => { if (++count === n) throw new Error('Service error'); };
    for (const name of ['read', 'write', 'flush', 'open', 'lock', 'unlock']) s.g.fail[name] = fail;
    start(s, 'restoreSettings', '2', 'YES');
    s.g.fail = {};
    return { s, count };
  };
  const { count } = run(0);
  expect(count).toBeGreaterThan(20);
  const kinds = new Set();
  for (let n = 1; n <= count; n++) {
    const { s } = run(n);
    const text = s.dialogs.at(-1).text;
    const now = values(s);
    const isDone = JSON.stringify(now) === JSON.stringify(START);
    const isSame = now['shipping.standard'] === 99 && now['offers.codes'] !== '[]';
    if (/^Settings is again/.test(text)) expect(isDone, `call ${n}`).toBe(true);
    else if (/^Nothing was changed/.test(text)) expect(isSame, `call ${n}`).toBe(true);
    else expect(text, `call ${n}`).toMatch(/^(Not all of it|It could not be seen).*Restore again/s);
    kinds.add(text.slice(0, 12));
    expect([s.g.locked, posts(s).length]).toEqual([false, 2]);
    if (!isDone) expect(start(s, 'restoreSettings', '2', 'YES'), `after call ${n}`).toMatch(/^Settings is again/);
    expect(values(s)).toEqual(START);
  }
  expect(kinds.size).toBeGreaterThan(2);
});
