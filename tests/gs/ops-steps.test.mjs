// The owner's README and the steps of work/OPS-MENU/handoff.md, followed word by word (H1 to H3, D3, D4).
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { createScript, example, gsFiles, gsSource, HOUR, MINUTE, SETUP } from './harness.mjs';
import { at, customer, DAY, ME, OTHER, OWNER, put, row, shop, start, UTR } from './owner-kit.mjs';

const readme = readFileSync('apps-script/README.md', 'utf8');
const advice = (start) => readme.replace(/\s+/g, ' ').includes(start);
const line = (s, ref) => s.sheet('Orders').rows.findIndex((r) => r[0] === ref) + 1;
const choose = (s, ref, status, more) => s.edit('Orders', line(s, ref), 'status', [[status]], more);

test('the steps for the test Sheet, on a Sheet with old tabs', () => {
  const good = { PAY_TOKEN_SECRET: 'k'.repeat(43), BUILD_TOKEN: 'b'.repeat(43), ORDERS_OPEN: 'false', OWNER_EMAIL: OWNER };
  const s = createScript({ props: { ...SETUP, ...good } });
  s.seed('Orders', { ref: 'TK-251201-OLDA', key: 'x', status: 'Placed' });
  s.ctx.migrateTestSheet();
  s.seed('OrderItems', { ref: 'TK-251201-OLDA', lineTotal: 5 });
  // 1 and 2
  s.ctx.resetTestSheet();
  s.ctx.openOrders();
  const refs = [1, 2, 3, 4].map((i) => {
    const m = structuredClone(example('order.create', 'full order').request);
    m.key = `FAKE-step-key-${String(i).padStart(8, '0')}`;
    s.g.now += MINUTE;
    return s.post(m).data.ref;
  });
  const [first, second, third, fourth] = refs;
  expect([s.rows('Orders').map((r) => r.check), s.g.mail.length]).toEqual([['', '', '', 'phone'], 3]);
  // 4 to 7
  start(s, 'markPaid', first, 'bank UTR 6001 1234 5678');
  expect([row(s, first).paymentRef, customer(s).paidOrders, customer(s).netRevenue]).toEqual([UTR, 1, 400]);
  expect(start(s, 'markPaid', second, UTR)).toMatch(new RegExp(`${first}[\\s\\S]*Undo Mark paid`));
  start(s, 'undoMarkPaid', first, 'YES');
  expect([row(s, first).status, customer(s).paidOrders]).toEqual(['Placed', 0]);
  start(s, 'markPaid', second, UTR);
  start(s, 'markPaid', first, '600199999999');
  expect(customer(s).paidOrders).toBe(2);
  // 6b
  choose(s, second, 'Cancelled');
  expect(start(s, 'markPaid', third, UTR)).toMatch(new RegExp(`${second}[\\s\\S]*also after a refund`));
  expect(customer(s).paidOrders).toBe(2);
  expect(start(s, 'markShipped', third)).toMatch(/works only from Paid/);
  expect(start(s, 'markShipped', first, '', 'EM000000000IN')).toContain('is Shipped');
  // 8, 10
  s.g.now += HOUR;
  choose(s, third, 'Payment claimed');
  choose(s, fourth, 'Payment claimed', { paste: true });
  for (const ref of [third, fourth]) expect(row(s, ref).statusAt.getTime()).toBe(s.g.now);
  choose(s, third, 'Placed');
  s.edit('Orders', line(s, third), 'statusAt', [[s.date(new Date(s.g.now - 4 * DAY).toISOString())]]);
  // 11 to 13
  s.ctx.setUpDailyJobs();
  s.ctx.setUpDailyJobs();
  expect(s.g.triggers).toHaveLength(2);
  s.g.mail.length = 0;
  s.ctx.dailyJob();
  expect(row(s, third).status).toBe('Expired');
  expect(customer(s).paidOrders).toBe(1);
  const lists = s.g.mail[0][2].split('\n\n').map((p) => [p.split(/[.,(]/)[0].trim(), refs.map((r, i) => (p.includes(r) ? i + 1 : '')).join('')]);
  expect(lists.slice(0, 3)).toEqual([['Payment claimed', '4'], ['New orders since the last list', '1234'], ['Closed since the last list', '3']]);
  s.setCell('Orders', 3, 'total', row(s, fourth).total + 100);
  s.ctx.nightlyJob();
  s.ctx.nightlyJob();
  expect(s.g.mail).toHaveLength(2);
  expect(refs.filter((r) => s.g.mail[1][2].includes(r))).toEqual([fourth]);
  expect(s.g.mail[1][2]).not.toMatch(/OrderItems, row|OLDA/);
});

describe('the README', () => {
  test('another order written down as a copy: its own times, three days, and nothing for the night to name', () => {
    for (const words of ['give it another `ref`, empty `key` and `check`, empty everything from `status` to `consignment`', 'type the time of the new order in `createdAt`', '**Last, choose the status**', 'Copy its rows in **OrderItems** too'])
      expect(advice(words), words).toBe(true);
    for (const old of [{ status: 'Placed' }, { status: 'Delivered', paymentRef: UTR, paidAt: at(-59 * HOUR), shippedAt: at(-30 * HOUR), deliveredAt: at(-HOUR), courier: 'X', consignment: 'EM1111' }]) {
      const s = put(shop(), ME, { createdAt: at(-60 * HOUR), statusAt: at(-60 * HOUR), ...old });
      const { rows } = s.sheet('Orders');
      const copy = [...rows[1]];
      const [from, to] = ['status', 'consignment'].map((c) => rows[0].indexOf(c));
      for (let c = from; c <= to; c++) copy[c] = '';
      for (const [c, v] of Object.entries({ ref: 'WA-1', key: '', check: '', createdAt: at(0), channel: 'whatsapp', phone: OTHER })) copy[rows[0].indexOf(c)] = v;
      rows.push(copy);
      s.sheet('OrderItems').rows.push(['WA-1', ...s.sheet('OrderItems').rows[1].slice(1)]);
      s.edit('Orders', 3, 'status', [['Placed']]);
      s.ctx.nightlyJob();
      expect(s.g.mail).toEqual([]);
      s.g.now += 2 * DAY;
      s.ctx.dailyJob();
      expect(row(s, 'WA-1').status).toBe('Placed');
      start(s, 'markPaid', 'WA-1', '600199999999');
      start(s, 'markShipped', 'WA-1', '', 'EM000000001IN');
      s.g.now += DAY;
      choose(s, 'WA-1', 'Delivered');
      expect(row(s, 'WA-1').deliveredAt - row(s, 'WA-1').shippedAt).toBe(DAY);
      expect(s.rows('Customers').find((c) => c.phone === OTHER)).toMatchObject({ paidOrders: 1, lastOrderAt: at(0) });
    }
  });
  test('cancelled and refunded: only the status; the number stays used, the next morning Customers is right, the night is quiet', () => {
    expect(advice('Set the status to `Cancelled` and leave `paymentRef` as it is')).toBe(true);
    const s = put(put(shop(), ME), 'TK-260101-BBBB', { phone: OTHER });
    start(s, 'markPaid', ME, UTR);
    choose(s, ME, 'Cancelled');
    s.g.now += DAY;
    s.ctx.dailyJob();
    expect([customer(s).paidOrders, customer(s).netRevenue]).toEqual([0, 0]);
    const mails = s.g.mail.length;
    s.ctx.nightlyJob();
    expect(s.g.mail).toHaveLength(mails);
    expect(start(s, 'markPaid', 'TK-260101-BBBB', UTR)).toContain(`already used for ${ME}`);
  });
  test('it explains each word of the jobs, and every menu item for an order', () => {
    const source = ['Jobs.gs', 'Scan.gs'].filter((f) => gsFiles().includes(f)).map(gsSource).join('\n');
    const words = new Set([...source.matchAll(/^ {4}([A-Z]+_FAILED):/gm), ...source.matchAll(/words\.push\('([A-Z_]+)'\)/g)].map((m) => m[1]));
    expect(words.size).toBeGreaterThan(8);
    for (const w of words) expect(readme, w).toContain(`\`${w}\``);
    for (const title of ['Mark paid', 'Undo Mark paid', 'Mark shipped', 'Set up the daily jobs']) expect(readme).toContain(`\n### ${title}\n`);
  });
});
