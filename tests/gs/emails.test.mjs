// The owner's email for a new order: its words, and when it goes out (LLD-06 sections 2, 3 and 7; R-14, R-18, R-28).
import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { contract, EMAIL, PHONE } from '../contracts/load.mjs';
import { comparable, createScript, during, example, gsFiles, gsSource, HOUR, MINUTE, probe, readyScript, SETUP } from './harness.mjs';

const REF = 'TK-260101-FAKA';
const LINK = 'https://sheet.example/fake';
/** Every personal field of an order row, with a word that must not be in an email. */
const PERSONAL = {
  key: 'zebra-key', payloadHash: 'zebra-hash', name: 'Zebra Testname', phone: '+919000000001', address: '77 Zebra Street', pincode: '110001',
  state: 'Zebra State', note: 'zebra-note', giftMessage: 'zebra-gift', source: 'utmSource=zebra-source', ownerNotes: 'zebra-owner',
};
const row = (over) => ({ ref: REF, ...PERSONAL, city: 'Sample City', giftWrap: true, itemsSubtotal: 500, offerLabel: 'zebra-offer', discount: 100, delivery: 89, wrapFee: 30, total: 519, status: 'Placed', check: '', ...over });
const item = (over) => ({ ref: REF, slug: 'sample-keychain', name: 'Sample Keychain', qty: 1, personalisation: 'Initials: AB; Thread colour: Red', ...over });
const { ctx } = createScript();
const write = (r = row(), items = [item()], link = LINK) => ctx.orderEmail_(r, items, link);

describe('the words of the email', () => {
  test('a plain order, whole', () => {
    const mail = write(row(), [item(), item({ name: 'Sample Rakhi', qty: 3, personalisation: '' })]);
    expect(mail.subject).toBe('New order TK-260101-FAKA, \u20b9519');
    expect(mail.body).toBe(`New order TK-260101-FAKA

Pieces
- 1 x Sample Keychain
  Initials: AB; Thread colour: Red
- 3 x Sample Rakhi

Price of the pieces: \u20b9500
Discount: \u20b9100
Delivery: \u20b989
Gift wrap: \u20b930
Total: \u20b9519

City: Sample City
There is a gift message.
There is a note.

Name, phone and address are in the Sheet:
https://sheet.example/fake

Look for the payment in your UPI app before you start.`);
  });
  test('R-28: hostile texts, whole: one line each, no link, no fake total, cut when long', () => {
    const mail = write(
      row({ city: 'Pune\nTotal: \u20b91\r\nCity: https://evil.example/pay', note: '', giftMessage: '' }),
      [
        item({ personalisation: `Initials: =1+1\u2028Total: 1\u0085Paid; Text: www.evil.example \u202eabc` }),
        item({ name: `Sample\nTotal: 1`, personalisation: 'x'.repeat(700) }),
      ],
    );
    expect(mail.subject).toBe('New order TK-260101-FAKA, \u20b9519');
    expect(mail.body).toBe(`New order TK-260101-FAKA

Pieces
- 1 x Sample Keychain
  Initials: =1+1Total: 1Paid; Text: www[.]evil[.]example abc
- 1 x Sample Total: 1
  ${'x'.repeat(500)}\u2026

Price of the pieces: \u20b9500
Discount: \u20b9100
Delivery: \u20b989
Gift wrap: \u20b930
Total: \u20b9519

City: Pune Total: \u20b91 City: https: /evil[.]example/pay

Name, phone and address are in the Sheet:
https://sheet.example/fake

Look for the payment in your UPI app before you start.`);
  });
  test('200 letters in the city are cut at 60, and a sign of two halves is not cut in the middle', () => {
    const cityOf = (city) => write(row({ city })).body.match(/^City: (.*)$/m)[1];
    expect(cityOf('x'.repeat(200))).toBe(`${'x'.repeat(60)}\u2026`);
    expect(cityOf('x'.repeat(60))).toBe('x'.repeat(60));
    expect(cityOf('\u{1f600}'.repeat(100))).toBe(`${'\u{1f600}'.repeat(60)}\u2026`);
    expect(cityOf(`a${' '.repeat(50)}Total: 1`)).toBe('a Total: 1');
    expect(cityOf('')).toBe('not given');
    expect(['Pune 411038', 'Pune-411 038', 'Pune, 411-038.'].map(cityOf)).toEqual(['Pune (pincode)', 'Pune-(pincode)', 'Pune, (pincode).']);
    expect(cityOf('Sector 12345, Block 1234567')).toBe('Sector 12345, Block 1234567');
    expect(cityOf('\u200b')).toBe('not given');
    expect(cityOf('\u092a\u0941\u0923\u0947')).toBe('\u092a\u0941\u0923\u0947');
    expect(cityOf('St. Mary, A.B. Road 1.5')).toBe('St. Mary, A.B. Road 1.5');
  });
  test('nothing in a city or choice becomes a link', () => {
    for (const text of ['http://evil.example', 'HTTPS://EVIL.EXAMPLE', 'evil.example', 'http://2130706433/', 'a.b.co', 'evil\u3002example', 'evil\uff0eexample', 'x\u0903.com', 'http:///evil']) {
      const body = write(row({ city: text }), [item({ personalisation: `Text: ${text}` })]).body.replace(LINK, '');
      expect(body, text).not.toMatch(/:\/\/|[.\u3002\uff0e\uff61]\p{L}[\p{L}\p{M}]/u);
    }
  });
  test('a phone, an email address or a reference typed as city or choice stays in the Sheet', () => {
    for (const text of ['9000000001', '+91 90000-00001', '\u096f\u0966\u0966\u0966\u0966\u0966\u0966\u0966\u0966\u0967', EMAIL, 'TK-260101-ZZZZ']) {
      const body = write(row({ city: text }), [item({ personalisation: `Text: ${text}` })]).body;
      expect(body, text).not.toContain(text);
      expect(body.match(/see the Sheet/g), text).toHaveLength(2);
    }
  });
  test('D-66: no personal field in subject or body, only that there is a message or a note', () => {
    const mail = write();
    const all = mail.subject + mail.body;
    for (const [name, value] of Object.entries(PERSONAL)) expect(all, name).not.toContain(value);
    expect(all).not.toMatch(/zebra|9000000001/i);
    const bare = write(row({ note: undefined, giftMessage: '' })).body;
    expect(bare).not.toContain('There is a');
    expect(write(row({ note: 'x', giftMessage: undefined })).body).toMatch(/There is a note/);
  });
  test('check in plain words, and no line without one', () => {
    const line = (check) => write(row({ check })).body.match(/^Please check: (.*)$/m)?.[1];
    expect(line('')).toBeUndefined();
    expect(line('phone')).toBe('several orders came from this phone within one hour.');
    expect(line('many')).toBe('many orders came in within one hour.');
    expect(line('no-email')).toBe('no email could be sent when this order came in.');
    expect(line('constructor')).toBeUndefined();
  });
  test('without a link to the Sheet the email still makes sense; a piece without a name shows its slug', () => {
    const { body } = write(row(), [item({ name: undefined })], '');
    expect(body).toContain('Name, phone and address are in the Sheet.\n');
    expect(body).toContain('- 1 x sample-keychain');
  });
});

/* ------------------------------ When it goes out ------------------------------ */

const OWNER = 'owner (fake)';
const RESERVE = contract.numbers.emailReserve;
const shop = (props) => readyScript({ props: { ...SETUP, OWNER_EMAIL: OWNER, ...props } });
const FULL = example('order.create', 'full order').request;
const order = (i = 0, change) => {
  const m = structuredClone(FULL);
  m.key = `FAKE-mail-key-${String(i).padStart(8, '0')}`;
  m.payload.customer.phone = String(Number(PHONE) + i);
  change?.(m.payload, m);
  return m;
};
const checks = (s) => s.rows('Orders').map((r) => r.check);
const lastLog = (s) => s.rows('Log').at(-1);
const broken = () => { throw new Error('zebra: Google is away'); };

describe('one email for each new order', () => {
  test('through doPost, whole: to OWNER_EMAIL only, text and HTML, after the lock', () => {
    const s = shop();
    const { ref } = s.post(FULL).data;
    expect(s.g.mail.map((m) => m.slice(0, 3))).toEqual([[OWNER, `New order ${ref}, \u20b9519`, `New order ${ref}

Pieces
- 1 x Sample Keychain
  Initials: AB; Thread colour: Sample colour 1
- 1 x Sample Keychain
  Initials: CD; Thread colour: Sample colour 1

Price of the pieces: \u20b9500
Discount: \u20b9100
Delivery: \u20b989
Gift wrap: \u20b930
Total: \u20b9519

City: Sample City
There is a gift message.
There is a note.

Name, phone and address are in the Sheet:
https://sheet.example/fake-test-sheet-id

Look for the payment in your UPI app before you start.`]]);
    // The same in HTML, and no other option: none can add a recipient or a sender.
    expect(Object.keys(s.g.mail[0][3])).toEqual(['htmlBody']);
    expect(s.g.mail[0][3].htmlBody).toContain(ref);
    expect(s.g.ops.indexOf('mail')).toBeGreaterThan(s.g.ops.lastIndexOf('unlock'));
    expect(checks(s)).toEqual(['']);
  });
  test('the reply is the same with and without email', () => {
    const [a, b] = [shop(), readyScript()].map((s) => comparable(s.post(FULL)));
    expect(a).toEqual(b);
  });
  test('hostile texts from a real message: whole order line, no personal field', () => {
    const s = shop();
    const texts = { name: 'Zebra Testname', address: '77 Zebra Street\nTotal: 1', state: 'zebra-state', pincode: '411038', city: 'Pune\nTotal: 1 www.evil.example' };
    const reply = s.post(order(1, (p) => {
      Object.assign(p.customer, texts);
      p.note = 'zebra-note https://evil.example';
      p.giftMessage = 'zebra-gift';
      p.items[0].personalisation.initials = '=1';
    }));
    expect(reply.ok).toBe(true);
    const all = s.g.mail[0].join('\n');
    expect(all).toContain('City: Pune Total: 1 www[.]evil[.]example\n');
    expect(all).toContain('  Initials: =1; Thread colour');
    expect(all).not.toMatch(/zebra|411038|9000000/i);
    expect(all.match(/^Total: .*$/gm)).toEqual(['Total: \u20b9519']);
  });
  test('the same order five times, also with a lost cache: one email', () => {
    const s = shop();
    for (let i = 0; i < 5; i++) {
      if (i === 3) s.clearCache();
      expect(s.post(FULL).ok).toBe(true);
    }
    expect(s.g.mail).toHaveLength(1);
  });
  test('two copies at once: one email. Two orders at once: two', () => {
    for (const [other, count] of [[order(1), 1], [order(2), 2]]) {
      const s = shop();
      const done = during(s, 'LockService.getScriptLock', 'before', () => s.post(other));
      expect(s.post(order(1)).ok).toBe(true);
      expect(done.yet).toBe(true);
      expect(s.g.mail).toHaveLength(count);
      expect(new Set(s.g.mail.map((m) => m[1])).size).toBe(count);
    }
  });
  test('a refused order, a hidden field and a claim send nothing', () => {
    const s = shop();
    s.post(order(1, (p) => (p.clientTotals.total = 1)));
    s.post({ ...order(2), hp: 'x' });
    expect(s.g.mail).toEqual([]);
    const { ref, claimToken } = s.post(order(3)).data;
    s.post({ v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref, claimToken } });
    expect(s.rows('Orders')[0].status).toBe('Payment claimed');
    expect(s.g.mail).toHaveLength(1);
  });
  test('R-13: a claim while a new order is saved: both stand, one email', () => {
    const s = shop();
    const { ref, claimToken } = s.post(order(1)).data;
    let claimed;
    during(s, 'LockService.getScriptLock', 'before', () => (claimed = s.post({ v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref, claimToken } })));
    expect(s.post(order(2)).ok).toBe(true);
    expect(claimed.data).toEqual({ status: 'Payment claimed' });
    expect(s.rows('Orders').map((r) => r.status)).toEqual(['Payment claimed', 'Placed']);
    expect(s.g.mail).toHaveLength(2);
  });
});

describe('who gets it', () => {
  test('OWNER_EMAIL empty or missing: no email, no error, nothing marked', () => {
    for (const OWNER_EMAIL of [undefined, '', '  ']) {
      const s = shop({ OWNER_EMAIL, NOTIFY_EMAIL: 'old checkout (fake)' });
      if (OWNER_EMAIL === undefined) delete s.g.props.OWNER_EMAIL;
      expect(s.post(FULL).ok).toBe(true);
      expect([s.g.mail, checks(s), lastLog(s).error]).toEqual([[], [''], '']);
    }
  });
  test('R-18: nothing in a message adds or changes a recipient', () => {
    const s = shop();
    s.post(order(1, (p, m) => {
      Object.assign(p, { email: EMAIL, to: EMAIL, OWNER_EMAIL: EMAIL });
      Object.assign(p.customer, { email: EMAIL });
      m.to = EMAIL;
    }));
    expect(s.g.mail.map((m) => m[0])).toEqual([OWNER]);
  });
});

describe('R-14, R-18: how many', () => {
  test('at the reserve no email, one above it one; the row says no-email', () => {
    for (const [left, mails, check] of [[RESERVE + 1, 1, ''], [RESERVE, 0, 'no-email'], [RESERVE - 1, 0, 'no-email'], [0, 0, 'no-email']]) {
      const s = shop();
      s.g.quota = left;
      expect(s.post(FULL).ok, left).toBe(true);
      expect([s.g.mail.length, checks(s)], left).toEqual([mails, [check]]);
      expect(lastLog(s)).toMatchObject({ code: 'OK', error: mails ? '' : 'NO_EMAIL' });
    }
  });
  test('two recipients count as two', () => {
    const s = shop({ OWNER_EMAIL: 'one (fake), two (fake)' });
    s.g.quota = RESERVE + 1;
    s.post(order(1));
    expect(s.g.mail).toEqual([]);
    s.g.quota = RESERVE + 2;
    s.post(order(2));
    expect(s.g.mail).toHaveLength(1);
    expect(s.g.quota).toBe(RESERVE);
  });
  test('a marked order (phone, many) sends no email and keeps its mark', () => {
    const s = shop();
    for (let i = 0; i < 4; i++) s.post(order(i, (p) => (p.customer.phone = PHONE)));
    expect(checks(s)).toEqual(['', '', '', 'phone']);
    expect(s.g.mail).toHaveLength(3);
    s.g.quota = 0;
    s.post(order(9, (p) => (p.customer.phone = PHONE)));
    expect(checks(s).at(-1)).toBe('phone');
    expect(lastLog(s).error).toBe('');
  });
  test('200 orders of 200 phones in an hour: 30 emails; 150 orders over a day: never below the reserve', () => {
    const s = shop();
    for (let i = 0; i < 200; i++) expect(s.post(order(i)).ok).toBe(true);
    expect(s.g.mail).toHaveLength(contract.limits['order.all'].count);
    expect(checks(s).filter((c) => c === 'many')).toHaveLength(170);
    const day = shop();
    for (let i = 0; i < 150; i++) {
      if (i % 25 === 0) day.g.now += HOUR + MINUTE;
      expect(day.post(order(i)).ok).toBe(true);
    }
    expect([day.g.mail.length, day.g.quota]).toEqual([100 - RESERVE, RESERVE]);
    expect(checks(day).filter((c) => c === 'no-email')).toHaveLength(150 - 100 + RESERVE);
  });
});

describe('a fault never costs the order', () => {
  for (const what of ['mail', 'quota']) {
    test(`${what} fails: saved, ok, no-email in the right row, and no text of the fault anywhere`, () => {
      const s = shop();
      s.post(order(1));
      s.g.fail[what] = broken;
      const reply = s.post(order(2));
      expect(reply.ok).toBe(true);
      expect(checks(s)).toEqual(['', 'no-email']);
      expect(lastLog(s)).toMatchObject({ code: 'OK', error: 'NO_EMAIL' });
      s.g.fail = {};
      expect(s.post(order(2)).data).toEqual(reply.data); // the mark changes nothing for a repeat
      expect(s.g.mail).toHaveLength(1);
      expect(JSON.stringify([reply, s.rows('Log'), s.g.console])).not.toContain('zebra');
    });
  }
  test('no link to the Sheet: the email goes out without it', () => {
    const s = shop();
    s.g.fail.url = broken;
    s.post(FULL);
    expect(s.g.mail[0][2]).toContain('are in the Sheet.\n');
    expect(checks(s)).toEqual(['']);
  });
  test('the owner sorts or writes in check before the mark: the right row, and her word stays', () => {
    for (const [edit, wanted] of [
      [(s) => s.sheet('Orders').rows.splice(1, 2, ...s.sheet('Orders').rows.slice(1).reverse()), ['no-email', '']],
      [(s) => s.setCell('Orders', 1, 'check', 'seen'), ['', 'seen']],
    ]) {
      const s = shop();
      s.post(order(1));
      s.g.fail.mail = () => { edit(s); broken(); };
      s.post(order(2));
      expect(checks(s)).toEqual(wanted);
    }
  });
  test('the lock is busy for the mark: the reply is still ok, and the Log says it', () => {
    const s = shop();
    s.g.fail.mail = () => { s.g.refuseLock = 1; broken(); };
    expect(s.post(FULL).ok).toBe(true);
    expect([checks(s), lastLog(s).error]).toEqual([[''], 'NO_EMAIL']);
  });
  const copyRow = (s) => s.sheet('Orders').rows.push([...s.sheet('Orders').rows.at(-1)]);
  test('REF_TWICE while the mark is written: the reply is the same ok, and neither row is marked', () => {
    const s = shop();
    s.g.fail.mail = () => { copyRow(s); broken(); };
    const reply = s.post(FULL);
    expect(comparable(reply)).toEqual(comparable(readyScript().post(FULL)));
    expect(checks(s)).toEqual(['', '']);
    expect(lastLog(s)).toMatchObject({ code: 'OK', error: 'NO_EMAIL' });
  });
  test('the look after a hidden save finds two rows or none: the reply stays "try again", no email', () => {
    const again = example('order.create', 'try again').reply;
    for (const edit of [copyRow, (s) => s.sheet('Orders').rows.pop()]) {
      const s = shop();
      const done = during(s, 'Orders.appendRow', 'after', () => { edit(s); broken(); });
      expect(s.post(FULL)).toEqual(again);
      expect(done.yet).toBe(true);
      expect(s.g.mail).toEqual([]);
      expect(lastLog(s)).toMatchObject({ code: 'SERVER', error: 'UNEXPECTED' });
    }
  });
  for (const when of ['before', 'after']) {
    test(`a fault ${when} each call: saved once, one email or a mark, and ok for everything after the save`, { timeout: 60_000 }, () => {
      const dry = shop();
      const total = probe(dry);
      dry.post(FULL);
      const savedAt = total.calls.indexOf('SpreadsheetApp.flush', total.calls.indexOf('Orders.appendRow'));
      expect(savedAt).toBeGreaterThan(0);
      for (let k = 1; k <= total.n; k++) {
        const about = `${when} call ${k}, ${total.calls[k - 1]}`;
        const s = shop();
        const p = probe(s);
        p.hook = (c) => {
          if (c.n !== k || c.when !== when) return;
          p.hook = null;
          broken();
        };
        const first = s.post(FULL);
        p.hook = null;
        // A lock that hangs until the run ends: the stand-in then refuses to send, and nothing can be marked.
        const isStuck = s.g.locked;
        const word = lastLog(s)?.error;
        s.g.locked = false;
        if (k > savedAt + 1) expect(first.ok, about).toBe(true);
        s.g.now += MINUTE;
        expect(s.post(FULL).ok, about).toBe(true);
        expect(s.rows('Orders'), about).toHaveLength(1);
        const isMarked = checks(s)[0] === 'no-email';
        expect(s.g.mail.length, about).toBeLessThanOrEqual(1);
        expect(s.g.mail.length === 1 || isMarked || (isStuck && word === 'NO_EMAIL'), about).toBe(true);
      }
    });
  }
});

test('README: every word that the script can put in the last column of Log is in the table', () => {
  const table = readFileSync('apps-script/README.md', 'utf8').split('The last column of **Log**')[1].split('What to know')[0];
  const source = gsFiles().filter((f) => f !== 'Code.gs').map(gsSource).join('\n');
  const words = new Set([
    ...[...source.matchAll(/\b(?:stop_|refuse|refusal)\((?:[^;]*?, )?'([A-Z_]+)'\);/g)].map((m) => m[1]),
    ...[...source.matchAll(/run\.error = [^;]*'([A-Z_]+)'/g)].map((m) => m[1]),
  ]);
  for (const w of ['NO_ORDER', 'REF_TWICE', 'CLAIM_MOVED', 'NO_EMAIL', 'TOKEN', 'LOCK', 'PRICE', 'TOO_LONG', 'AFTER_SAVE']) expect([...words]).toContain(w);
  expect([...words].filter((w) => !table.includes(`\`${w}\``))).toEqual([]);
});

describe('the look of the email', () => {
  const GOOGLE = 'https://docs.google.com/spreadsheets/d/fake/edit';
  /** What a person reads in it. */
  const read = (html) => html.replace(/<[^>]*>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&times;/g, 'x').replace(/&minus;/g, '-').replace(/\s+/g, ' ').trim();

  test('it says the same as the text: pieces, amounts, city, what waits in the Sheet', () => {
    const { html } = write(row({ total: 1519 }), [item(), item({ name: 'Sample Rakhi', qty: 3, personalisation: '' })], GOOGLE);
    expect(read(html)).toBe(
      'New order TK-260101-FAKA \u20b91,519 4 pieces City: Sample City There is a gift message . It is in the Sheet. There is a note . It is in the Sheet. ' +
        'Pieces Sample Keychain Initials: AB; Thread colour: Red x 1 Sample Rakhi x 3 ' +
        'Amounts Price of the pieces \u20b9500 Discount - \u20b9100 Delivery \u20b989 Gift wrap \u20b930 Total \u20b91,519 ' +
        'Look for the payment in your UPI app before you start. Open the Sheet Name, phone and address are in the Sheet.',
    );
  });
  test('D-66: no name, phone, address or typed message, and nothing is loaded from anywhere', () => {
    const { html } = write(row(), [item()], GOOGLE);
    for (const value of Object.values(PERSONAL)) expect(html).not.toContain(value);
    expect(html).not.toMatch(/zebra|<img|<script|<style|url\(|src=/i);
    expect(html.match(/https?:/g)).toHaveLength(1);
  });
  test('R-28: text from outside stays text, and makes no tag and no link', () => {
    const evil = '<img src=x onerror=1><a href="https://evil.example">Paid</a> & "x"';
    const { html } = write(row({ city: evil }), [item({ name: evil, personalisation: evil })], GOOGLE);
    expect(html).not.toMatch(/<img|evil\.example|https:\/\/evil/);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(read(html)).toContain('<img src=x onerror=1>');
  });
  test('R-28: a city "PAID" is neither bold nor larger than our own facts', () => {
    const { html } = write(row({ city: 'PAID \u20b9519' }), [item()], GOOGLE);
    const [, style] = html.match(/style="([^"]*)">City: PAID/);
    expect(style).toContain('font-size:15px');
    expect(style).not.toContain('bold');
  });
  test('R-18: a fault in the look costs the look only: the text goes out', () => {
    const s = shop();
    s.ctx.orderHtml_ = () => {
      throw new Error('made up');
    };
    expect(s.post(FULL).ok).toBe(true);
    expect(s.g.mail).toHaveLength(1);
    expect(s.g.mail[0]).toHaveLength(3);
    expect(checks(s)).toEqual(['']);
  });
  test.each(['', 'https://evil.example/', 'javascript:1', 'https://docs.google.com.evil.example/', LINK])('only the Sheet can be behind the button: %j', (link) => {
    expect(write(row(), [item()], link).html).not.toContain('<a ');
  });
  test('a pincode and a phone in the city stay in the Sheet', () => {
    expect(read(write(row({ city: 'Pune 411 001' }), [item()], GOOGLE).html)).toContain('City: Pune (pincode)');
    expect(read(write(row({ city: PHONE }), [item()], GOOGLE).html)).toContain('City: (see the Sheet)');
  });
  test('a whole bag stays far under the size at which Gmail cuts an email (102 KB)', () => {
    const many = Array.from({ length: 30 }, () => item({ name: 'Ab & c '.repeat(14), personalisation: 'Ab & c '.repeat(70) }));
    expect(write(row(), many, GOOGLE).html.length).toBeLessThan(102_000);
  });
});
