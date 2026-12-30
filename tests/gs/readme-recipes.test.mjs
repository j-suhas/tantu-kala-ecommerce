// SCRIPT-FIX, tk-test-data: recipes of apps-script/README.md followed word for word by an owner, on the made-up shop.
// They show what a recipe does to the record when a step is left out, and that the README names that step.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { OTHER_PHONE, PHONE } from '../contracts/load.mjs';
import { example, HOUR } from './harness.mjs';
import { asKeeper, choose, withDrive } from './drive-kit.mjs';
import { at, DAY, ME, NEXT, put, row, shop, start, UTR } from './owner-kit.mjs';
import { backupRows } from './year-end.mjs';
import { setValue, shop as publishShop, start as startPublish } from './publish-kit.mjs';

const README = readFileSync('apps-script/README.md', 'utf8').replace(/\s+/g, ' ');
const part = (from, to) => README.split(from)[1].split(to)[0];
const own = () => asKeeper(withDrive(shop()));
const lastBackup = (s) => s.g.drive.filter((f) => f.bytes).at(-1);

describe('"Bring back everything", steps 4 to 6', () => {
  const THIRD = 'TK-260101-CCCC';
  /** A backup, then a day of work: ME is shipped, NEXT is paid. Three days later everything is brought back. */
  const broughtBack = () => {
    const s = own();
    put(s, ME, { phone: `+91${PHONE}`, status: 'Paid', paidAt: at(-HOUR), paymentRef: UTR });
    put(s, NEXT, { phone: `+91${OTHER_PHONE}` });
    put(s, THIRD, { phone: `+91${Number(PHONE) + 76}` });
    choose(s, 'backUpNow');
    const file = lastBackup(s);
    s.g.now += DAY;
    start(s, 'markShipped', ME, '', 'EM123456789IN');
    start(s, 'markPaid', NEXT, '600199999999');
    s.g.now += 3 * DAY;
    choose(s, 'backUpNow'); // step 4
    for (const name of ['Orders', 'OrderItems', 'Customers', 'Requests']) s.sheet(name).rows = backupRows(s, file, name);
    return s; // step 6: no order came after the backup, so there is nothing to add
  };
  test('what happened to an order after the backup is gone, and no email says so', () => {
    const s = broughtBack();
    expect(row(s, ME)).toMatchObject({ status: 'Paid', consignment: '', shippedAt: '' }); // it is on its way already
    expect(row(s, NEXT)).toMatchObject({ status: 'Placed', paymentRef: '', paidAt: '' }); // its money came
    s.ctx.nightlyJob();
    expect(s.g.mail).toEqual([]);
    s.g.now += 12 * HOUR;
    s.ctx.dailyJob();
    // README: "Closed since the last list, because nobody paid | nothing."
    expect(s.g.mail[0][2]).toMatch(new RegExp(`because nobody paid \\(2\\)\n- ${NEXT}, ₹519, Expired`));
    // A second parcel, and one payment for two orders: nothing holds them back.
    expect(start(s, 'markShipped', ME, '', 'EM999999999IN')).toMatch(/is Shipped/);
    expect(start(s, 'markPaid', THIRD, '600199999999')).toMatch(/is Paid/);
  });
  test('steps 7 and 8: with the cells of the file of step 4 and Mark paid once more, everything is as it was', () => {
    const s = broughtBack();
    const file = backupRows(s, lastBackup(s), 'Orders');
    const [from, to] = ['status', 'consignment'].map((c) => file[0].indexOf(c));
    s.sheet('Orders').rows.slice(1).forEach((line, i) => {
      const theirs = file.find((r) => r[0] === line[0]);
      s.edit('Orders', i + 2, 'status', [Array.from({ length: to - from + 1 }, (_, n) => theirs[from + n] ?? '')], { paste: true });
    });
    expect(start(s, 'markPaid', NEXT)).not.toMatch(/Nothing was changed: /);
    expect(row(s, ME)).toMatchObject({ status: 'Shipped', consignment: 'EM123456789IN', shippedAt: at(DAY), paymentRef: UTR });
    expect(row(s, NEXT)).toMatchObject({ status: 'Paid', paymentRef: '600199999999', paidAt: at(DAY), statusAt: at(DAY) });
    expect(s.rows('Customers').find((c) => c.phone === `+91${OTHER_PHONE}`)).toMatchObject({ paidOrders: 1, netRevenue: 400 });
    expect(start(s, 'markPaid', THIRD, '600199999999')).toContain(NEXT); // the number is used
    expect(row(s, THIRD).status).toBe('Placed');
  });
  test('the README says to compare status, payment and parcel of the orders with the file of step 4', () => {
    expect(part('**Bring back everything**', '**No backup was made:**')).toMatch(/status.*(?:paymentRef|payment number)|(?:paymentRef|payment number).*status/i);
  });
  test('a Publish log from before the last publish stops the builds, until Publish is chosen again', () => {
    const s = publishShop();
    const build = () => s.post({ v: 1, action: 'site.export', buildId: 'b1', hp: '', payload: { buildToken: s.g.props.BUILD_TOKEN } });
    startPublish(s, 'publishSite', 'YES');
    const old = s.sheet('Publish log').rows.map((r) => [...r]);
    s.g.now += HOUR;
    setValue(s, 'shipping.standard', 99);
    startPublish(s, 'publishSite', 'YES');
    expect(build()).toMatchObject({ ok: true, data: { settings: { shipping: { standard: 99 } } } });
    s.sheet('Publish log').rows = old; // the row below the pasted ones is deleted, as step 5 says
    expect(build().ok).toBe(false);
    expect(s.rows('Log').at(-1).error).toBe('PUBLISH_LOG');
    s.g.now += HOUR;
    startPublish(s, 'publishSite', 'YES');
    expect(build().ok).toBe(true);
  });
});

describe('"Get one row back"', () => {
  test('the row is as it was on the day of the backup: "I\'ve paid" of later is lost', () => {
    const s = own();
    const { ref, claimToken } = s.post(example('order.create', 'smallest order').request).data;
    s.edit('Orders', 2, 'status', [['Cancelled']]);
    choose(s, 'backUpNow');
    s.g.now += HOUR;
    s.post({ v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref, claimToken } });
    expect(row(s, ref).claimedAt).not.toBe('');
    s.sheet('Orders').rows.splice(1, 1, backupRows(s, lastBackup(s), 'Orders')[1]);
    s.g.now += DAY;
    s.ctx.dailyJob();
    expect(s.g.mail.at(-1)[2]).not.toMatch(/Says they paid/);
  });
  test('Customers counts a paid order again only after Mark paid was chosen once more', () => {
    const s = own();
    put(s, ME, { phone: `+91${PHONE}` });
    put(s, NEXT, { phone: `+91${PHONE}` });
    start(s, 'markPaid', ME, UTR);
    choose(s, 'backUpNow');
    s.sheet('Orders').rows.splice(1, 1);
    start(s, 'markPaid', NEXT, 'cash');
    s.sheet('Orders').rows.push(backupRows(s, lastBackup(s), 'Orders')[1]);
    s.g.now += DAY;
    s.ctx.dailyJob();
    expect(s.rows('Customers')[0].paidOrders).toBe(1);
    start(s, 'markPaid', ME);
    expect(s.rows('Customers')[0]).toMatchObject({ paidOrders: 2, netRevenue: 800 });
  });
});

describe('"To write down another order you can copy a row"', () => {
  const COPY = part('To write down another order you can copy a row.', 'Copy its rows in **OrderItems**');
  test('what the recipe does not name stays that of the first customer, also after that one was erased', () => {
    const s = own();
    put(s, ME, { phone: `+91${PHONE}`, status: 'Delivered', paidAt: at(-HOUR), paymentRef: UTR, giftMessage: 'Dear Meera, love Asha', note: 'Leave it with Ravi' });
    const { rows } = s.sheet('Orders');
    const line = Array.from(rows[0], (_, i) => rows[1][i] ?? '');
    const place = (c) => rows[0].indexOf(c);
    line.fill('', place('status'), place('consignment') + 1);
    Object.entries({ ref: 'WA-7', key: '', check: '', createdAt: s.date(s.g.now), channel: 'whatsapp', name: 'Other Person', phone: `+91${OTHER_PHONE}`, address: '9 Sample Road' }).forEach(([c, v]) => { line[place(c)] = v; });
    rows.push(line);
    s.edit('Orders', 3, 'status', [['Placed']]);
    expect(choose(s, 'eraseCustomer', PHONE, PHONE)).not.toMatch(/WA-7/);
    expect(row(s, ME)).toMatchObject({ giftMessage: '', note: '' });
    expect(row(s, 'WA-7')).toMatchObject({ name: 'Other Person', giftMessage: 'Dear Meera, love Asha', note: 'Leave it with Ravi' });
  });
  test('the README names note and giftMessage', () => {
    expect(COPY).toMatch(/note/);
    expect(COPY).toMatch(/gift/i);
    for (const c of ['payloadHash', 'giftWrap', 'pincode', 'city', 'state']) expect(COPY).toContain(`\`${c}\``);
    expect(README.split('Copy its rows in **OrderItems** too')[1].slice(0, 200)).toContain('`personalisation`');
  });
});

test('orders moved to a tab "Orders archive …": their payment number is free, Customers counts them no more, no email says so', () => {
  const s = own();
  put(s, ME, { phone: `+91${PHONE}` });
  start(s, 'markPaid', ME, UTR);
  s.edit('Orders', 2, 'status', [['Delivered']]);
  choose(s, 'backUpNow');
  const { rows } = s.sheet('Orders');
  s.addSheet('Orders archive 2026').rows.push([...rows[0]], rows.splice(1, 1)[0]);
  put(s, NEXT, { phone: `+91${PHONE}` });
  expect(start(s, 'markPaid', NEXT, UTR)).toMatch(/is Paid/);
  expect(s.rows('Customers')[0].paidOrders).toBe(1);
  s.g.now += DAY;
  s.ctx.dailyJob();
  expect(s.g.mail.at(-1)[2]).not.toMatch(/gone/);
});
