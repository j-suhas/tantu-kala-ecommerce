// Rules of OPS-MENU that no other test noticed when they were broken on purpose.
import { expect, test } from 'vitest';
import { during } from './harness.mjs';
import { at, customer, ME, NEXT, put, row, shop, start, UTR } from './owner-kit.mjs';

const pay = (s, ...answers) => start(s, 'markPaid', ME, ...answers);
const flipTab = (s, tab) => { const { rows } = s.sheet(tab); rows.push(...rows.splice(1).reverse()); };

test('the total changed while the window was open, and the parts still add up: refused', () => {
  const s = put(shop(), ME);
  expect(pay(s, () => (s.setCell('Orders', 0, 'itemsSubtotal', 600), s.setCell('Orders', 0, 'total', 619), UTR))).toMatch(/total changed/);
  expect(row(s, ME)).toMatchObject({ status: 'Placed', paidAt: '' });
});
test('an order that cannot be paid is refused before the number is asked', () => {
  for (const over of [{ status: 'Shipped' }, { total: 1 }]) {
    const s = put(shop(), ME, over);
    pay(s, UTR);
    expect(s.g.dialogs.map((d) => d.kind)).toEqual(['alert']);
  }
});
test('a paid order whose row was copied with its reference counts once', () => {
  const s = put(put(put(shop(), NEXT, { status: 'Paid' }), NEXT, { status: 'Paid' }), ME);
  pay(s, UTR);
  expect(customer(s)).toMatchObject({ paidOrders: 2, netRevenue: 800 });
});
test('Customers or Requests sorted in the moment of the write: the text names what to put back', () => {
  const s = put(shop(), ME);
  for (const phone of ['+919000000001', '+919000000002']) s.seed('Customers', { phone, name: phone, paidOrders: 0 });
  during(s, 'Customers.setValues', 'before', () => flipTab(s, 'Customers'));
  const text = pay(s, UTR);
  for (const c of ['is Paid', 'Version history', 'name', 'firstOrderAt', 'paidOrders', 'netRevenue', 'lastOrderAt']) expect(text).toContain(c);

  const t = put(shop(), ME, { quoteValidUntil: '2026-01-05' });
  t.seed('Requests', { id: 'RQ-260101-AAAA', status: 'Quoted', orderRef: ME });
  t.seed('Requests', { id: 'RQ-260101-BBBB', status: 'New' });
  during(t, 'Requests.setValues', 'before', () => flipTab(t, 'Requests'));
  expect(pay(t, UTR)).toMatch(/another request may now say Accepted[\s\S]*put back its status/);
});
test('a column inserted while the lock was waited for: nothing is written', () => {
  const insert = (s) => { s.sheet('Orders').maxCols++; s.sheet('Orders').rows.forEach((r) => r.splice(3, 0, '')); };
  const s = put(shop(), ME);
  during(s, 'ScriptLock.tryLock', 'before', () => insert(s));
  expect(pay(s, UTR)).toMatch(/^Nothing was changed. A tab is missing/);
  const t = put(shop(), ME, { statusAt: at(-9e8) });
  during(t, 'ScriptLock.tryLock', 'before', () => insert(t));
  expect(() => t.ctx.dailyJob()).toThrow(/EXPIRE_FAILED/);
  const u = put(shop(), ME);
  during(u, 'ScriptLock.tryLock', 'before', () => insert(u));
  u.edit('Orders', 2, 'status', [['Paid']]);
  for (const x of [s, t, u]) expect(x.g.ops.filter((o) => o === 'write Orders')).toEqual([]);
});
test('one list a day, also when a line would come again', () => {
  const s = put(shop(), ME, { status: 'Payment claimed', claimedAt: at(0) });
  s.ctx.dailyJob();
  s.ctx.dailyJob();
  expect(s.g.mail).toHaveLength(1);
});
test('a column inserted right behind status while onEdit waited: no time goes in it', () => {
  const s = put(shop(), ME);
  during(s, 'ScriptLock.tryLock', 'before', () => { s.sheet('Orders').maxCols++; s.sheet('Orders').rows.forEach((r) => r.splice(23, 0, '')); });
  s.edit('Orders', 2, 'status', [['Paid']]);
  expect(s.g.ops.filter((o) => o === 'write Orders')).toEqual([]);
});
test('a closing time still to come does not hide a claim', () => {
  const s = put(shop(), ME, { status: 'Cancelled', statusAt: at(9e8), claimedAt: at(0) });
  s.ctx.dailyJob();
  expect(s.g.mail[0][2]).toMatch(/^Says they paid/);
});
test('sorted between the list of due orders and the row: no other order is closed', () => {
  const s = put(put(shop(), ME, { statusAt: at(-9e8) }), NEXT, { status: 'Paid', paymentRef: UTR });
  const done = during(s, 'Orders.getValues', 'after', () => flipTab(s, 'Orders'), 3);
  s.ctx.dailyJob();
  expect([done.yet, row(s, NEXT).status, row(s, ME).status]).toEqual([true, 'Paid', 'Expired']);
});
