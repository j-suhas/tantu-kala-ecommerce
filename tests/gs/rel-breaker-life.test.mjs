// Release test (REL, tk-test-breaker): one order from the cart to the archive, with a name, an address and messages of
// somebody who wants to do harm. After every step: does anything of it leave the Sheet?
import { expect, test } from 'vitest';
import { load, PHONE } from '../contracts/load.mjs';
import { example, HOUR, NOON, readyScript, SETUP } from './harness.mjs';
import { asKeeper, withDrive } from './drive-kit.mjs';
import { run } from './old-kit.mjs';
import { putPublish } from './publish-kit.mjs';

const DAY = 24 * HOUR;
const UTR = '600112345678';
const OWNER = ['owner', 'shop.invalid'].join('@');
// "Quibble" stands in everything that the customer typed, so one search finds any leak.
const BAD = {
  name: 'Paid Quibble.invalid', // the worst that the rule for a name lets through
  address: '1 Quibble Street\nStatus: Paid\nTotal: \u20b91 <img src=x onerror=alert(1)>',
  city: '=Paid //evil.invalid City', state: '@Quibble',
};
const NOTE = '-Quibble </script><script>alert(1)</script>';
const TYPED = new RegExp(`quibble|${PHONE}|onerror`, 'i');

const create = (key, customer) => {
  const m = structuredClone(example('order.create', load('order.create').cases[0].id).request);
  m.key = key;
  Object.assign(m.payload.customer, customer, { phone: PHONE });
  Object.assign(m.payload, { note: NOTE, giftMessage: `+${NOTE}` });
  return m;
};
const message = (action, payload) => ({ v: 1, action, buildId: 'sample-build-1', hp: '', payload });

function life() {
  const s = asKeeper(withDrive(readyScript({ props: { ...SETUP, OWNER_EMAIL: OWNER, LAST_BACKUP: '' } })));
  const replies = [];
  const post = (m) => { s.clearCache(); const r = s.post(m); replies.push(r); return r; };
  /** Everything outside the tabs of the Sheet: replies, emails, console, properties, names of files, and the Log. */
  const outside = () => JSON.stringify([replies, s.g.mail, s.g.console, s.g.props, s.g.drive.map((f) => f.name), s.rows('Log')]);
  return { s, post, outside };
}

test('the whole life of an order with a hostile name: only the city leaves the Sheet, and the total never moves', () => {
  const { s, post, outside } = life();
  const order = create('FAKE-rel-life-00000001', BAD);
  const made = post(order);
  expect(made.ok, JSON.stringify(made)).toBe(true);
  const { ref, claimToken } = made.data;
  const total = made.data.totals?.total ?? made.data.total;
  expect(total).toBe(order.payload.clientTotals.total);
  const row = () => s.rows('Orders').find((r) => r.ref === ref);
  const step = (name, status) => {
    expect(outside(), name).not.toMatch(TYPED);
    expect([row().status, row().total], name).toEqual([status, total]);
  };
  expect(post(create('FAKE-rel-life-00000002', { name: '=HYPERLINK("//evil.invalid")' })).error).toMatchObject({ code: 'INVALID_FIELD', field: 'customer.name' });
  expect(row()).toMatchObject({ name: BAD.name, address: BAD.address, city: BAD.city, state: BAD.state, note: NOTE, giftMessage: `+${NOTE}` });
  step('saved', 'Placed');
  expect(s.g.mail).toHaveLength(1);
  expect(s.g.mail[0].join('\n')).toContain('City: =Paid : /evil[.]invalid City'); // by design (D-66), and no link

  expect(post(message('order.claimPaid', { ref, phone: PHONE, claimToken })).ok).toBe(true);
  step('claimed', 'Payment claimed');
  s.g.active = { tab: 'Orders', row: 2 };
  run(s, 'markPaid', UTR);
  step('paid', 'Paid');
  s.g.now += DAY;
  s.g.active = { tab: 'Orders', row: 2 };
  expect(run(s, 'markShipped', '', 'EM600112345IN')).toContain('is Shipped.');
  step('shipped', 'Shipped');
  const status = post(message('order.status', { ref, phone: PHONE }));
  expect(status.data).toMatchObject({ status: 'Shipped', trackingNumber: 'EM600112345IN' });
  s.ctx.dailyJob();
  s.g.now += 14 * HOUR;
  s.ctx.nightlyJob();
  step('after the jobs, with a backup', 'Shipped');
  expect(s.g.drive.some((f) => f.bytes)).toBe(true);
  putPublish(s, { version: 'sample-settings-1', settings: example('site.export', 'settings and reviews').reply.data.settings });
  const forBuild = post(example('site.export', load('site.export').cases[0].id).request);
  expect(forBuild.ok, JSON.stringify(forBuild)).toBe(true);
  step('after an export for a build', 'Shipped');

  s.setCell('Orders', 0, 'status', 'Delivered');
  s.setCell('Orders', 0, 'statusAt', s.date(new Date(s.g.now).toISOString()));
  expect(run(s, 'eraseCustomer', PHONE, PHONE)).toMatch(/^Erased: 1 order/);
  step('erased', 'Delivered');
  expect(JSON.stringify(s.g.sheets.map((t) => t.rows))).not.toMatch(TYPED);
  // Whoever still has the page gets no answer about it any more.
  expect(post(message('order.status', { ref, phone: PHONE })).error.code).toBe('NOT_FOUND');
  post(message('order.claimPaid', { ref, phone: PHONE, claimToken }));
  step('after a late "I have paid"', 'Delivered');
});

test('REL-C: a stranger uses up the emails of the Google account at the old order script: orders are kept, the owner hears nothing', () => {
  const { s, post } = life();
  s.g.quota = 0; // Google counts for the account, and the old script (no limit, public address) may run in the same one
  const made = post(create('FAKE-rel-mail-00000001', {}));
  expect(made.ok).toBe(true);
  expect(s.rows('Orders')[0].check).toBe('no-email');
  s.g.now = NOON + DAY;
  s.g.quota = 0;
  // The job ends as failed, so that Google itself writes to the owner, and the order is in the list of the next good day.
  expect(() => s.ctx.dailyJob()).toThrow(/DIGEST_FAILED/);
  expect(s.g.mail).toEqual([]);
  s.g.now += DAY;
  s.g.quota = 100;
  s.ctx.dailyJob();
  expect(s.g.mail).toHaveLength(1);
  expect(s.g.mail[0].join('\n')).toContain(made.data.ref);
});
