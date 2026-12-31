// "Quote a request", fix round 1: rows that were deleted, copied, sorted or archived between two quotes, the other orders
// of the same request, and Erase with two phones. Each step of a window is done word for word.
import { describe, expect, test } from 'vitest';
import { OTHER_PHONE, PHONE } from '../contracts/load.mjs';
import { HOUR } from './harness.mjs';
import { asKeeper } from './drive-kit.mjs';
import { all, at, DAY, OTHER, shop, start, UTR } from './owner-kit.mjs';

const RQ = 'RQ-260101-AAAA';
const ask = (s, over = {}) => {
  s.seed('Requests', {
    id: RQ, key: 'FAKE-request-key-00001', payloadHash: 'h', type: 'custom', createdAt: at(-HOUR), name: 'Sample Customer', phone: `+91${PHONE}`, quantity: 20,
    description: 'Red crochet dolls', cart: '', address: '1 Sample Street', pincode: '411038', city: 'Pune', state: '', photoCount: 0, status: 'New', ...over,
  });
  return s;
};
const orders = (s) => s.rows('Orders');
const request = (s) => s.rows('Requests')[0];
const lines = (s) => s.sheet('Orders').rows;
const cell = (s, i, column, value) => s.setCell('Orders', i, column, value);
const askCell = (s, column, value) => s.setCell('Requests', 0, column, value);
const quote = (s, ...answers) => {
  s.g.active = { tab: 'Requests', row: 2 };
  return start(s, 'quoteRequest', null, ...answers);
};
const quoted = (over, ...prices) => {
  const s = ask(shop(), over);
  for (const price of prices) quote(s, price, '0', 'YES');
  return s;
};
const windows = (s) => s.g.dialogs.map((d) => d.text).join('\n');
const numbers = (s) => orders(s).map((o) => o.key.split(':')[2]);
const open = (s) => orders(s).filter((o) => ['Placed', 'Payment claimed'].includes(o.status));
const night = (s) => { s.ctx.nightlyJob(); return s.g.mail.at(-1)?.[2] ?? ''; };

describe('the number in the key', () => {
  test('the highest one plus 1, whatever is deleted or sorted', () => {
    const s = quoted({}, '100', '200', '300');
    lines(s).splice(1, 2);
    quote(s, '400', '0', 'YES');
    expect(numbers(s)).toEqual(['3', '4']);
    lines(s).push(...lines(s).splice(1).reverse());
    quote(s, '500', '0', 'YES');
    expect(numbers(s).sort()).toEqual(['3', '4', '5']);
    expect(open(s).map((o) => o.total)).toEqual([500]);
    expect(orders(s).find((o) => o.total === 500).ownerNotes).toBe(`Own price: quote 5 for ${RQ}, in place of ${orders(s).find((o) => o.total === 400).ref}`);
  });
  test('ten and more are numbers, not words', () => {
    const s = quoted({}, ...Array.from({ length: 11 }, (_, i) => String(100 + i)));
    cell(s, 10, 'status', 'Cancelled');
    cell(s, 10, 'address', 'Newest Street');
    quote(s, '900', '0', 'YES');
    expect(orders(s).at(-1)).toMatchObject({ address: 'Newest Street', total: 900 });
    expect(numbers(s).at(-1)).toBe('12');
  });
  test('a number in an archive tab, or in any tab of hers, does not come back', () => {
    for (const name of ['Orders archive 2026-01-01 0900', 'Old things']) {
      const s = quoted({}, '100', '200');
      cell(s, 1, 'status', 'Cancelled');
      Object.assign(s.addSheet(name), { rows: lines(s).splice(1, 2), maxCols: 40 });
      askCell(s, 'orderRef', '');
      quote(s, '300', '0', 'YES');
      expect(numbers(s)).toEqual(['3']);
      lines(s).push(...s.sheet(name).rows.splice(0)); // she brings them back
      quote(s, '400', '0', 'YES');
      expect(numbers(s).sort()).toEqual(['1', '2', '3', '4']);
      expect(open(s).map((o) => o.total)).toEqual([400]);
    }
  });
  test('an emptied key: the reason of the order still shows its number', () => {
    const s = quoted({}, '100', '200');
    cell(s, 1, 'status', 'Cancelled');
    cell(s, 1, 'key', '');
    askCell(s, 'orderRef', '');
    quote(s, '300', '0', 'YES');
    expect(orders(s).at(-1).key).toBe(`quote:${RQ}:3`);
  });
  test('Google away while it looks into the other tabs: nothing was changed', () => {
    const s = quoted({}, '100');
    s.addSheet('Old things').rows.push(['x']);
    const { getSheets } = s.ctx.SpreadsheetApp.getActiveSpreadsheet();
    s.ctx.SpreadsheetApp.getActiveSpreadsheet().getSheets = () => { throw new Error('Google is away'); };
    const before = all(s);
    expect(quote(s, '200', '0', 'YES')).toMatch(/^Nothing was changed/);
    expect(all(s)).toBe(before);
    s.ctx.SpreadsheetApp.getActiveSpreadsheet().getSheets = getSheets;
  });
});

describe('copied rows', () => {
  test('the key in two rows: both named, never "cancel", and emptying it in the copy works', () => {
    for (const isCancelled of [false, true]) {
      const s = quoted({}, '100');
      const copy = [...lines(s)[1]];
      copy[0] = 'TK-260101-CCCC';
      copy[lines(s)[0].indexOf('phone')] = OTHER;
      if (isCancelled) cell(s, 0, 'status', 'Cancelled');
      lines(s).push(copy);
      s.seed('OrderItems', { ...s.rows('OrderItems')[0], ref: 'TK-260101-CCCC' });
      const before = all(s);
      const text = quote(s);
      expect(text).toMatch(/^Nothing was changed/);
      for (const word of [orders(s)[0].ref, 'TK-260101-CCCC', 'rows 2 and 3', 'Empty "key" in the copy']) expect(text).toContain(word);
      expect(text).toContain(`${orders(s)[0].ref} stands in orderRef`);
      expect(text).not.toMatch(/Cancelled/);
      expect(s.g.dialogs).toHaveLength(1);
      expect(all(s)).toBe(before);
      expect(night(s)).toMatch(new RegExp(`One "key" in two rows.*\\n- ${orders(s)[0].ref}\\n- TK-260101-CCCC`));
      cell(s, 1, 'key', '');
      quote(s, '200', '0', 'YES');
      expect(orders(s)[1]).toMatchObject({ ref: 'TK-260101-CCCC', status: 'Placed', phone: OTHER });
      expect(orders(s).at(-1)).toMatchObject({ total: 200, phone: `+91${PHONE}` });
      expect(orders(s)[0].status).toBe('Cancelled');
    }
  });
  test('the reference in two rows, with and without the key: refused before a price, and the step works', () => {
    for (const hasKey of [true, false]) {
      const s = quoted({}, '100');
      const copy = [...lines(s)[1]];
      if (!hasKey) copy[1] = '';
      lines(s).push(copy);
      const { ref } = orders(s)[0];
      const text = quote(s);
      expect(text).toContain(`${ref} is in two rows of Orders, rows 2 and 3`);
      expect(s.g.dialogs).toHaveLength(1);
      cell(s, 1, 'ref', `${ref.slice(0, -1)}${ref.endsWith('A') ? 'B' : 'A'}`);
      cell(s, 1, 'key', '');
      expect(quote(s, '100', '0', 'YES')).toContain(ref);
    }
  });
  test('an order without a reference: refused, and nothing is written', () => {
    const s = quoted({}, '100');
    const { ref } = orders(s)[0];
    cell(s, 0, 'ref', '');
    expect(quote(s)).toMatch(/row 2 of Orders.*Version history/);
    cell(s, 0, 'ref', ref);
    expect(quote(s, '', '', 'YES')).toContain(ref);
  });
});

describe('Mark paid, when the request has another open order', () => {
  test('named before and after, and the steps bring everything in order', () => {
    const s = quoted({}, '100', '200');
    const [old, now] = orders(s);
    const text = start(s, 'markPaid', old.ref, UTR);
    expect(s.g.dialogs[0].text).toMatch(new RegExp(`${RQ}.*${now.ref} is open too.*When this payment is saved, set ${now.ref} to Cancelled, and set ${RQ} in Requests to Accepted`));
    expect(text).toMatch(new RegExp(`is Paid.*Now set ${now.ref} to Cancelled, and set ${RQ} in Requests to Accepted`, 's'));
    s.edit('Orders', 3, 'status', [['Cancelled']]);
    askCell(s, 'status', 'Accepted');
    expect(start(s, 'markPaid', old.ref)).not.toMatch(/Now set/);
    s.g.now += 9 * DAY;
    s.ctx.dailyJob();
    expect(s.g.mail.at(-1)[2]).not.toMatch(/its last day/);
    // A refund of it, and the customer orders again: the windows lead to a true end.
    cell(s, 0, 'status', 'Cancelled');
    expect(quote(s)).toMatch(/Set the request to Quoted/);
    askCell(s, 'status', 'Quoted');
    expect(quote(s)).toMatch(/Log off-site order/);
  });
  test('the other one is claimed: she is asked to look for both payments', () => {
    const s = quoted({}, '100', '200');
    const [old, now] = orders(s);
    cell(s, 1, 'status', 'Payment claimed');
    expect(start(s, 'markPaid', old.ref, UTR)).toMatch(new RegExp(`Is the money there twice\\? Then choose Mark paid for it too.*set ${now.ref} to Cancelled`));
  });
  test('the right order is paid while an old one is open: only that one to cancel', () => {
    const s = quoted({}, '100', '200');
    const [old, now] = orders(s);
    cell(s, 0, 'status', 'Placed');
    const text = start(s, 'markPaid', now.ref, UTR);
    expect(text).toContain(`Now set ${old.ref} to Cancelled. `);
    expect(text).not.toMatch(/to Accepted/);
    expect(request(s).status).toBe('Accepted');
  });
  test('the other one is closed: only the request is left', () => {
    const s = quoted({}, '100', '200');
    cell(s, 1, 'status', 'Expired');
    askCell(s, 'status', 'Expired');
    expect(start(s, 'markPaid', orders(s)[0].ref, UTR)).toMatch(new RegExp(`Now set ${RQ} in Requests to Accepted\\.$`));
  });
  test('nothing to say: no such words', () => {
    const s = quoted({}, '100', '200');
    start(s, 'markPaid', orders(s)[1].ref, UTR);
    expect(windows(s)).not.toMatch(/was made from/);
  });
  test('a refund on the replaced order: the open one can be renewed and changed', () => {
    const s = quoted({}, '100', '200');
    start(s, 'markPaid', orders(s)[0].ref, UTR);
    cell(s, 0, 'status', 'Cancelled');
    expect(quote(s, '', '', 'YES')).toContain('The link is the same');
    quote(s, '300', '0', 'YES');
    expect(orders(s).map((o) => [o.total, o.status, o.paymentRef])).toEqual([[100, 'Cancelled', UTR], [200, 'Cancelled', ''], [300, 'Placed', '']]);
  });
});

describe('Erase, when request and order have two phones', () => {
  const erase = (s, phone) => start(s, 'eraseCustomer', null, phone, phone, 'YES', 'YES');
  const left = (s) => /Sample Customer|Sample Street|dolls/.test(all(s));
  test('the request is named first and last, without its phone, is left alone, and the step clears it', () => {
    const s = asKeeper(quoted({ phone: OTHER }, '100'));
    cell(s, 0, 'phone', `+91${PHONE}`);
    const text = erase(s, PHONE);
    expect(s.g.dialogs[1].text).toMatch(new RegExp(`another one in Requests, ${RQ}`));
    expect(text).toMatch(new RegExp(`Left alone.*Requests, ${RQ}.*choose Erase a customer again`));
    expect(windows(s)).not.toContain(OTHER_PHONE);
    expect(request(s)).toMatchObject({ name: 'Sample Customer', phone: OTHER });
    expect(text).toContain('Customers, row 2');
    askCell(s, 'phone', PHONE);
    s.setCell('Customers', 0, 'phone', PHONE);
    const last = erase(s, PHONE);
    expect(last).toMatch(/^Erased/);
    expect(last).not.toMatch(/Left alone/);
    expect(left(s)).toBe(false);
  });
  test('the other way round: the order is named, and an older order of the same request too', () => {
    const s = asKeeper(quoted({ phone: OTHER }, '100', '200'));
    cell(s, 1, 'phone', `+91${PHONE}`);
    const refs = orders(s).map((o) => o.ref);
    expect(erase(s, PHONE)).toMatch(new RegExp(`Left alone.*Orders, ${refs[0]}, Requests, ${RQ}`));
    const t = asKeeper(quoted({ phone: OTHER }, '100'));
    cell(t, 0, 'phone', `+91${PHONE}`);
    expect(erase(t, OTHER_PHONE)).toMatch(new RegExp(`Left alone.*Orders, ${orders(t)[0].ref}`));
  });
  test('joined by orderRef only, after the key was emptied', () => {
    const s = asKeeper(quoted({ phone: OTHER }, '100'));
    cell(s, 0, 'phone', `+91${PHONE}`);
    cell(s, 0, 'key', '');
    expect(erase(s, PHONE)).toContain(`Requests, ${RQ}`);
  });
  test('one phone in both: no such words, and a run that broke off names it as well', () => {
    const s = asKeeper(quoted({}, '100', '200'));
    expect(erase(s, PHONE)).not.toMatch(/Left alone/);
    expect(left(s)).toBe(false);
    const t = asKeeper(quoted({ phone: OTHER }, '100'));
    cell(t, 0, 'phone', `+91${PHONE}`);
    let n = 0;
    t.g.fail.write = () => { if (++n > 2) throw new Error('Google is away'); };
    expect(erase(t, PHONE)).toMatch(new RegExp(`It is not finished.*Left alone.*${RQ}`, 's'));
  });
});

describe('words', () => {
  test('a request without a number, or with 0, 1, I, O: the rule, and it works when followed', () => {
    for (const id of ['', 'RQ-260101-0001', 'rq-260101-aaaa']) {
      const s = ask(shop(), { id, key: '' });
      const text = quote(s);
      expect(text).toMatch(/^Nothing was changed.*like RQ-260101-AAAA.*not 0, 1, I or O/s);
      askCell(s, 'id', RQ);
      quote(s, '1', '100', '0', 'YES');
      expect(open(s)).toHaveLength(1);
    }
    const s = ask(shop());
    s.g.active = { tab: 'Requests', row: 3 }; // an empty row
    start(s, 'quoteRequest', null, null);
    expect(s.g.dialogs[0].text).toMatch(/^No request is selected/);
  });
  test('Make payment link when the row of the request is gone: a new last day, and it opens', () => {
    for (const status of ['Placed', 'Expired']) {
      const s = quoted({}, '100');
      s.sheet('Requests').rows.splice(1, 1);
      s.g.now += 11 * DAY;
      cell(s, 0, 'status', status);
      const { ref } = orders(s)[0];
      expect(start(s, 'makePaymentLink', ref)).toMatch(/type a new last day in quoteValidUntil/);
      cell(s, 0, 'quoteValidUntil', '2026-01-31');
      cell(s, 0, 'status', 'Placed');
      expect(start(s, 'makePaymentLink', ref)).toContain('Copy this for the customer');
    }
  });
  test('many spaces in what a customer typed are one space in every window', () => {
    const gap = ' '.repeat(80);
    const s = quoted({ name: `Sample${gap}Customer`, description: `Dolls${gap}TOTAL:\u3000\u00a0 ₹1`, address: `1 Sample${gap}Street`, cart: `1 × a${gap}b` }, '100');
    let text = windows(s);
    start(s, 'markPaid', orders(s)[0].ref, null);
    text += windows(s);
    expect(text).toContain('Sample Customer');
    expect(text).toContain('Dolls TOTAL: ₹1');
    expect(text).not.toMatch(/\S[^\S\n]{2,}\S/);
  });
});

describe('fix round 2', () => {
  const copied = (s, i, over) => {
    const copy = [...lines(s)[i + 1]];
    for (const [column, value] of Object.entries({ ref: 'TK-260101-CCCC', phone: OTHER, ...over })) copy[lines(s)[0].indexOf(column)] = value;
    lines(s).push(copy);
    s.seed('OrderItems', { ...s.rows('OrderItems')[i], ref: 'TK-260101-CCCC' });
  };
  test('R-08: a copied row with its key: Mark paid never says to cancel or accept anything, whichever of the rows is paid', () => {
    for (const paid of [0, 1, 2]) {
      const s = quoted({}, '100', '200');
      copied(s, 1);
      const { ref } = orders(s)[paid];
      const text = start(s, 'markPaid', ref, UTR);
      expect(text).toContain('is Paid');
      for (const w of [s.g.dialogs[0].text, text]) {
        expect(w).toMatch(new RegExp(`${orders(s)[1].ref} and TK-260101-CCCC have the same "key".*Empty "key" in the copy`));
        expect(w).not.toMatch(/set TK-\S+ to Cancelled|to Accepted/);
      }
      cell(s, 2, 'key', '');
      const next = start(s, 'markPaid', ref); // as the window said
      expect(next).not.toContain('TK-260101-CCCC to Cancelled');
      if (paid === 0) expect(next).toContain(`Now set ${orders(s)[1].ref} to Cancelled, and set ${RQ}`);
      else expect(next).not.toMatch(/to Cancelled/);
    }
  });
  test('R-08: the copied row is left and the first one is gone: the phones are compared before anything is cancelled', () => {
    const s = quoted({}, '100');
    copied(s, 0);
    lines(s).splice(1, 1);
    askCell(s, 'orderRef', '');
    cell(s, 0, 'key', '');
    quote(s, '200', '0', 'YES'); // the good order
    cell(s, 0, 'key', `quote:${RQ}:1`);
    const text = start(s, 'markPaid', 'TK-260101-CCCC', UTR);
    expect(text).toMatch(/the phones are not the same.*Another customer\? Then TK-260101-CCCC is a copied row: empty its "key"/);
    expect(text).not.toMatch(/Now set/);
    cell(s, 0, 'key', '');
    expect(start(s, 'markPaid', 'TK-260101-CCCC')).not.toMatch(/key|to Cancelled/);
  });
  test('a very large number in a cell is no number, and the last one that can be read leads back to a free one', () => {
    for (const [cells, wanted] of [[['999999999'], '2'], [['9999999'], '2'], [['999999'], '2'], [['999998'], '999999']]) {
      const s = quoted({}, '100');
      cell(s, 0, 'status', 'Cancelled');
      copied(s, 0, { key: `quote:${RQ}:${cells[0]}`, phone: `+91${PHONE}` });
      for (const goods of ['300', '400', '500']) {
        expect(quote(s, goods, '0', 'YES'), `${cells[0]}, ${goods}`).toContain('is saved');
        expect(open(s).map((o) => o.total)).toEqual([Number(goods)]);
      }
      expect(numbers(s)[2]).toBe(wanted);
      expect(new Set(numbers(s)).size).toBe(5);
      if (cells[0].length < 7) continue;
      cell(s, 4, 'status', 'Cancelled');
      cell(s, 4, 'address', 'Newest Street');
      quote(s, '600', '0', 'YES'); // the slip is not taken for the newest order
      expect(orders(s).at(-1).address).toBe('Newest Street');
    }
  });
  test('one number for two requests: a copy goes, another request gets a number of its own', () => {
    const s = quoted({}, '100');
    ask(s, { phone: OTHER, name: 'Other Customer' });
    const text = quote(s);
    expect(text).toMatch(/two rows of Requests.*Delete the copy.*two requests.*new number.*orderRef/s);
    s.setCell('Requests', 1, 'id', 'RQ-260101-AAAB');
    s.g.active = { tab: 'Requests', row: 3 };
    start(s, 'quoteRequest', null, '900', '0', 'YES');
    expect(orders(s).map((o) => [o.phone, o.total, o.status])).toEqual([[`+91${PHONE}`, 100, 'Placed'], [OTHER, 900, 'Placed']]);
    expect(quote(s, '', '', 'YES')).toContain(orders(s)[0].ref);
  });
  test('an order found by its number only, with another phone: compare first, and both steps work', () => {
    const make = () => { const s = quoted({}, '100'); askCell(s, 'orderRef', ''); askCell(s, 'phone', OTHER); return s; };
    const s = make();
    const before = all(s);
    const { ref } = orders(s)[0];
    expect(quote(s)).toMatch(new RegExp(`^Nothing was changed.*Compare name and phone.*Type ${ref} in "orderRef".*give "id" another last letter`, 's'));
    expect(s.g.dialogs).toHaveLength(1);
    expect(all(s)).toBe(before);
    askCell(s, 'orderRef', ref);
    expect(quote(s, '', '', 'YES')).toContain(`${ref} stays at`);
    const t = make();
    askCell(t, 'id', 'RQ-260101-AAAB');
    quote(t, '900', '0', 'YES');
    expect(orders(t).map((o) => [o.phone, o.total, o.status])).toEqual([[`+91${PHONE}`, 100, 'Placed'], [OTHER, 900, 'Placed']]);
  });
  test('after a run that stopped half way the phones are the same, and it goes on', () => {
    const s = quoted({}, '100');
    for (const column of ['orderRef', 'quotedValue', 'quoteValidUntil']) askCell(s, column, '');
    askCell(s, 'status', 'New');
    askCell(s, 'phone', Number(PHONE));
    expect(quote(s, '', '', 'YES')).toContain(orders(s)[0].ref);
    expect(request(s)).toMatchObject({ status: 'Quoted', orderRef: orders(s)[0].ref });
  });
  test('a tab that Google does not let us read does not stop a quote, and the others are still read', () => {
    const s = quoted({}, '100', '200');
    cell(s, 1, 'status', 'Cancelled');
    s.addSheet('Chart');
    Object.assign(s.addSheet('Old things'), { rows: lines(s).splice(1, 2), maxCols: 40 });
    askCell(s, 'orderRef', '');
    const book = s.ctx.SpreadsheetApp.getActiveSpreadsheet();
    const { getSheets } = book;
    book.getSheets = () => getSheets().map((t) => (t.getName() === 'Chart' ? { getName: () => 'Chart', getType: () => 'GRID', getLastRow: () => { throw new Error('Google is away'); } } : t));
    expect(quote(s, '300', '0', 'YES')).toContain('is saved');
    expect(numbers(s)).toEqual(['3']);
  });
});
