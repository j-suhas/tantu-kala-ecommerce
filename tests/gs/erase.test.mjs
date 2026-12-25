// "Erase a customer" (ROB-1, R-57): found everywhere, shown without names, confirmed twice, emptied, and a run that
// broke off is finished by the next one.
import { describe, expect, test } from 'vitest';
import { load, OTHER_PHONE, PHONE } from '../contracts/load.mjs';
import { example, HOUR, MINUTE } from './harness.mjs';
import { asKeeper, choose, probeAll as probe, withDrive } from './drive-kit.mjs';
import { all, at, customer, DAY, flip, ME, NEXT, OTHER, put, row, shop, start, UTR } from './owner-kit.mjs';

const MINE = `+91${PHONE}`;
const PHOTO = load('request.uploadPhoto').cases[0].request.payload.base64;
const ASK = example('request.create', 'custom piece with two photos').request;
const OLD = 'TK-0101-AAAA';
const V1 = { 'Order Ref': OLD, Items: '1x Sample @500', 'To Pay (client)': 500, Name: 'Zebra Person', Phone: PHONE, Address: '9 Zebra Lane', Pincode: '411999', Note: 'zebra note', Status: 'DELIVERED' };
const zebra = {
  phone: MINE, name: 'Zebra Person', address: '9 Zebra Lane', pincode: '411999', city: 'Zebraville', state: 'Zebra State', note: 'zebra note', giftMessage: '=zebra',
  key: 'key-zebra-1', payloadHash: 'hash-zebra', consignment: 'EMZEBRA1IN', courier: 'India Post Speed Post', ownerNotes: 'zebra likes red',
};
const mineIn = (s) => [...JSON.stringify(s.g.sheets.map((t) => t.rows)).matchAll(new RegExp(`zebra|${PHONE}|411999`, 'gi'))].map((m) => m[0]);
const away = () => { throw new Error('zebra: Google is away'); };
const erase = (s, ...more) => choose(s, 'eraseCustomer', PHONE, PHONE, ...more);
const files = (s) => s.g.drive.filter((f) => f.bytes);

/** This customer in every tab, in several ways of writing the phone, and another customer beside them. */
function book(props) {
  const s = asKeeper(withDrive(shop(props)));
  put(s, ME, { ...zebra, status: 'Delivered', statusAt: at(-DAY), paidAt: at(-9 * DAY), createdAt: at(-10 * DAY), deliveredAt: at(-DAY), paymentRef: UTR });
  put(s, 'TK-260101-CCCC', { ...zebra, key: 'key-zebra-2', phone: `0${PHONE.slice(0, 5)} ${PHONE.slice(5)}`, status: 'Expired', createdAt: at(-20 * DAY) });
  put(s, 'TK-260101-DDDD', { ...zebra, key: '', phone: Number(PHONE), status: 'Cancelled', createdAt: at(-30 * DAY) });
  put(s, NEXT, { phone: OTHER, name: 'Other Customer', createdAt: at(-2 * HOUR), status: 'Paid', paidAt: at(-HOUR), paymentRef: '600112345679', ownerNotes: 'keep' });
  for (const r of s.sheet('OrderItems').rows.slice(1)) r[10] = r[0] === NEXT ? 'Name: Other' : 'Name: Zebra';
  s.seed('Customers', { phone: MINE, name: 'Zebra Person', firstOrderAt: at(-30 * DAY), paidOrders: 1, netRevenue: 400, lastOrderAt: at(-10 * DAY), channelFirst: 'website' });
  s.seed('Customers', { phone: OTHER, name: 'Other Customer', firstOrderAt: at(-2 * HOUR), paidOrders: 1, netRevenue: 400, lastOrderAt: at(-2 * HOUR), channelFirst: 'website' });
  const asked = (phone, n) => {
    const m = structuredClone(ASK);
    m.key = `FAKE-eras-key-0000000${n}`;
    Object.assign(m.payload.contact, { phone, name: n === 1 ? 'Zebra Person' : 'Other Customer' });
    m.payload.description = n === 1 ? 'a zebra please' : 'a red bag';
    const { requestId, uploadTokens } = s.post(m).data;
    const photos = uploadTokens.map((uploadToken, index) => {
      const b = Buffer.from(PHOTO, 'base64');
      b[b.length - 1] = n * 10 + index;
      return { v: 1, action: 'request.uploadPhoto', buildId: 'b1', hp: '', payload: { requestId, uploadToken, index, mime: 'image/jpeg', base64: b.toString('base64') } };
    });
    for (const p of photos) expect(s.post(p).ok).toBe(true);
    return { id: requestId, message: m, photos };
  };
  const [request, other] = [asked(PHONE, 1), asked(OTHER_PHONE, 2)];
  s.sheet('Requests').rows[1][14] = '2 \u00d7 sample-rakhi-red (name: Zebra)\n1 \u00d7 sample-rakhi-blue';
  s.seed('Reviews', { id: 'RV-260101-AAAA', key: 'kz', payloadHash: 'hash-zebra-r', ref: ME, createdAt: at(-HOUR), productSlug: 'sample-rakhi-red', rating: 5, text: 'zebra loved it', displayName: 'Zebra P', consent: true, photoCount: 0, approved: true });
  s.seed('Reviews', { id: 'RV-260101-BBBB', ref: NEXT, createdAt: at(-HOUR), productSlug: 'sample-rakhi-red', rating: 4, text: 'good', displayName: 'O', consent: true, photoCount: 0, approved: true });
  s.seed('Orders v1', V1);
  s.seed('Orders v1', { ...V1, 'Order Ref': 'TK-0101-BBBB', Name: 'Other Customer', Phone: OTHER_PHONE, Address: '1 Sample Street', Pincode: '411038', Note: '' });
  s.seed('Orders archive 2025-12-01 1200', { ref: 'TK-251101-AAAA', ...zebra, status: 'Delivered', total: 519 });
  s.seed('OrderItems archive 2025-12-01 1200 (2)', { ref: 'TK-251101-AAAA', slug: 'x', lineTotal: 500, personalisation: 'zebra' });
  s.seed('Requests archive 2025-12-01 1200', { id: 'RQ-251101-AAAA', phone: PHONE, name: 'Zebra Person', email: 'zebra', photoCount: 1, status: 'New' });
  s.seed('Uploads archive 2025-12-01 1200', { id: 'RQ-251101-AAAA', index: 0, photoHash: 'h', fileId: 'gone' });
  s.seed('Log', { time: at(-HOUR), action: 'x', code: 'OK', error: `zebra ${PHONE}` });
  s.g.ops.length = 0;
  return Object.assign(s, { request, other });
}
/** Rows that belong to nobody but the other customer. */
const others = (s) => JSON.stringify(s.g.sheets.filter((t) => t.name !== 'Log').map((t) => t.rows.filter((r) => /Other|OTHER|TK-260101-BBBB|TK-0101-BBBB/.test(JSON.stringify(r)) || r.includes(s.other.id))));
const amounts = (s) => JSON.stringify(['Orders', 'OrderItems', 'Customers'].map((t) => s.rows(t).map((r) => [r.ref, r.createdAt, r.itemsSubtotal, r.discount, r.delivery, r.wrapFee, r.total, r.paymentRef, r.paidAt, r.slug, r.qty, r.lineTotal, r.paidOrders, r.netRevenue])));

describe('R-57: nothing of them is left', () => {
  test('a search for name, phone and address finds nothing in any tab, the photos are gone, and the sums are as before', () => {
    const s = book();
    const [sums, them] = [amounts(s), others(s)];
    expect(mineIn(s).length).toBeGreaterThan(40);
    expect(files(s)).toHaveLength(4);
    expect(erase(s)).toMatch(/^Erased: 5 orders, 2 requests, 2 photos, 1 review and 1 row in Customers\./);
    expect(mineIn(s)).toEqual([]);
    expect([amounts(s), others(s)]).toEqual([sums, them]);
    expect(files(s).map((f) => f.name.slice(0, 14))).toEqual([s.other.id, s.other.id]);
    expect(s.g.drive.some((f) => f.name === s.request.id)).toBe(false);
    expect(row(s, ME)).toMatchObject({ ref: ME, status: 'Delivered', total: 519, paymentRef: UTR, courier: 'India Post Speed Post', key: '', payloadHash: '', ownerNotes: '', consignment: '' });
    const asked = s.rows('Requests')[0];
    expect(asked).toMatchObject({ id: s.request.id, photoCount: 0, photosFolderUrl: '', status: 'Declined', cart: '2 \u00d7 sample-rakhi-red\n1 \u00d7 sample-rakhi-blue' });
    expect(s.rows('Reviews')[0]).toMatchObject({ ref: ME, rating: 5, text: '', displayName: '', approved: false });
  });
  test('the windows count, and show no name and no reference of anybody else', () => {
    const s = book();
    erase(s);
    const [first, second, last] = s.g.dialogs.map((d) => d.text);
    expect(s.g.dialogs).toHaveLength(3);
    expect(first).toContain('phone');
    expect(second).toMatch(/5 orders, 2 requests, 3 photos, 1 review and 1 row in Customers/);
    expect(second).toContain(ME);
    for (const text of [first, second, last]) expect(text).not.toMatch(/zebra|Other Customer|TK-260101-BBBB/i);
  });
  test('the last window: the search for Gmail, the backups, the version history, and Publish for a review', () => {
    const s = book();
    const text = erase(s);
    const search = text.split('\n').find((l) => l.startsWith('in:anywhere'));
    for (const word of [ME, 'TK-260101-CCCC', OLD, s.request.id, PHONE, `91${PHONE}`]) expect(search).toContain(`"${word}"`);
    expect(search).toContain('-subject:"daily list" -subject:"rows to put right"');
    expect(text).toMatch(/8 weeks/);
    expect(text).toMatch(/Version history/);
    expect(text).toMatch(/Publish/);
  });
  test('Log keeps the time and the references, no phone and no name', () => {
    const s = book();
    erase(s);
    const lines = s.rows('Log').filter((r) => r.action === 'erase');
    expect(lines.map((r) => r.code)).toEqual(['STARTED', 'OK']);
    for (const r of lines) expect(r.error).toContain(ME);
    expect(JSON.stringify(s.rows('Log')) + s.g.console).not.toMatch(new RegExp(`zebra|${PHONE}`, 'i'));
  });
  test('the phone in cells of others or in tabs of her own stays, and she is told where', () => {
    const s = book();
    s.setCell('Orders', 3, 'ownerNotes', `ask ${PHONE.slice(0, 5)}-${PHONE.slice(5)} too`);
    s.seed('Festival list', { Who: 'Zebra', Tel: MINE });
    s.seed('Festival list', { Who: 'longer number', Tel: `1${PHONE}7` });
    const text = erase(s);
    expect(text).toContain(`- Orders, ${NEXT}`);
    expect(text).toContain('- Festival list, row 2');
    expect(text).not.toContain('row 3');
    expect(s.rows('Festival list')[0].Who).toBe('Zebra');
    expect(row(s, NEXT).ownerNotes).toContain('ask');
  });
  test('a receipt or label is named, and its link stays until she deleted the file', () => {
    const s = book();
    s.setCell('Orders', 0, 'receiptUrl', 'https://drive.google.com/file/d/x');
    expect(erase(s)).toMatch(new RegExp(`receipt or a label.*${ME}`));
    expect(row(s, ME).receiptUrl).not.toBe('');
  });
  test('65 orders: ten for each hold of the lock, and more than one search when one would be too long', () => {
    const s = asKeeper(withDrive(shop()));
    for (let i = 0; i < 65; i++) put(s, `TK-260101-A${String.fromCharCode(65 + (i % 8))}${String.fromCharCode(65 + Math.floor(i / 8))}A`, { ...zebra, status: 'Delivered' });
    const text = erase(s);
    expect(mineIn(s)).toEqual([]);
    expect(text.match(/in:anywhere/g).length).toBeGreaterThan(1);
    const holds = s.g.ops.join('|').split('|lock|').map((part) => part.split('|unlock')[0].split('|').filter((o) => o === 'write Orders').length);
    expect(Math.max(...holds)).toBe(10);
  });
});

describe('she stays in charge', () => {
  test('closed at any window, another phone the second time, or no phone: nothing is changed', () => {
    for (const answers of [[null], [PHONE, null], [PHONE, OTHER_PHONE], [PHONE, ''], ['zebra', '12345', null]]) {
      const s = book();
      const before = all(s);
      const text = choose(s, 'eraseCustomer', ...answers);
      if (answers.at(-1) !== null) expect(text).toMatch(/^Nothing was changed/);
      expect(all(s), JSON.stringify(answers)).toBe(before);
      expect(files(s)).toHaveLength(4);
    }
  });
  test('the phone may be typed in any way', () => {
    const s = book();
    choose(s, 'eraseCustomer', ` +91 ${PHONE.slice(0, 5)} ${PHONE.slice(5)}`, `0${PHONE}`);
    expect(mineIn(s)).toEqual([]);
  });
  test('nobody with this phone: nothing is changed, and she reads what that means after a run that broke off', () => {
    const s = book();
    erase(s);
    const before = all(s);
    expect(erase(s)).toMatch(/^Nothing was changed: no order, request or customer has this phone.*break off.*in:anywhere/s);
    expect(all(s)).toBe(before);
  });
  for (const status of ['Payment claimed', 'Paid', 'In making', 'Shipped']) {
    test(`${status}: a second question. No, or closed: nothing at all is changed. Yes: all goes`, () => {
      const ready = () => { const s = book(); s.setCell('Orders', 0, 'status', status); return s; };
      for (const answer of ['NO', null]) {
        const s = ready();
        const before = all(s);
        const text = erase(s, answer);
        expect(s.g.dialogs[2]).toMatchObject({ kind: 'alert', buttons: 'set YES_NO' });
        expect(s.g.dialogs[2].text).toContain(`${ME} (${status})`);
        if (answer) expect(text).toMatch(new RegExp(`^Nothing was changed.*${ME}.*delivered`, 's'));
        expect(all(s)).toBe(before);
        expect(files(s)).toHaveLength(4);
      }
      const yes = ready();
      erase(yes, 'YES');
      expect(mineIn(yes)).toEqual([]);
      expect(row(yes, ME)).toMatchObject({ status, total: 519, paymentRef: UTR });
    });
  }
  test('No, then Mark paid and the morning job: the totals of the customer count the delivered order too', () => {
    const s = asKeeper(withDrive(shop()));
    put(s, ME, { ...zebra, status: 'Placed', createdAt: at(-9 * DAY), statusAt: at(-HOUR) });
    start(s, 'markPaid', ME, UTR);
    s.setCell('Orders', 0, 'status', 'Delivered');
    put(s, 'TK-260101-CCCC', { ...zebra, status: 'Payment claimed', claimedAt: at(-HOUR) });
    erase(s, 'NO');
    start(s, 'markPaid', 'TK-260101-CCCC', '600112345000');
    s.ctx.dailyJob();
    expect(customer(s)).toMatchObject({ phone: MINE, paidOrders: 2, netRevenue: 800 });
  });
  test('closed, but the customer says they paid: asked too', () => {
    const s = book();
    s.setCell('Orders', 1, 'claimedAt', at(-MINUTE));
    erase(s, 'NO');
    expect(s.g.dialogs[2].text).toContain('TK-260101-CCCC (Expired)');
  });
  test('a status that is not on the list: Sheets would refuse the whole row, so she puts it right first', () => {
    for (const [tab, n, name] of [['Orders', 2, 'Orders, TK-260101-DDDD'], ['Requests', 0, 'Requests, RQ-'], ['Orders archive 2025-12-01 1200', 0, 'Orders archive 2025-12-01 1200, TK-251101-AAAA']]) {
      const s = book();
      s.setCell(tab, n, 'status', 'delivered ');
      const before = all(s);
      const text = erase(s);
      expect(text).toMatch(/^Nothing was changed.*not on the list/s);
      expect(text).toContain(name);
      expect(all(s)).toBe(before);
      s.setCell(tab, n, 'status', tab === 'Requests' ? 'New' : 'Delivered');
      expect(erase(s)).toMatch(/^Erased/);
    }
  });
  test('the status of somebody else that is not on the list does not matter, nor the words of the old shop', () => {
    const s = book();
    s.setCell('Orders', 3, 'status', 'zzz');
    s.setCell('Orders v1', 0, 'Status', 'VERIFIED');
    erase(s, 'YES');
    expect(mineIn(s)).toEqual([]);
  });
  test('the window asks where the message came from, and says how many names the rows have', () => {
    const s = book();
    erase(s);
    expect(s.g.dialogs[1].text).toContain('Only if the message came from this phone.');
    expect(s.g.dialogs[1].text).toContain('one name');
    const two = book();
    two.setCell('Orders', 0, 'name', 'Mother Of');
    two.setCell('Orders', 1, 'name', ' zebra  person');
    erase(two);
    expect(two.g.dialogs[1].text).toContain('2 different names');
    expect(two.g.dialogs[1].text).not.toMatch(/mother/i);
  });
  test('from an account without the daily jobs: nothing is changed', () => {
    const s = book();
    s.g.triggers.length = 0;
    const before = all(s);
    expect(erase(s)).toMatch(/^Nothing was changed.*account.*Set up the daily jobs/s);
    expect(all(s)).toBe(before);
  });
  test('something came in while the windows were open: start again', () => {
    const s = book();
    const text = choose(s, 'eraseCustomer', PHONE, () => (put(s, 'TK-260101-EEEE', { ...zebra, status: 'Paid' }), PHONE));
    expect(text).toMatch(/^Nothing was changed.*Start again/);
    expect(row(s, ME).name).toBe('Zebra Person');
  });
});

describe('rows of others', () => {
  test('one reference in rows of two phones: pieces and photos of that reference stay, and she is told', () => {
    const s = book();
    put(s, ME, { phone: OTHER, name: 'Other Customer', status: 'Paid', paymentRef: '600112345670' });
    const text = erase(s);
    expect(text).toMatch(new RegExp(`${ME} is in rows of two phones`));
    expect(s.rows('OrderItems').filter((r) => r.ref === ME)[0].personalisation).toBe('Name: Zebra');
    expect(s.rows('Orders').filter((r) => r.ref === ME).map((r) => r.name)).toEqual(['', 'Other Customer']);
    expect(s.rows('Reviews')[0].text).toBe('zebra loved it');
  });
  test('a row of this phone without a reference takes no other rows without one along', () => {
    const s = book();
    s.setCell('Orders', 1, 'ref', '');
    s.seed('OrderItems', { ref: '', personalisation: 'Name: Somebody' });
    s.seed('Uploads', { id: '', fileId: 'somebody' });
    erase(s);
    expect(s.rows('Orders')[1].name).toBe('');
    expect(s.rows('OrderItems').at(-1).personalisation).toBe('Name: Somebody');
    expect(s.rows('Uploads').at(-1).fileId).toBe('somebody');
  });
  test('a wrong link or file number in a row deletes nothing of others', () => {
    const s = book();
    const folder = s.g.drive.find((f) => f.name === s.other.id);
    const all4 = s.g.drive.find((f) => f.name === 'Tantu Kala photos (test)');
    s.setCell('Requests', 0, 'photosFolderUrl', `https://drive.google.com/drive/folders/${all4.id}`);
    s.setCell('Uploads', 0, 'fileId', files(s).find((f) => f.parents[0] === folder.id).id);
    s.setCell('Uploads', 1, 'fileId', all4.id);
    const text = erase(s);
    expect(files(s).map((f) => f.name.slice(0, 14))).toEqual([s.other.id, s.other.id]);
    expect(text).toMatch(/^Erased: 5 orders, 2 requests, 1 review/); // no photo by its number: they went with the folder
    expect(text).toMatch(new RegExp(`Photos not found.*${s.request.id}`));
  });
  test('photos in the Drive of another account: not one is called erased, each request is named, and file and folder can still be found', () => {
    const s = book();
    s.g.drive.length = 0; // with drive.file another account sees nothing of them
    const trace = s.rows('Uploads').slice(0, 2);
    const link = s.rows('Requests')[0].photosFolderUrl;
    const text = erase(s);
    expect(text.split('\n')[0]).not.toMatch(/photo/);
    expect(text).toMatch(new RegExp(`Photos not found.*${s.request.id}.*RQ-251101-AAAA`));
    expect(text).toMatch(/deleted before, or are in the Drive of the account that set up the shop/);
    expect(s.rows('Uploads').slice(0, 2)).toEqual(trace);
    expect(s.rows('Requests')[0]).toMatchObject({ photosFolderUrl: link, phone: '', description: '', photoCount: 0 });
  });
  test('it breaks off after the request is empty: the next run cannot find that request, so this window names the lost photos', () => {
    const s = book();
    s.g.drive.length = 0;
    const { eraseTab_ } = s.ctx;
    s.ctx.eraseTab_ = (sheet, job) => { if (sheet.getName() === 'Orders') throw new Error('away'); return eraseTab_(sheet, job); };
    const text = erase(s);
    expect(text).toMatch(/^It is not finished/);
    expect(text).toMatch(new RegExp(`Photos not found.*${s.request.id}`));
    s.ctx.eraseTab_ = eraseTab_;
    expect(erase(s)).not.toContain('Photos not found');
  });
  test('one photo of a request is missing: the other is counted, and only the row of the missing one stays', () => {
    const s = book();
    const gone = s.rows('Uploads')[0].fileId;
    s.g.drive.splice(s.g.drive.findIndex((f) => f.id === gone), 1);
    const text = erase(s);
    expect(text).toMatch(/^Erased: 5 orders, 2 requests, 1 photo, 1 review/);
    expect(s.rows('Uploads')[0].fileId).toBe(gone);
    expect(s.rows('Uploads')[1]).toMatchObject({ id: '', fileId: '' });
  });
  test('any other "not found" is a fault, and not a photo that is gone', () => {
    const s = book();
    s.g.fail['drive get'] = () => { throw new Error('The requested URL was not found on this server.'); };
    expect(erase(s)).toMatch(/^It is not finished/);
    expect(s.rows('Uploads')[0].fileId).not.toBe('');
  });
  test('photos in a folder she renamed are found by their file', () => {
    const s = book();
    s.g.drive.find((f) => f.name === s.request.id).name = 'my folder';
    erase(s);
    expect(files(s)).toHaveLength(2);
  });
  test('text that looks like a formula or a date stays text in the cells beside the emptied ones', () => {
    const s = book();
    s.setCell('Orders', 0, 'offerLabel', '=1+1');
    s.setCell('Orders', 0, 'quoteValidUntil', '2026-01-01');
    erase(s);
    expect(row(s, ME)).toMatchObject({ offerLabel: '=1+1', quoteValidUntil: '2026-01-01' });
  });
});

describe('a fault, a sort or a customer in between', () => {
  const tidy = (s) => JSON.stringify(s.g.sheets.filter((t) => t.name !== 'Log').map((t) => [t.name, t.rows.map((r) => Array.from(r, (v) => v ?? '').join('|').replace(/\|+$/, '').replaceAll(s.request.id, '(mine)').replaceAll(s.other.id, '(other)')).sort()]));
  const noTrace = (s) => {
    for (const r of s.sheet('Uploads').rows.slice(1)) if (r[0] === s.request.id) r[0] = r[3] = r[4] = '';
    s.setCell('Requests', 0, 'photosFolderUrl', '');
    return tidy(s);
  };
  const cleanNoTrace = () => { const s = book(); erase(s); return noTrace(s); };
  const clean = () => { const s = book(); erase(s); return tidy(s); };
  const calls = () => { const s = book(); const p = probe(s); erase(s); return p.calls; };
  // A fault after a call that only looks is the same as one before the next call.
  const CHANGES = /setValues|appendRow|remove|put$|flush|Lock|prompt|alert/;

  for (const when of ['before', 'after']) {
    test(`Google fails ${when} any one call: she is not told that it is done, and once more finishes it`, () => {
      const [wanted, names] = [cleanNoTrace(), calls()];
      expect(names.length).toBeGreaterThan(100);
      let stopped = 0;
      for (let n = 1; n <= names.length; n++) {
        if (when === 'after' && !CHANGES.test(names[n - 1])) continue;
        const s = book();
        const them = others(s);
        const p = probe(s);
        const name = [];
        p.hook = (c) => { if (c.n === n && c.when === when) { name.push(c.name); away(); } };
        let text;
        try { text = erase(s); } catch { text = ''; } // the window itself failed
        p.hook = null;
        const label = `${n} ${name}`;
        expect(text, label).not.toMatch(/zebra/);
        if (/^Nothing was changed/.test(text)) expect(files(s), label).toHaveLength(4);
        if (/^Nothing was changed/.test(text)) expect(row(s, ME).name, label).toBe('Zebra Person');
        if (/^Erased/.test(text)) expect(mineIn(s), label).toEqual([]);
        if (/^It is not finished/.test(text)) { stopped++; expect(text, label).toContain('in:anywhere'); }
        s.g.now += 3 * MINUTE;
        s.g.locked = false;
        const second = erase(s);
        if (s.rows('Uploads').some((r) => r.id === s.request.id)) expect(text + second, label).toMatch(new RegExp(`Photos not found.*${s.request.id}`));
        // A photo that the first run deleted is "not found" for the second: named, and its number stays.
        expect(noTrace(s), label).toBe(wanted);
        expect(others(s), label).toBe(them);
        expect(files(s), label).toHaveLength(2);
      }
      expect(stopped).toBeGreaterThan(20);
    }, 300_000);
  }
  test('the tab is sorted right before any read: nobody else loses a cell', () => {
    const wanted = clean();
    const p0 = (() => { const s = book(); const p = probe(s); erase(s); return p.calls.filter((c) => /Orders\.getValues$/.test(c)).length; })();
    for (let n = 1; n <= p0; n++) {
      const s = book();
      const p = probe(s);
      let seen = 0;
      p.hook = (c) => { if (c.when === 'before' && /Orders\.getValues$/.test(c.name) && ++seen === n) flip(s); };
      const text = erase(s);
      p.hook = null;
      if (!/^Erased/.test(text)) erase(s);
      expect(tidy(s), String(n)).toBe(wanted);
    }
  });
  test('sorted in the moment between the last look and the write: she is told that a row of somebody else changed', () => {
    const s = book();
    const p = probe(s);
    p.hook = (c) => { if (c.when === 'before' && c.name === 'Orders.setValues') { p.hook = null; flip(s); } };
    const text = erase(s);
    expect(text).toMatch(/^It is not finished.*The tab Orders was sorted.*Version history/s);
    expect(s.rows('Log').at(-1)).toMatchObject({ action: 'erase', code: 'STOPPED' });
  });
  test('the Sheet stays busy: not finished, and why', () => {
    const s = book();
    s.g.answers = [];
    s.g.fail['drive remove'] = () => { s.g.refuseLock = 9; };
    expect(erase(s)).toMatch(/^It is not finished: The Sheet is busy/);
    s.g.fail = {};
    s.g.refuseLock = 0;
    expect(erase(s)).toMatch(/^Erased/); // at once: the first run gave its turn back
    expect(mineIn(s)).toEqual([]);
  });
  test('a photo is coming in just now: nothing of that request is touched before it is there', () => {
    const s = book();
    const work = { id: s.request.id };
    s.ctx.takeTurn_(work);
    expect(erase(s)).toMatch(/^It is not finished.*photo.*two minutes/s);
    expect(s.rows('Requests')[0].name).toBe('Zebra Person');
    s.g.now += 3 * MINUTE;
    erase(s);
    expect(mineIn(s)).toEqual([]);
  });
  test('they order again while it runs: the new order stays, and she is told', () => {
    const s = book();
    s.g.fail['drive remove'] = () => { s.g.fail = {}; put(s, 'TK-260101-EEEE', { ...zebra, key: 'new', status: 'Placed' }); };
    expect(erase(s)).toMatch(/Something of this phone came in meanwhile.*TK-260101-EEEE/s);
    expect(row(s, 'TK-260101-EEEE').name).toBe('Zebra Person');
  });
  test('a tab is missing or its first row was changed: nothing is changed', () => {
    const s = book();
    s.sheet('Uploads').rows[0][1] = 'moved';
    const before = all(s);
    expect(erase(s)).toMatch(/^Nothing was changed\. A tab is missing/);
    expect(all(s)).toBe(before);
  });
});

describe('afterwards the rest of the script is right', () => {
  const erased = (over) => { const s = book(); if (over) over(s); erase(s, 'YES'); s.g.mail.length = 0; return s; };
  test('the night has nothing to say, and the morning asks for nothing of the erased ones', () => {
    const s = erased((b) => put(b, 'TK-260101-FFFF', { ...zebra, createdAt: at(-2 * DAY), statusAt: at(-30 * HOUR) }));
    expect(row(s, 'TK-260101-FFFF')).toMatchObject({ status: 'Cancelled', total: 519 });
    s.g.now += 2 * HOUR;
    s.ctx.nightlyJob();
    expect(s.g.mail).toEqual([]);
    const sums = amounts(s);
    for (let i = 0; i < 5; i++) { s.g.now += DAY; s.ctx.dailyJob(); }
    const text = s.g.mail.map((m) => m[2]).join('\n');
    const [requests] = [text.split('\n').filter((l) => l.includes(s.request.id))];
    expect(requests).toEqual([]);
    expect(text).not.toMatch(/reminder[^\n]*\n(- .*\n)*- TK-260101-FFFF/);
    expect(amounts(s)).toBe(sums);
  });
  test('a lookup finds nothing, with the right phone, another one or an empty one', () => {
    const s = erased();
    for (const phone of [PHONE, OTHER_PHONE, '']) {
      const reply = s.post({ v: 1, action: 'order.status', buildId: 'b1', hp: '', payload: { ref: ME, phone } });
      expect(reply.error.code).toBe('NOT_FOUND');
    }
  });
  test('"I\'ve paid" for an erased order that was never paid: the morning names it, and it is never open again', () => {
    const s = erased((b) => put(b, 'TK-260101-FFFF', { ...zebra, statusAt: at(-HOUR) }));
    s.g.now += MINUTE;
    const claim = { v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref: 'TK-260101-FFFF', claimToken: s.ctx.token_('claim', 'TK-260101-FFFF', '') } };
    expect(s.post(claim).data).toEqual({ status: 'Cancelled' });
    s.ctx.dailyJob();
    expect(s.g.mail[0][2]).toMatch(/Says they paid.*\n- TK-260101-FFFF/);
    expect(start(s, 'markPaid', 'TK-260101-FFFF', '600112345000')).toMatch(/is Paid.*no phone, so Customers was not changed/s);
  });
  test('Mark paid once more, and a new order of the same phone: a new customer, who counts only what is new', () => {
    const s = erased();
    expect(start(s, 'markPaid', ME)).toMatch(/already Delivered.*no phone, so Customers was not changed/s);
    put(s, 'TK-260101-EEEE', { phone: MINE, name: 'New Name' });
    start(s, 'markPaid', 'TK-260101-EEEE', '600112345111');
    expect(s.rows('Customers').map((r) => [r.phone, r.paidOrders, r.netRevenue])).toEqual([['', 1, 400], [OTHER, 1, 400], [MINE, 1, 400]]);
  });
  test('the old message of an order comes again: one new order, the erased row stays empty, and a third one adds nothing', () => {
    const s = asKeeper(withDrive(shop()));
    const c = load('order.create').cases.find((x) => x.reply.ok && x.request.payload.customer.phone === PHONE);
    const { ref } = s.post(c.request).data;
    erase(s);
    const empty = JSON.stringify(row(s, ref));
    const again = s.post(c.request);
    expect(again.ok).toBe(true);
    expect(again.data.ref).not.toBe(ref);
    expect(s.post(c.request).data.ref).toBe(again.data.ref);
    expect(s.rows('Orders')).toHaveLength(2);
    expect(JSON.stringify(row(s, ref))).toBe(empty);
  });
  test('a photo of the erased request comes again: refused, and nothing is made in Drive', () => {
    const s = erased();
    for (const wait of [0, 3 * MINUTE]) {
      s.g.now += wait;
      expect(s.post(s.request.photos[0]).error.code).toBe('NOT_FOUND');
    }
    expect(files(s)).toHaveLength(2);
    expect(mineIn(s)).toEqual([]);
  });
});
