// The shop's month for OPS-MENU part A: orders, "I've paid", the menu, hand edits, sorts, copies, deletions, both jobs.
// `book` is a record of what is true, kept without any function of the script. After every job and each evening
// the Sheet and the emails are compared with it. Made-up people only.
import { expect } from 'vitest';
import { PHONE } from '../contracts/load.mjs';
import { HOUR, MINUTE, NOON } from './harness.mjs';
import { DAY, OWNER, shop, start } from './owner-kit.mjs';

const START = NOON - 12 * HOUR; // midnight in India, 1 January
const PAID = ['Paid', 'In making', 'Shipped', 'Delivered'];
const india = (t) => new Date(t + 5.5 * HOUR).toISOString();
const dayOf = (t) => india(t).slice(0, 10);
const clock = (t) => (t === '' ? 'time not known' : india(t).slice(0, 16).replace('T', ' '));
const isDate = (v) => Object.prototype.toString.call(v) === '[object Date]';
const plain = (v) => (isDate(v) ? v.getTime() : v);
const random = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const sums = (itemsSubtotal, discount, delivery, wrapFee, total) => ({ itemsSubtotal, discount, delivery, wrapFee, total });
/** Four bags with the amounts worked out by hand from the example price list. */
const BAGS = [
  { items: [{ slug: 'sample-rakhi-red', qty: 1 }], t: sums(180, 0, 89, 0, 269) },
  { items: [{ slug: 'sample-keychain', qty: 1, personalisation: { initials: 'AB', colour: 'Sample colour 1' } }], t: sums(250, 0, 89, 0, 339) },
  { items: [{ slug: 'sample-combo', qty: 1 }], t: sums(799, 159, 0, 0, 640) },
  { items: [{ slug: 'sample-rakhi-red', qty: 2 }, { slug: 'sample-keychain', qty: 2, personalisation: { initials: 'CD', colour: 'Sample colour 2' } }, { slug: 'sample-combo', qty: 1 }], giftWrap: true, giftMessage: 'For you', t: sums(1659, 259, 0, 30, 1430) },
];
const CHECK = {
  phone: '. Please check: several orders came from this phone within one hour.',
  many: '. Please check: many orders came in within one hour.',
  'no-email': '. Please check: no email could be sent when this order came in.',
  '': '',
};
const MINE = ['status', 'statusAt', 'claimedAt', 'paidAt', 'paymentRef', 'shippedAt', 'deliveredAt', 'courier', 'consignment', 'total', 'check'];

export function runMonth(seed, { days = 40, perDay = 8, more = {} } = {}) {
  const rnd = random(seed);
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const one = (list) => list[int(0, list.length - 1)];
  const s = shop({}, more);
  const sheet = (n) => s.sheet(n);
  const col = (n, c) => sheet(n).rows[0].indexOf(c);
  const book = new Map(); // ref -> what is true of the order
  const people = new Map(); // phone -> Customers
  const requests = new Map(); // id -> row
  const orphans = new Map(); // ref of deleted orders whose items are still there
  const named = new Map(); // ref -> how often in "New orders"
  const stats = { orders: 0, paid: 0, shipped: 0, late: 0, expired: 0, digests: 0, scans: 0, failedDigests: 0, missedDays: 0, sorts: 0, copies: 0, deleted: 0, refused: 0, handPaid: 0, revived: 0, inTwo: 0, slips: 0, undone: 0, refunds: 0, handRefunds: 0, closedWithoutReminder: 0 };
  const windows = new Map();
  let lastDigest = null, lastScan = { text: '', day: '' }, skipped = 0, serial = 0, utr = 600100000000, mailDown = false;
  let queue = [];
  const later = (t, what, work) => queue.push({ t, what, work });
  const live = () => [...book.values()];

  /* ---------- what customers do ---------- */
  const count = (name, limit) => {
    const w = windows.get(name);
    const open = w && w.end > s.g.now ? w : { n: 0, end: s.g.now + HOUR };
    const past = open.n >= limit;
    if (!past) open.n++;
    windows.set(name, open);
    return past;
  };
  const place = (person = int(0, 89)) => {
    const bag = one(BAGS);
    const phone = String(Number(PHONE) + person);
    const name = `Buyer ${String.fromCharCode(65 + (person % 26))}${one(['a', 'b', 'c'])}`;
    const payload = { items: bag.items, customer: { name, phone, address: `${person} Sample Street,\nOther City`, pincode: '560001', city: 'Other City' }, clientTotals: bag.t };
    if (bag.giftWrap) Object.assign(payload, { giftWrap: true, giftMessage: bag.giftMessage });
    if (rnd() < 0.2) payload.note = '=needed before the festival';
    const m = { v: 1, action: 'order.create', key: `FAKE-month-${String(++serial).padStart(11, '0')}`, buildId: 'b1', hp: '', payload };
    const mails = s.g.mail.length;
    const reply = s.post(m);
    expect(reply.ok, JSON.stringify(reply)).toBe(true);
    expect(reply.data.total).toBe(bag.t.total);
    const check = [count(`p${phone}`, 3), count('all', 30)];
    const o = {
      ref: reply.data.ref, token: reply.data.claimToken, m, phone: `+91${phone}`, name, ...bag.t, createdAt: s.g.now, channel: 'website',
      status: 'Placed', statusAt: s.g.now, claimedAt: '', paidAt: '', paymentRef: '', shippedAt: '', deliveredAt: '', courier: '', consignment: '', quote: '', lines: bag.items.length,
      check: check[0] ? 'phone' : check[1] ? 'many' : mailDown ? 'no-email' : '',
    };
    expect(s.g.mail.length - mails, 'one email for a new order').toBe(o.check === '' ? 1 : 0);
    book.set(o.ref, o);
    stats.orders++;
    if (!people.has(o.phone)) people.set(o.phone, { name, first: s.g.now, count: 0, amount: 0, last: '', channel: 'website' });
    keep(o);
    if (rnd() < 0.15) later(s.g.now + int(1, 90) * MINUTE, 'offline after submit, sent again', () => {
      if (!book.has(o.ref)) return;
      const rows = sheet('Orders').rows.length;
      expect(s.post(m).data).toMatchObject({ ref: o.ref, total: o.total, status: o.status });
      expect(sheet('Orders').rows).toHaveLength(rows);
    });
    const r = rnd();
    if (r < 0.62) later(s.g.now + int(2, 40 * 60) * MINUTE, 'I have paid', () => claim(o));
    else if (r < 0.72) later(s.g.now + int(74, 170) * HOUR, 'late I have paid', () => claim(o));
    o.money = r < 0.72 ? rnd() < 0.88 : rnd() < 0.15; // did the money come?
    return o;
  };
  const claim = (o) => {
    if (!book.has(o.ref)) return;
    if (o.status === 'Placed') Object.assign(o, { status: 'Payment claimed', statusAt: s.g.now, claimedAt: s.g.now });
    else if (['Expired', 'Cancelled'].includes(o.status) && (o.claimedAt === '' || o.claimedAt < o.statusAt)) { o.claimedAt = s.g.now; stats.late++; }
    const reply = s.post({ v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref: o.ref, claimToken: o.token } });
    expect(reply.data, o.ref).toEqual({ status: o.status });
  };

  /* ---------- what the owner does ---------- */
  const rowNo = (ref) => sheet('Orders').rows.findIndex((r) => r[0] === ref) + 1;
  const cellsOf = (ref) => Object.fromEntries(sheet('Orders').rows[0].map((h, i) => [h, sheet('Orders').rows[rowNo(ref) - 1]?.[i] ?? '']));
  /** Everything the script saved for this order, to see later that nobody touched it. */
  function keep(o) {
    const all = cellsOf(o.ref);
    o.saved = Object.fromEntries(Object.entries(all).filter(([c]) => !MINE.includes(c)).map(([c, v]) => [c, plain(v)]));
    expect(o.saved).toMatchObject({ name: o.name, phone: o.phone, itemsSubtotal: o.itemsSubtotal, discount: o.discount, delivery: o.delivery, wrapFee: o.wrapFee, channel: o.channel, createdAt: o.createdAt });
  }
  const setByHand = (o, status) => {
    if (o.status === status) return;
    s.edit('Orders', rowNo(o.ref), 'status', [[status]]);
    o.status = status;
    o.statusAt = s.g.now;
    const own = { Paid: 'paidAt', Shipped: 'shippedAt', Delivered: 'deliveredAt' }[status];
    if (own && o[own] === '') o[own] = s.g.now;
  };
  const countCustomer = (o) => {
    const all = live().filter((x) => x.phone === o.phone && PAID.includes(x.status)).sort((a, b) => a.createdAt - b.createdAt);
    if (!all.length) { const c = people.get(o.phone); if (c) Object.assign(c, { count: 0, amount: 0, last: '' }); return; }
    const c = people.get(o.phone) ?? { first: all[0].createdAt, channel: all[0].channel };
    Object.assign(c, { name: all.at(-1).name, count: all.length, amount: all.reduce((n, x) => n + x.itemsSubtotal - x.discount, 0), last: all.at(-1).createdAt });
    people.set(o.phone, c);
  };
  const isWhole = (o) => o.itemsSubtotal - o.discount + o.delivery + o.wrapFee === o.total;
  const markPaid = (o) => {
    if (!isWhole(o)) { // a total she changed and has not put back yet
      expect(start(s, 'markPaid', o.ref, '1')).toMatch(/^Nothing was changed: the amounts of .* do not add up/);
      later(s.g.now + 25 * HOUR, 'tries again', () => book.has(o.ref) && !PAID.includes(o.status) && markPaid(o));
      return;
    }
    const wrong = rnd() < 0.08 ? live().find((x) => x !== o && ['Placed', 'Payment claimed'].includes(x.status) && x.quote === '' && isWhole(x)) : null;
    const typed = wrong || rnd() < 0.8 ? String(++utr) : one(['cash', `bank UTR NEFT${++utr}`, `bank AXISN${++utr}77`]);
    const saved = typed.match(/(?<!\d)\d{12}(?!\d)/)?.[0] ?? typed;
    const answers = [typed];
    if (rnd() < 0.2) answers.unshift('T2601011234567890123'); // the long ID of an app: asked again
    const used = live().find((x) => /^\d{12}$/.test(x.paymentRef) && x !== o);
    if (used && rnd() < 0.15) {
      expect(start(s, 'markPaid', o.ref, used.paymentRef)).toBe(`Nothing was changed: this payment number is already used for ${used.ref}. One payment is for one order, also after a refund. Only if it was noted there by mistake, ${used.status === 'Paid' ? `select ${used.ref}, then choose Undo Mark paid.` : `set ${used.ref} to Paid, then choose Undo Mark paid${PAID.includes(used.status) ? ', then Mark paid with its own payment' : ''}, and set it back to "${used.status}".`}`);
      stats.refused++;
    }
    if (wrong) { // the row next to it, then the way back that the refusal names
      expect(start(s, 'markPaid', wrong.ref, typed)).toBe(`${wrong.ref} is Paid.${noAddress(wrong)}`);
      expect(start(s, 'markPaid', o.ref, typed)).toBe(`Nothing was changed: this payment number is already used for ${wrong.ref}. One payment is for one order, also after a refund. Only if it was noted there by mistake, select ${wrong.ref}, then choose Undo Mark paid.`);
      const back = wrong.claimedAt === '' ? 'Placed' : 'Payment claimed';
      expect(start(s, 'undoMarkPaid', wrong.ref, 'YES')).toBe(`${wrong.ref} is "${back}" again, without a payment number. The payment was "${typed}".`);
      const name = live().some((x) => x.phone === wrong.phone && PAID.includes(x.status)) ? null : wrong.name;
      Object.assign(wrong, { status: back, statusAt: s.g.now });
      if (!people.has(wrong.phone)) people.set(wrong.phone, { first: wrong.createdAt, channel: wrong.channel, name: wrong.name });
      countCustomer(wrong);
      if (name) people.get(wrong.phone).name = name; // the name it got from the wrong Mark paid stays
      stats.undone++;
    }
    const last = start(s, 'markPaid', o.ref, ...answers);
    Object.assign(o, { status: 'Paid', statusAt: s.g.now, paidAt: s.g.now, paymentRef: saved });
    countCustomer(o);
    const request = [...requests.values()].find((r) => r.orderRef === o.ref);
    if (request) request.status = 'Accepted';
    expect(last).toBe(`${o.ref} is Paid.${noAddress(o)}`);
    expect(s.g.dialogs[0].text).toContain(`Order: ${o.ref}\nCustomer: ${o.name}\nTotal: \u20b9${o.total}\n`);
    stats.paid++;
    if (rnd() < 0.15) expect(start(s, 'markPaid', o.ref)).toBe(`${o.ref} is already Paid, with the payment "${o.paymentRef}". Its row was not changed.${noAddress(o)}`);
    if (rnd() < 0.05) later(s.g.now + int(1, 60) * HOUR, 'refund', () => { // the number stays; Customers follows the next morning
      if (!book.has(o.ref) || !PAID.includes(o.status)) return;
      setByHand(o, 'Cancelled');
      o.money = false;
      stats.refunds++;
    });
    later(s.g.now + int(5, 90) * HOUR, 'make and ship', () => ship(o));
  };
  /** What the windows say about an order without an address. Here only the quotes have none, and copies of them. */
  const noAddress = (o) => (!o.isBare ? '' : '\n\nThere is no address in this row. Ask the customer, and type address and pincode there. Does the customer take it along? Then type that in "address".');
  const ship = (o) => {
    if (!book.has(o.ref) || o.status !== 'Paid') return;
    if (rnd() < 0.5) { setByHand(o, 'In making'); later(s.g.now + int(2, 60) * HOUR, 'ship', () => reallyShip(o)); } else reallyShip(o);
  };
  const reallyShip = (o) => {
    if (!book.has(o.ref) || !['Paid', 'In making'].includes(o.status)) return;
    const number = `EM${String(++serial).padStart(9, '0')}IN`;
    const other = rnd() < 0.2;
    const asks = noAddress(o) ? ['YES'] : []; // it asks before it goes on
    const text = other ? start(s, 'markShipped', o.ref, ...asks, '2', 'Sample Courier', number.toLowerCase()) : start(s, 'markShipped', o.ref, ...asks, one(['', '1']), number);
    Object.assign(o, { status: 'Shipped', statusAt: s.g.now, shippedAt: s.g.now, courier: other ? 'Sample Courier' : 'India Post Speed Post', consignment: number });
    expect(text).toBe(`${o.ref} is Shipped.\n\nCopy this for the customer:\n\nYour Tantu Kala order ${o.ref} is on its way with ${o.courier}.\nTracking number: ${number}${other ? '' : '\nEnter the number here: https://www.indiapost.gov.in/'}`);
    stats.shipped++;
    if (rnd() < 0.8) later(s.g.now + int(48, 150) * HOUR, 'delivered', () => {
      if (!book.has(o.ref) || o.status !== 'Shipped') return;
      setByHand(o, 'Delivered');
      if (rnd() < 0.1) later(s.g.now + int(1, 60) * MINUTE, 'a slip, there and back', () => { // the first times stay
        if (!book.has(o.ref)) return;
        setByHand(o, 'Shipped');
        s.g.now += MINUTE;
        setByHand(o, 'Delivered');
        stats.slips++;
      });
    });
  };
  /** She goes through what the lists of this morning name. */
  const morningWork = () => {
    for (const o of live()) {
      const late = ['Expired', 'Cancelled'].includes(o.status) && o.claimedAt !== '' && o.claimedAt >= o.statusAt;
      if (o.status === 'Payment claimed' || late) {
        if (rnd() < 0.25) continue; // tomorrow
        if (!o.money) { if (o.status === 'Payment claimed' && rnd() < 0.5) setByHand(o, one(['Placed', 'Cancelled'])); continue; }
        if (rnd() < 0.08) {
          setByHand(o, 'Paid'); // a slip: without the menu item
          stats.handPaid++;
          later(s.g.now + int(20, 50) * HOUR, 'puts it right, as the README says', () => { if (book.has(o.ref) && o.paymentRef === '' && PAID.includes(o.status)) {
            if (!isWhole(o)) return;
            if (rnd() < 0.4) { // sent back before the number was noted: the night leads to it
              setByHand(o, 'Cancelled');
              o.money = false;
              stats.handRefunds++;
              later(s.g.now + int(20, 50) * HOUR, 'notes the number, then Cancelled again', () => {
                if (!book.has(o.ref) || o.status !== 'Cancelled' || !isWhole(o)) return;
                const late = String(++utr);
                expect(start(s, 'markPaid', o.ref, late)).toBe(`${o.ref} is Paid.${noAddress(o)}`);
                Object.assign(o, { status: 'Paid', statusAt: s.g.now, paidAt: s.g.now, paymentRef: late });
                countCustomer(o);
                const request = [...requests.values()].find((r) => r.orderRef === o.ref);
                if (request) request.status = 'Accepted';
                s.g.now += MINUTE;
                setByHand(o, 'Cancelled');
              });
              return;
            }
            const number = String(++utr);
            expect(start(s, 'markPaid', o.ref, number)).toBe(`${o.ref} has its payment number now. Its status is still "${o.status}".${['Shipped', 'Delivered'].includes(o.status) ? '' : noAddress(o)}`);
            o.paymentRef = number;
            countCustomer(o);
          } });
        } else markPaid(o);
      } else if (o.status === 'Placed' && o.money && rnd() < 0.05) markPaid(o); // paid, and never pressed the button
      else if (o.status === 'Placed' && rnd() < 0.02) setByHand(o, 'Cancelled');
      else if (o.status === 'Expired' && o.quote === '' && rnd() < 0.015) { setByHand(o, 'Placed'); stats.revived++; }
    }
  };
  const sort = () => {
    const name = one(['Orders', 'Orders', 'OrderItems', 'Customers', 'Requests']);
    const c = int(0, sheet(name).rows[0].length - 1);
    const down = rnd() < 0.5;
    const text = (r) => (isDate(r[c]) ? r[c].toISOString() : String(r[c] ?? ''));
    const [head, ...rest] = sheet(name).rows;
    rest.sort((a, b) => (text(a) === '') - (text(b) === '') || (down ? -1 : 1) * (text(a) < text(b) ? -1 : text(a) > text(b) ? 1 : 0));
    sheet(name).rows = [head, ...rest];
    stats.sorts++;
  };
  /** An order from WhatsApp: a row copied as the README says, and what the README leaves out done right too. */
  const copyRow = () => {
    const from = one(live().filter(isWhole));
    if (!from) return;
    const ref = `WA-${++serial}`;
    const line = [...sheet('Orders').rows[rowNo(from.ref) - 1]];
    while (line.length < 36) line.push('');
    const put = (c, v) => { line[col('Orders', c)] = v; };
    for (const c of ['key', 'paymentRef', 'claimedAt', 'paidAt', 'shippedAt', 'deliveredAt', 'quoteValidUntil', 'courier', 'consignment', 'check', 'status', 'statusAt']) put(c, '');
    put('ref', ref); put('createdAt', s.date(s.g.now)); put('channel', 'whatsapp');
    sheet('Orders').rows.push(line);
    sheet('Orders').maxRows = Math.max(sheet('Orders').maxRows, sheet('Orders').rows.length);
    for (const r of sheet('OrderItems').rows.filter((x) => x[0] === from.ref)) sheet('OrderItems').rows.push([ref, ...r.slice(1)]);
    const o = { ...from, ref, m: null, createdAt: s.g.now, channel: 'whatsapp', status: '', claimedAt: '', paidAt: '', paymentRef: '', shippedAt: '', deliveredAt: '', courier: '', consignment: '', quote: '', check: '', money: rnd() < 0.7 };
    book.set(ref, o);
    setByHand(o, 'Placed');
    keep(o);
    stats.copies++;
    if (o.money) later(s.g.now + int(1, 60) * HOUR, 'WhatsApp order paid', () => book.has(ref) && ['Placed', 'Expired'].includes(o.status) && markPaid(o));
  };
  const deleteOrder = () => {
    const o = one(live());
    const withItems = rnd() < 0.6;
    sheet('Orders').rows.splice(rowNo(o.ref) - 1, 1);
    if (withItems) sheet('OrderItems').rows = sheet('OrderItems').rows.filter((r) => r[0] !== o.ref);
    else {
      orphans.set(o.ref, o);
      later(s.g.now + int(24, 200) * HOUR, 'deletes the items too', () => { sheet('OrderItems').rows = sheet('OrderItems').rows.filter((r) => r[0] !== o.ref); orphans.delete(o.ref); });
    }
    book.delete(o.ref);
    stats.deleted++;
  };
  const wrongTotal = () => {
    const o = one(live());
    const right = o.total;
    const write = (v) => { sheet('Orders').rows[rowNo(o.ref) - 1][col('Orders', 'total')] = v; o.total = v; };
    write(right + 100);
    if (['Placed', 'Payment claimed', 'Expired', 'Cancelled'].includes(o.status)) expect(start(s, 'markPaid', o.ref, '1')).toMatch(/amounts of .* do not add up/);
    later(s.g.now + int(30, 60) * HOUR, 'puts the total back', () => book.has(o.ref) && write(right));
  };
  const askRequest = () => {
    const id = `RQ-${india(s.g.now).slice(2, 10).replaceAll('-', '')}-${'ABCDEFGH'[requests.size % 8]}${'ABCDEFGH'[Math.floor(requests.size / 8) % 8]}AA`;
    const r = { id, type: one(['custom', 'bulk']), createdAt: s.g.now, status: 'New', orderRef: '' };
    requests.set(id, r);
    s.seed('Requests', { ...r, createdAt: s.date(s.g.now), name: 'Private Person', phone: '+919000000001' });
    later(s.g.now + int(5, 90) * HOUR, 'quotes or declines', () => {
      const line = sheet('Requests').rows.find((x) => x[0] === id);
      if (rnd() < 0.3) { r.status = line[col('Requests', 'status')] = 'Declined'; return; }
      const ref = `TK-${india(s.g.now).slice(2, 10).replaceAll('-', '')}-Q${'ABCDEFGH'[requests.size % 8]}${'ABCDEFGH'[Math.floor(requests.size / 8) % 8]}${one([...'ABCDEFGH'])}`;
      if (book.has(ref)) return;
      const quote = dayOf(s.g.now + int(0, 8) * DAY);
      const o = { ref, phone: `+91${Number(PHONE) + 500 + requests.size}`, name: 'Quote Person', ...sums(900, 0, 89, 0, 989), createdAt: s.g.now, channel: 'website', status: 'Placed', statusAt: s.g.now, claimedAt: '', paidAt: '', paymentRef: '', shippedAt: '', deliveredAt: '', courier: '', consignment: '', quote, check: '', lines: 1, money: rnd() < 0.5 };
      s.seed('Orders', { ...o, createdAt: s.date(s.g.now), statusAt: s.date(s.g.now), quoteValidUntil: quote });
      s.seed('OrderItems', { ref, slug: 'quote', qty: 1, pieces: 1, units: 1, unitPrice: 900, lineTotal: 900 });
      o.isBare = true; // no address
      book.set(ref, o);
      keep(o);
      Object.assign(r, { status: 'Quoted', orderRef: ref });
      line[col('Requests', 'status')] = 'Quoted';
      line[col('Requests', 'orderRef')] = ref;
      if (o.money) later(s.g.now + int(1, 200) * HOUR, 'quote paid', () => book.has(ref) && ['Placed', 'Expired'].includes(o.status) && markPaid(o));
    });
  };

  /* ---------- the jobs ---------- */
  const line = (o) => {
    const isOurs = /^TK-\d{6}-[A-HJ-NP-Z2-9]{4}$/.test(o.ref);
    return `${isOurs ? o.ref : `the order in row ${rowNo(o.ref)}`}, \u20b9${o.total}, ${o.status}`;
  };
  const inSheetOrder = (list) => list.sort((a, b) => rowNo(a.ref) - rowNo(b.ref));
  const ONCE = Infinity;
  const textOf = (lists) => lists.filter(([, l]) => l.length).map(([title, l, max = 30]) => [`${title} (${l.length})`, ...l.slice(0, max).map((x) => `- ${x}`), ...(l.length > max ? [`- and ${l.length - max} more, see the Sheet`] : [])].join('\n'))
    .concat('Names, phones and addresses are in the Sheet:\nhttps://sheet.example/fake-test-sheet-id').join('\n\n');
  const runJob = (name) => {
    let error = null;
    try { s.ctx[name](); } catch (err) { error = err.message; }
    s.g.locked = false;
    return error;
  };
  /** What each weekly backup had, by the record: { day, refs }. A deleted order is named until a backup of 14 days after the last one that has it. */
  const saves = [];
  const goneLines = () => {
    if (saves.length === 0) return [];
    const last = saves.at(-1);
    const byDay = {};
    for (const ref of new Set(saves.flatMap((x) => x.refs))) {
      if (book.has(ref) || !/^TK-(\d{6}-[A-HJ-NP-Z2-9]{4}|\d{4}-[0-9A-F]{4})$/.test(ref)) continue;
      const { day } = saves.filter((x) => x.refs.includes(ref)).at(-1);
      if (Date.parse(last.day) - Date.parse(day) < 14 * DAY) (byDay[day] ??= []).push(ref);
    }
    const lines = Object.keys(byDay).sort().map((day) => `In the backup of ${day} and gone now: ${byDay[day].sort().slice(0, 10).join(', ')}${byDay[day].length > 10 ? ` and ${byDay[day].length - 10} more` : ''}`);
    return (book.size < last.refs.length ? [`${book.size} now, ${last.refs.length} before`] : []).concat(lines);
  };
  const daily = () => {
    const t = s.g.now;
    for (const o of live()) {
      if (o.status !== 'Placed') continue;
      if (o.quote !== '' ? dayOf(t) > o.quote : t - o.statusAt > 72 * HOUR) {
        Object.assign(o, { status: 'Expired', statusAt: t });
        stats.expired++;
        if (o.quote === '' && !(o.reminded >= t - 96 * HOUR)) stats.closedWithoutReminder++;
        const r = [...requests.values()].find((x) => x.orderRef === o.ref);
        if (r && r.status === 'Quoted') r.status = 'Expired';
      }
    }
    for (const r of requests.values()) if (r.status === 'Quoted' && book.get(r.orderRef)?.status === 'Cancelled') r.status = 'Declined';
    // The owner's words: a cancelled order is never counted.
    for (const o of live()) if (o.status === 'Cancelled' && people.has(o.phone)) countCustomer(o);
    const from = lastDigest ?? t - 7 * DAY;
    const all = inSheetOrder(live());
    const since = (o) => `${line(o)}, since ${clock(o.claimedAt)}`;
    const fresh = all.filter((o) => !named.has(o.ref));
    const unpaid = all.filter((o) => o.status === 'Placed' && o.quote === '' && o.statusAt + DAY <= t && o.statusAt + DAY > from);
    const quotes = all.filter((o) => o.status === 'Placed' && o.quote !== '' && [dayOf(t), dayOf(t + DAY)].includes(o.quote));
    const lateOnes = all.filter((o) => ['Expired', 'Cancelled'].includes(o.status) && o.claimedAt !== '' && o.claimedAt >= o.statusAt && (o.claimedAt > t - 7 * DAY || o.claimedAt > from));
    const closed = all.filter((o) => o.status === 'Expired' && o.statusAt > from && (o.claimedAt === '' || o.claimedAt < o.statusAt));
    const claimed = all.filter((o) => o.status === 'Payment claimed');
    // The newest claim first (FIX, 1.3); one that she set by hand has no time and stands on top.
    for (const l of [lateOnes, claimed]) l.sort((a, b) => (b.claimedAt === '' ? Infinity : +b.claimedAt) - (a.claimedAt === '' ? Infinity : +a.claimedAt) || 0);
    const lists = [
      ['Says they paid, but the order was closed. Look in your UPI app: found, then Mark paid, also when you will send it back (see Refund in the README); not found, then a WhatsApp message', lateOnes.map((o) => since(o) + (o.paymentRef === '' ? '' : '. A payment is noted in its row already: if you sent it back, do not send it again'))],
      ['Payment claimed, not checked yet. Look in your UPI app, then Mark paid', claimed.map(since)],
      ['New orders since the last list', [...fresh.filter((o) => o.check), ...fresh.filter((o) => !o.check)].map((o) => line(o) + CHECK[o.check]), ONCE],
      ['Not paid yet. Send the customer a WhatsApp reminder', unpaid.map((o) => `${line(o)}, ordered ${clock(o.createdAt)}${o.statusAt - o.createdAt > HOUR ? `, open again since ${clock(o.statusAt)}` : ''}`), ONCE],
      ['Closed since the last list, because nobody paid', closed.map((o) => `${line(o)}, ordered ${clock(o.createdAt)}`), ONCE],
      ['Quotes that end soon and are not paid. Send the customer a reminder', quotes.map((o) => line(o) + (o.quote === dayOf(t) ? ', today is its last day' : `, its last day is ${o.quote}`)), ONCE],
      ['Requests without an answer', sheet('Requests').rows.slice(1).map((r) => requests.get(r[0])).filter((r) => r?.status === 'New').sort((a, b) => b.createdAt - a.createdAt).map((r) => `${r.id}, ${r.type}, ${clock(r.createdAt)}`)],
      ['Orders are gone, or there are fewer orders than a backup of the last days has. Did you delete them yourself? If not, see Backup in the README before you change anything', goneLines()],
      ['Messages that were refused and got no row in Log. Many of them can mean an attack', skipped ? [`at least ${skipped} other`] : []],
    ];
    const mails = s.g.mail.length;
    const error = runJob('dailyJob');
    const isSomething = lists.some(([, l]) => l.length);
    if (mailDown && isSomething) {
      expect(error).toMatch(/DIGEST_FAILED/);
      expect(s.g.mail).toHaveLength(mails);
      stats.failedDigests++;
    } else {
      expect(error).toBe(null);
      expect(s.g.mail.slice(mails)).toEqual(isSomething ? [[OWNER, `Tantu Kala, daily list of ${dayOf(t)}`, textOf(lists)]] : []);
      if (isSomething) {
        stats.digests++;
        lastDigest = t;
        skipped = 0;
        for (const o of fresh) named.set(o.ref, 1);
        for (const o of unpaid) o.reminded = t;
        const twice = fresh.filter((o) => [unpaid, quotes, lateOnes, claimed].some((l) => l.includes(o)));
        stats.inTwo += twice.length;
      }
    }
    expect(s.rows('Log').at(-1)).toMatchObject({ action: 'dailyJob', code: error ? 'SERVER' : 'OK' });
    compare('after the daily job');
  };
  const nightly = () => {
    const all = inSheetOrder(live());
    const name = (o) => line(o).split(',')[0];
    const lists = [
      ['A total that is not itemsSubtotal less discount, plus delivery and wrapFee. Put the amounts back from File, Version history', all.filter((o) => o.itemsSubtotal - o.discount + o.delivery + o.wrapFee !== o.total).map(name)],
      ['Rows in OrderItems without an order: it broke off while it was saved, or its row was deleted. Delete these rows in OrderItems',
        [...new Set(sheet('OrderItems').rows.slice(1).map((r) => r[0]))].filter((ref) => orphans.has(ref)).map((ref) => (ref.startsWith('TK-') ? ref : `OrderItems, row ${sheet('OrderItems').rows.findIndex((r) => r[0] === ref) + 1}`))],
      ['Paid without a payment number. Choose Mark paid', all.filter((o) => PAID.includes(o.status) && o.paymentRef === '').map(name)],
      ['Cancelled after it was paid, without a payment number. If the money came, choose Mark paid, then set it back to Cancelled: so the payment stays used. It never came: set the status to Paid, choose Undo Mark paid, then set it back to Cancelled',
        all.filter((o) => o.status === 'Cancelled' && o.paidAt !== '' && o.paymentRef === '').map(name)],
    ];
    const text = lists.some(([, l]) => l.length) ? textOf(lists) : '';
    const today = dayOf(s.g.now);
    const isDue = text !== '' && (text !== lastScan.text || Date.parse(today) - Date.parse(lastScan.day) >= 7 * DAY);
    const mails = s.g.mail.length;
    const files = s.g.drive.length;
    const error = runJob('nightlyJob');
    if (s.g.drive.length > files) saves.push({ day: today, refs: [...book.keys()] });
    if (mailDown && isDue) {
      expect(error).toMatch(/SCAN_FAILED/);
    } else {
      expect(error).toBe(null);
      expect(s.g.mail.slice(mails)).toEqual(isDue ? [[OWNER, 'Tantu Kala, rows to put right in the Sheet', text]] : []);
      if (isDue) { lastScan = { text, day: today }; stats.scans++; } else if (text === '') lastScan = { text: '', day: '' };
    }
    compare('after the nightly job');
  };

  /* ---------- is the Sheet as the record says? ---------- */
  const compare = (when) => {
    const about = `${when}, ${clock(s.g.now)}, seed ${seed}`;
    const rows = s.rows('Orders').filter((r) => r.ref !== '');
    expect(rows.map((r) => r.ref).sort(), about).toEqual([...book.keys()].sort());
    for (const r of rows) {
      const o = book.get(r.ref);
      const is = Object.fromEntries(MINE.map((c) => [c, plain(r[c])]));
      expect(is, `${r.ref} ${about}`).toEqual(Object.fromEntries(MINE.map((c) => [c, o[c]])));
      expect(Object.fromEntries(Object.keys(o.saved).map((c) => [c, plain(r[c])])), `${r.ref} ${about}`).toEqual(o.saved);
      for (const c of ['statusAt', 'claimedAt', 'paidAt', 'shippedAt', 'deliveredAt']) expect(r[c] === '' || isDate(r[c]), `${c} is a time`).toBe(true);
    }
    const customers = s.rows('Customers').filter((c) => c.phone !== '');
    expect(customers.map((c) => [c.phone, c.name, plain(c.firstOrderAt), c.paidOrders, c.netRevenue, plain(c.lastOrderAt), c.channelFirst]).sort(), about)
      .toEqual([...people].map(([phone, p]) => [phone, p.name, p.first, p.count, p.amount, p.last, p.channel]).sort());
    expect(s.rows('Requests').filter((r) => r.id).map((r) => [r.id, r.status, r.orderRef]).sort(), about).toEqual([...requests.values()].map((r) => [r.id, r.status, r.orderRef]).sort());
  };

  /* ---------- the calendar ---------- */
  const noRun = new Set([6, 17, 18, 29]);
  const mailFails = new Set([3, 12, 13, 25, 33]);
  for (let d = 0; d < days; d++) {
    const at = (h, m = 0) => START + d * DAY + h * HOUR + m * MINUTE;
    later(at(0), 'midnight', () => { s.g.quota = 100; mailDown = mailFails.has(d); s.g.fail.mail = mailDown ? () => { throw new Error('Google is away'); } : undefined; });
    // Site orders carry seconds and milliseconds; what the owner types is a whole minute.
    const n = int(perDay - 3, perDay + 3);
    for (let i = 0; i < n; i++) later(at(0, int(1, 1438)) + 7137, 'order', () => place());
    // Right before, in and after the minute of the list.
    if (!noRun.has(d)) { const m = int(0, 30); later(at(9, m), 'daily job', daily); if (rnd() < 0.5) later(at(9, m) - 1000, 'order just before', () => place()); if (rnd() < 0.5) later(at(9, m) + 1000, 'order just after', () => place()); } else stats.missedDays++;
    later(at(10, int(0, 50)), 'morning work', morningWork);
    if (rnd() < 0.5) later(at(20, int(0, 50)), 'evening work', morningWork);
    for (let i = int(1, 3); i > 0; i--) later(at(int(8, 22), int(0, 59)), 'sort', sort);
    if (rnd() < 0.35) later(at(int(11, 19), int(0, 59)), 'WhatsApp order', copyRow);
    if (rnd() < 0.2) later(at(int(11, 19), int(0, 59)), 'deletes a row', deleteOrder);
    if (rnd() < 0.12) later(at(int(11, 19), int(0, 59)), 'types in a total', wrongTotal);
    if (rnd() < 0.4) later(at(int(8, 22), int(0, 59)), 'request', askRequest);
    if (d === 9) for (let i = 0; i < 5; i++) later(at(15, i * 5), 'five from one phone', () => place(89));
    if (d === 20) later(at(19), 'an evening of rubbish', () => { for (let i = 0; i < 230; i++) s.post('not json'); skipped = 30; });
    later(at(23, int(15, 45)), 'nightly job', nightly);
    later(at(23, 59), 'end of the day', () => compare('at the end of the day'));
  }
  const end = START + days * DAY;
  while (queue.length) {
    const next = queue.reduce((a, b) => (b.t < a.t ? b : a));
    queue.splice(queue.indexOf(next), 1);
    if (next.t >= end) continue;
    s.g.now = next.t;
    try { next.work(); } catch (err) { err.message = `[${next.what}, ${clock(next.t)}, seed ${seed}] ${err.message}`; throw err; }
  }
  expect(s.rows('Log').filter((l) => l.error && !/^(NOT_JSON|NO_EMAIL|DIGEST_FAILED|SCAN_FAILED)$/.test(l.error))).toEqual([]);
  // Named once, all of them, but for those of the last hours and those deleted before the list went out.
  for (const o of live()) if (o.createdAt < lastDigest) expect(named.get(o.ref), o.ref).toBe(1);
  return { stats, s };
}
