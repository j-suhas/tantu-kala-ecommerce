// Mark shipped and the couriers (OPS-MENU, OPS-8, R-07, R-48).
import { describe, expect, test } from 'vitest';
import { OTHER_PHONE, PHONE } from '../contracts/load.mjs';
import { during, MINUTE, probe } from './harness.mjs';
import { all, at, flip, ME, NEXT, put, row, shop, start, UTR } from './owner-kit.mjs';

const NUMBER = 'EM000000000IN';
const AT = '@'; // apart, so that the check for email addresses does not mistake these links for one
const paid = (over) => put(shop(), ME, { status: 'Paid', paidAt: at(-MINUTE), paymentRef: UTR, ...over });
const ship = (s, ...answers) => start(s, 'markShipped', ME, ...answers);
const couriers = (s, value) => s.seed('Settings', { key: 'couriers', value: typeof value === 'string' ? value : JSON.stringify(value) });
const template = (trackingUrlTemplate, name = 'DTDC') => [{ name, trackingUrlTemplate }];

test('from Paid and In making: only the shipping cells change, and there is a message to copy', () => {
  for (const status of ['Paid', 'In making']) {
    const s = put(paid({ status, paymentRef: '012345678901', quoteValidUntil: '2026-01-05' }), NEXT, { status: 'Paid' });
    const [before, other] = [row(s, ME), row(s, NEXT)];
    const text = ship(s, '', ' em 000 000 000 in ');
    expect(row(s, ME)).toEqual({ ...before, status: 'Shipped', statusAt: at(0), shippedAt: at(0), courier: 'India Post Speed Post', consignment: NUMBER });
    expect(row(s, NEXT)).toEqual(other);
    expect(text).toMatch(new RegExp(`^${ME} is Shipped`));
    expect(text).toContain(`Tracking number: ${NUMBER}`);
    expect(text).toContain('https://www.indiapost.gov.in/');
    expect(text.split('Copy')[1]).not.toMatch(/Sample|9000000001/);
  }
});

test('R-22: a phone or an order number typed as the tracking number is asked for again', () => {
  const [a, b] = [OTHER_PHONE.slice(0, 5), OTHER_PHONE.slice(5)];
  for (const typed of [`Ravi ${a} ${b}`, `${NUMBER} ${a} ${b}`, OTHER_PHONE, `+91 ${a}-${b}`, `X${PHONE}`, NEXT, 'rq-260101-aaaa']) {
    const s = paid();
    ship(s, '', typed, NUMBER);
    expect(row(s, ME).consignment, typed).toBe(NUMBER);
    expect(s.g.dialogs.some((d) => JSON.stringify(d).includes('without a phone number')), typed).toBe(true);
  }
  const s = paid({ phone: '' });
  ship(s, '', NUMBER);
  expect(row(s, ME).consignment).toBe(NUMBER);
});

test('R-07: refused from every other status, with one sentence that says why, and nothing changes', () => {
  for (const status of ['Placed', 'Payment claimed', 'Delivered', 'Cancelled', 'Expired', 'paid']) {
    const s = paid({ status, paymentRef: '' });
    const before = all(s);
    expect(ship(s, '', NUMBER), status).toMatch(new RegExp(`"${status}", and Mark shipped works only from Paid`));
    expect(s.g.dialogs).toHaveLength(1);
    expect(all(s)).toBe(before);
  }
  const s = paid();
  expect(ship(s, '', () => (s.setCell('Orders', 0, 'status', 'Cancelled'), NUMBER))).toMatch(/Cancelled/);
  expect(row(s, ME).shippedAt).toBe('');
});

test('already Shipped: nothing changes and the message comes again, with the number that stands there', () => {
  const s = paid();
  ship(s, '', NUMBER);
  s.setCell('Orders', 0, 'consignment', 'EM111111111IN');
  const before = all(s);
  expect(ship(s)).toMatch(/already Shipped[\s\S]*EM111111111IN/);
  expect(all(s)).toBe(before);
});

test('an order set to Paid by hand can be shipped, and the window says that no payment number is there', () => {
  const s = paid({ paymentRef: '' });
  ship(s, '', NUMBER);
  expect(s.g.dialogs[0].text).toMatch(/no payment number/i);
  expect(row(s, ME).status).toBe('Shipped');
});

test('a wrong choice or number is asked again, Cancel changes nothing', () => {
  for (const answers of [['7', null], ['x', null], [null], ['', 'EM 1/2?', null], ['', '9000000001', null], ['', '+919000000001', null], ['', '', null], ['', '..', null], ['2', '', null]]) {
    const s = paid();
    const before = all(s);
    ship(s, ...answers);
    expect(s.g.dialogs, JSON.stringify(answers)).toHaveLength(answers.length);
    expect(all(s)).toBe(before);
  }
});

test('another courier: its name, the number and no link', () => {
  const s = paid();
  const text = ship(s, '2', 'Sample Courier', 'AB-123456');
  expect(row(s, ME)).toMatchObject({ courier: 'Sample Courier', consignment: 'AB-123456' });
  expect(text).toContain('with Sample Courier');
  expect(text).not.toContain('http');
});

describe('R-48: couriers from the Settings tab', () => {
  test('a good list: the template gets the number, and India Post stays first', () => {
    const s = paid();
    couriers(s, template('https://www.dtdc.com/track?no={number}&x={number}'));
    expect(ship(s, '2', 'D00000001')).toContain('https://www.dtdc.com/track?no=D00000001&x=D00000001');
    expect(s.g.dialogs[0].text).toMatch(/1 {2}India Post Speed Post\n2 {2}DTDC\n3 {2}Another courier/);
    const t = paid();
    couriers(t, template('https://www.indiapost.gov.in/t/{number}', 'India Post Speed Post'));
    expect(ship(t, '', NUMBER)).toContain(`https://www.indiapost.gov.in/t/${NUMBER}`);
  });
  test('a bad list is not used, the owner is told, and nobody gets such a link', () => {
    const bad = [
      'javascript:alert({number})', 'http://www.dtdc.com/{number}', 'https://dtdc.com.evil.example/{number}', 'https://evil.example/{number}',
      `https://www.dtdc.com${AT}evil.example/{number}`, 'https://{number}.dtdc.com/', `https://www.dtdc.com\\${AT}evil.example/{number}`, 'https://www.dtdc.com:8080/{number}',
      'https://www.dtdc.com/', ' https://www.dtdc.com/{number}', 'https://www.dtdc.com/"{number}', '//www.dtdc.com/{number}', 'https://www.dtdc.com/{number}\nhttps://evil.example', `https://www.dtdc.com/{number}${'x'.repeat(300)}`, 5, null,
    ];
    const lists = [...bad.map((u) => template(u)), 'not json', '5', {}, [null], [{ name: 'DTDC' }], [{ name: '', trackingPageUrl: 'https://www.dtdc.com/' }],
      [{ name: 'DTDC', trackingPageUrl: 'https://evil.example/' }], [{ name: 'DTDC', trackingPageUrl: 'https://www.dtdc.com/', other: 1 }],
      [{ name: 'DTDC', trackingPageUrl: 'https://www.dtdc.com/', trackingUrlTemplate: 'https://www.dtdc.com/{number}' }],
      [{ name: 'DTDC', trackingPageUrl: 'https://www.dtdc.com/' }, { name: 'DTDC', trackingPageUrl: 'https://www.dtdc.com/' }]];
    for (const list of lists) {
      const s = paid();
      couriers(s, list);
      const text = ship(s, '', NUMBER);
      expect(s.g.dialogs[0].text, JSON.stringify(list)).toMatch(/couriers in Settings/);
      expect(s.g.dialogs[0].text).not.toContain('DTDC');
      expect(text).not.toContain('evil');
      expect(row(s, ME).status).toBe('Shipped');
    }
  });
  test('a number cannot change the host or the path', () => {
    const { ctx } = shop();
    const courier = template('https://www.dtdc.com/t/{number}')[0];
    for (const number of ['../x', 'a/b?c#d', '$&', '@evil.example']) {
      const { url } = ctx.courierLink_(courier, number);
      expect(url).toBe(`https://www.dtdc.com/t/${encodeURIComponent(number)}`);
      expect(new URL(url).host).toBe('www.dtdc.com');
    }
  });
});

test('sorted in the moment of the write: the text names every cell, and is not "Shipped"', () => {
  const s = put(paid(), NEXT, { status: 'Paid' });
  during(s, 'Orders.setValues', 'before', () => flip(s));
  const text = ship(s, '', NUMBER);
  for (const c of ['status', 'statusAt', 'claimedAt', 'paidAt', 'paymentRef', 'shippedAt', 'deliveredAt', 'quoteValidUntil', 'courier', 'consignment']) expect(text).toContain(c);
  expect(text).not.toMatch(/is Shipped/);
});

test('a fault at any single call: the last text is true, and the next try ends well', () => {
  const count = (() => { const s = paid(); const p = probe(s); ship(s, '', NUMBER); return p.n; })();
  for (const when of ['before', 'after'])
    for (let k = 1; k <= count; k++) {
      const s = paid();
      const p = probe(s);
      p.hook = (c) => {
        if (c.n !== k || c.when !== when) return;
        if (/\.(tryLock|releaseLock)$/.test(c.name)) s.g.locked = false; // Google lets go of it at the next dialog
        throw new Error('Google is away');
      };
      let text = '';
      try { text = ship(s, '', NUMBER); } catch { /* the dialog itself */ }
      const about = `${when} call ${k}: ${p.calls[k - 1]}: ${text}`;
      const isShipped = row(s, ME).status === 'Shipped';
      if (/^Nothing was changed|was not changed/.test(text)) expect(isShipped, about).toBe(false);
      if (/is Shipped/.test(text)) expect(isShipped, about).toBe(true);
      p.hook = null;
      expect(ship(s, '', NUMBER), about).toContain(NUMBER);
      expect(row(s, ME), about).toMatchObject({ status: 'Shipped', consignment: NUMBER, paymentRef: UTR });
    }
});
