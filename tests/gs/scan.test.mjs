// The nightly scan, the Log clean-up, the triggers and the menu (OPS-MENU, R-08, R-19).
import { describe, expect, test } from 'vitest';
import { gsFiles, HOUR } from './harness.mjs';
import { all, at, DAY, ME, NEXT, put, row, shop, start, UTR } from './owner-kit.mjs';

const night = (s) => s.ctx.nightlyJob();
const mail = (s) => s.g.mail.at(-1)?.[2] ?? '';

test('a book in order gives no email', () => {
  const s = put(put(shop(), ME), NEXT, { status: 'Shipped', paymentRef: UTR });
  s.seed('Requests', { id: 'RQ-260101-AAAA', status: 'New' });
  s.seed('Uploads', { id: 'RQ-260101-AAAA', index: 0, createdAt: at(-59 * 60_000), fileId: '' });
  night(s);
  expect(s.g.mail).toEqual([]);
});

describe('each thing that cannot be right is named, and nothing is repaired', () => {
  const cases = {
    'A status that is not': [{ status: 'shiped' }],
    'No total': [{ total: '' }, { total: '519' }, { total: 5.5 }],
    'A total that is not itemsSubtotal': [{ total: 419 }, { discount: 0 }, { delivery: 'x' }],
    'Paid without a payment number': [{ status: 'Paid' }, { status: 'Delivered' }],
    'Never closes by itself': [{ statusAt: '' }, { statusAt: at(9 * DAY) }, { quoteValidUntil: 'soon' }],
  };
  for (const [title, overs] of Object.entries(cases))
    test(title, () => {
      for (const over of overs) {
        const s = put(put(shop(), ME, over), NEXT);
        const before = all(s);
        night(s);
        expect(mail(s), JSON.stringify(over)).toContain(title);
        expect(mail(s)).toContain(ME);
        expect(mail(s)).not.toContain(NEXT);
        s.sheet('Log').rows.pop();
        expect(all(s)).toBe(before);
      }
    });
  test('items, references, payment numbers, requests, photos and couriers', () => {
    const s = shop();
    put(s, ME, {}, 0);
    put(s, NEXT, { itemsSubtotal: 500, paymentRef: UTR });
    s.seed('OrderItems', { ref: NEXT, lineTotal: 5 });
    put(s, 'TK-260101-CCCC', { paymentRef: Number(UTR) });
    put(s, 'TK-260101-DDDD');
    put(s, 'TK-260101-DDDD', {}, 0);
    s.seed('OrderItems', { ref: 'TK-260101-EEEE', lineTotal: 5 });
    s.seed('Requests', { id: 'RQ-260101-AAAA', status: 'new' });
    s.seed('Uploads', { id: 'RQ-260101-AAAA', index: 1, createdAt: at(-2 * HOUR), fileId: '' });
    s.seed('Settings', { key: 'couriers', value: '[{"name":"X","trackingPageUrl":"https://evil.example/"}]' });
    night(s);
    const has = (title) => mail(s).split('\n\n').find((p) => p.startsWith(title));
    expect(has('An order without rows')).toContain(ME);
    expect(has('itemsSubtotal is not')).toContain(NEXT);
    expect(has('One payment number')).toMatch(/BBBB[\s\S]*CCCC/);
    expect(has('A reference that is in two')).toContain('DDDD');
    expect(has('Rows in OrderItems without')).toContain('EEEE');
    expect(has('A request with')).toContain('RQ-260101-AAAA');
    expect(has('A photo that')).toContain('RQ-260101-AAAA, photo 2');
    expect(has('The row "couriers"')).toBeTruthy();
    expect(mail(s)).not.toContain('evil');
  });
  test('old orders of v1 need no payment number', () => {
    const s = put(shop(), ME, { status: 'Delivered', channel: 'legacy' });
    night(s);
    expect(s.g.mail).toEqual([]);
  });
});

test('the same list comes once, again when it changes, after a week, and after it was empty', () => {
  const s = put(shop(), ME, { total: 1 });
  const sent = (change = () => {}) => { const n = s.g.mail.length; s.g.now += DAY; change(); night(s); return s.g.mail.length - n; };
  expect(sent()).toBe(1);
  for (let i = 0; i < 6; i++) expect(sent()).toBe(0);
  expect(sent()).toBe(1);
  expect(sent(() => put(s, NEXT, { total: 1, statusAt: new Date(s.g.now) }))).toBe(1);
  expect(sent(() => { for (const i of [0, 1]) s.setCell('Orders', i, 'total', 519); })).toBe(0);
  expect(sent(() => { for (const i of [0, 1]) s.setCell('Orders', i, 'total', 1); })).toBe(1);
});
test('an email that failed comes the next night', () => {
  const s = put(shop(), ME, { total: 1 });
  s.g.fail.mail = () => { throw new Error('away'); };
  expect(() => night(s)).toThrow(/SCAN_FAILED/);
  s.g.fail = {};
  s.g.now += DAY;
  night(s);
  expect(s.g.mail).toHaveLength(1);
});

describe('R-19: old rows of the Log', () => {
  const log = (s, days) => days.forEach((d, i) => s.seed('Log', { time: d === null ? '' : at(-d * DAY), action: `a${i}` }));
  const left = (s) => s.rows('Log').filter((r) => /^a/.test(r.action)).map((r) => r.action);
  test('rows older than 90 days go, in any order, and no other tab loses a row', () => {
    const s = put(shop(), ME, { createdAt: at(-400 * DAY), status: 'Delivered', paymentRef: UTR });
    log(s, [200, 91, 90, 5, 100, null, 120, 95, 1]);
    night(s);
    expect(left(s)).toEqual(['a2', 'a3', 'a5', 'a8']);
    expect(s.rows('Orders')).toHaveLength(1);
  });
  test('a tab with nothing but old rows', () => {
    const s = shop();
    log(s, [100, 100, 100]);
    s.sheet('Log').maxRows = 4;
    night(s);
    expect(left(s)).toEqual(['a0']);
    expect(s.rows('Log').at(-1)).toMatchObject({ action: 'nightlyJob', code: 'OK' });
  });
});

describe('the menu', () => {
  test('daily jobs: one of each, also after pressing twice, and triggers of others stay', () => {
    const s = shop();
    s.ctx.ScriptApp.newTrigger('other').timeBased().everyDays(1).create();
    for (let i = 0; i < 2; i++) s.ctx.setUpDailyJobs();
    expect(s.g.triggers.map((t) => [t.name, t.hour, t.minute, t.days, t.zone])).toEqual([
      ['other', undefined, undefined, 1, undefined], ['dailyJob', 9, 15, 1, 'Asia/Kolkata'], ['nightlyJob', 23, 30, 1, 'Asia/Kolkata'],
    ]);
  });
  test('a fault while they are made leaves the old ones', () => {
    const s = shop();
    s.ctx.setUpDailyJobs();
    s.g.fail['new trigger'] = () => { throw new Error('away'); };
    expect(() => s.ctx.setUpDailyJobs()).toThrow();
    expect(s.g.triggers).toHaveLength(2);
  });
  test('"Take orders" warns when OWNER_EMAIL is empty, and every item has its function', () => {
    const good = { PAY_TOKEN_SECRET: 'k'.repeat(43), BUILD_TOKEN: 'b'.repeat(43) };
    const s = shop(good);
    s.ctx.openOrders();
    expect(s.g.toasts.at(-1)).not.toMatch(/OWNER_EMAIL/);
    const t = shop({ ...good, OWNER_EMAIL: ' ' });
    t.ctx.openOrders();
    expect(t.g.toasts.at(-1)).toMatch(/takes orders now[\s\S]*OWNER_EMAIL is empty/);
    t.ctx.onOpen();
    const names = t.g.menu.map(([, f]) => f);
    expect(names).toEqual(expect.arrayContaining(['markPaid', 'markShipped', 'setUpDailyJobs']));
    for (const f of names) expect(typeof t.ctx[f], f).toBe('function');
  });
});

test('the files work in any order of loading, and each new file is needed', () => {
  const work = (files) => {
    const s = put(put(shop({}, { files }), ME), NEXT, { statusAt: at(-4 * DAY) });
    s.edit('Orders', 2, 'status', [['Payment claimed']]);
    expect(row(s, ME).statusAt).toEqual(at(0));
    start(s, 'markPaid', ME, UTR);
    start(s, 'markShipped', ME, '', 'EM000000000IN');
    expect(row(s, ME)).toMatchObject({ status: 'Shipped', paymentRef: UTR });
    s.ctx.dailyJob();
    expect(row(s, NEXT).status).toBe('Expired');
    s.setCell('Orders', 0, 'total', 1);
    s.ctx.nightlyJob();
    expect(s.g.mail).toHaveLength(2);
  };
  work(gsFiles().reverse());
  for (const gone of ['Owner.gs', 'Paid.gs', 'Shipped.gs', 'Edit.gs', 'Jobs.gs', 'Scan.gs'])
    expect(() => work(gsFiles().filter((f) => f !== gone)), gone).toThrow();
});
