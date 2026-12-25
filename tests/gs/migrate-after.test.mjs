// The rest of the script with old orders in the Sheet (MIG-1): jobs, menu items and the customer's lookup.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { load, PHONE } from '../contracts/load.mjs';
import { gsSource } from './harness.mjs';
import { bringIn, LATER, newRows, old, OLD, oldTab, phoneOf, refOf, run, shopWith } from './old-kit.mjs';
import { DAY, UTR } from './owner-kit.mjs';

const STATUSES = ['NEW', 'CLAIMED PAID', 'VERIFIED', 'IN MAKING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'EXPIRED'];
/** One order of each status, one of some hours ago, and one that cannot be split. */
const shop = () => {
  const s = shopWith([...STATUSES.map((Status, i) => old(i + 1, { Status })), old(20, { Timestamp: '10 Jan 2026, 09:30 AM' }), old(21, { Items: 'two rakhis' })]);
  expect(bringIn(s)).toMatch(/^Finished/);
  s.sheet('Log').rows.splice(1);
  return s;
};
const orders = (s) => JSON.stringify([s.rows('Orders'), s.rows('OrderItems'), s.rows('Customers')]);
const of = (s, i) => s.rows('Orders').find((r) => r.ref === refOf(i));
/** Selects the order and starts a menu item. */
const start = (s, item, i, ...answers) => {
  s.g.active = { tab: 'Orders', row: s.sheet('Orders').rows.findIndex((r) => r[0] === refOf(i)) + 1 };
  return run(s, item, ...answers);
};

test('the jobs of the first night, the first morning and two weeks after: no email, nothing closed, no fault', () => {
  const s = shop();
  const before = orders(s);
  for (const days of [0, 1, 2, 4, 8, 14]) {
    s.g.now = LATER + days * DAY;
    s.clearCache();
    s.ctx.nightlyJob();
    s.ctx.dailyJob();
  }
  expect(s.g.mail).toEqual([]);
  expect(orders(s)).toBe(before);
  expect(s.rows('Log').map((r) => r.code)).toEqual(Array(12).fill('OK'));
});

test('orders of the new shop are still listed and closed, with old ones around them', () => {
  const s = shop();
  const time = new Date(LATER - 4 * DAY);
  const ref = 'TK-260106-AAAA';
  s.ctx.addRows_('Orders', [{ ref, key: 'k', channel: 'website', createdAt: time, phone: `+91${PHONE}`, itemsSubtotal: 5, discount: 0, delivery: 0, wrapFee: 0, total: 5, status: 'Placed', statusAt: time }]);
  s.ctx.dailyJob();
  expect(s.rows('Orders').at(-1).status).toBe('Expired');
  expect(s.g.mail).toHaveLength(1);
  expect(s.g.mail[0][2]).toContain(ref);
  expect(s.g.mail[0][2]).not.toContain('TK-0101-');
});

test('the nightly check still names an old order that somebody broke', () => {
  const s = shop();
  s.setCell('Orders', 0, 'total', 1);
  s.ctx.nightlyJob();
  expect(s.g.mail[0][2]).toContain(refOf(1));
});

describe('the menu items', () => {
  test('Mark paid, Undo, Mark paid and Mark shipped on an open one', () => {
    const s = shop();
    expect(start(s, 'markPaid', 1, UTR)).toContain('is Paid.');
    expect(of(s, 1)).toMatchObject({ status: 'Paid', paymentRef: UTR, channel: 'legacy' });
    expect(s.rows('Customers').find((c) => c.phone === `+${phoneOf(1)}`)).toMatchObject({ paidOrders: 1, netRevenue: 400, channelFirst: 'legacy' });
    expect(start(s, 'undoMarkPaid', 1, 'YES')).toContain('"Placed" again');
    start(s, 'markPaid', 1, UTR);
    expect(start(s, 'markShipped', 1, '', 'EM000000000IN')).toContain('is Shipped.');
    expect(of(s, 1)).toMatchObject({ status: 'Shipped', consignment: 'EM000000000IN' });
  });
  test('one that was paid in the old shop: shipped as it is, or with its number first', () => {
    const s = shop();
    expect(start(s, 'markPaid', 3, UTR)).toContain('has its payment number now');
    expect(start(s, 'markShipped', 4, '', 'EM000000000IN')).toContain('is Shipped.');
  });
  test('a refund of an old order leaves Customers the next morning', () => {
    const s = shop();
    s.edit('Orders', s.sheet('Orders').rows.findIndex((r) => r[0] === refOf(3)) + 1, 'status', [['Cancelled']]);
    s.ctx.dailyJob();
    expect(s.rows('Customers').find((c) => c.phone === `+${phoneOf(3)}`)).toMatchObject({ paidOrders: 0, netRevenue: 0 });
  });
});

test('order.status answers the right phone with status and day, and nobody else', () => {
  const s = shop();
  const ask = (i, phone) => s.post({ v: 1, action: 'order.status', buildId: 'b1', hp: '', payload: { ref: refOf(i), phone } });
  const wanted = ['Placed', 'Payment claimed', 'Paid', 'In making', 'Shipped', 'Delivered', 'Cancelled', 'Expired'];
  wanted.forEach((status, i) => {
    expect(ask(i + 1, String(phoneOf(i + 1)).slice(2))).toMatchObject({ ok: true, data: { status, updatedAt: '2026-01-01T04:00:00.000Z' } });
  });
  expect(ask(1, String(phoneOf(2)).slice(2))).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
});

test('an order that comes in on the new site gets its row, with old ones there', () => {
  const s = shop();
  const count = s.rows('Orders').length;
  const { request } = load('order.create').cases.find((c) => c.reply.ok);
  expect(s.post(request)).toMatchObject({ ok: true });
  expect(s.rows('Orders')).toHaveLength(count + 1);
  expect(s.rows('Orders').at(-1)).toMatchObject({ channel: 'website', status: 'Placed' });
});

test('the guide and the README have every status word, fault and menu item', () => {
  const s = shop();
  const place = ['docs/v2/guides/GO-LIVE-SHEET.md', 'work/MIG-1/GO-LIVE-SHEET.md'].find((f) => existsSync(f));
  const patch = 'work/MIG-1/guide.patch'; // until the lead has applied it
  const guide = readFileSync(place, 'utf8') + (existsSync(patch) ? readFileSync(patch, 'utf8') : '');
  const table = (from, to) => guide.split(from)[1].split(to)[0];
  const words = table('### Status words', '\n#');
  for (const [word, status] of Object.entries(s.ctx.OLD_STATUSES_)) {
    const line = words.split('\n').find((l) => l.startsWith('|') && l.split('|')[1].includes(word === '' ? 'empty' : `\`${word}\``));
    expect(line, word).toContain(`\`${status}\``);
  }
  const start = (text) => text.split(/[.:]/)[0].slice(0, 32);
  for (const text of Object.values(s.ctx.OLD_FAULTS_)) expect(guide, text).toContain(start(text));
  for (const item of ['First set-up: make the tabs', 'Old orders: try first', 'Old orders: bring in']) expect(guide).toContain(item);
  expect(gsSource('README.md')).toContain('GO-LIVE-SHEET.md');
});

describe('fix round 2', () => {
  test('another tab with the first row of the old shop is named, in the trial and with nothing to bring in', () => {
    const s = shopWith([old(1)]);
    const head = s.sheet(OLD).rows[0];
    s.addSheet('Copy of Orders').rows = [head.map((h) => ` ${h}`), s.sheet(OLD).rows[1]];
    s.addSheet('Orders v1').rows = [head]; // the old path of the test copy writes here
    s.addSheet('Notes').rows = [['Order Ref', 'mine']];
    for (const item of ['tryOldOrders', 'bringInOldOrders']) {
      const said = run(s, item, 'YES');
      expect(said).toContain('Copy of Orders');
      expect(said).not.toMatch(/Orders v1|Notes|^Finished/);
    }
    s.sheet(OLD).rows.splice(1);
    expect(bringIn(s)).toMatch(/^Nothing was changed[^]*Copy of Orders/);
  });
  test('two equal rows, later one says VERIFIED: the first or the second, brought in or not', () => {
    for (const later of [[old(1), old(1, { Status: 'VERIFIED' })], [old(1, { Status: 'VERIFIED' }), old(1)]]) {
      const s = shopWith([old(1), old(1)]);
      bringIn(s);
      oldTab(s, later);
      const said = bringIn(s);
      expect(said).toMatch(/^Finished/);
      expect(said).toContain(`- Paid there: row ${later[0].Status === 'NEW' ? 3 : 2}`);
      expect(said).toContain('Left out: 0');
      expect(newRows(s)).toHaveLength(1);
    }
  });
  test('the same time, total and phone but another name or item: still named as another order', () => {
    for (const over of [{ Name: 'Other Person' }, { Items: 'something else' }]) {
      const s = shopWith([old(1)]);
      bringIn(s);
      oldTab(s, [old(1), old(1, { ...over, Status: 'VERIFIED' })]);
      expect(bringIn(s)).toMatch(/Left out: 1/);
    }
  });
});
