// The owner's email for a new order: its words, and when it goes out (LLD-06 sections 2, 3 and 7; R-14, R-18, R-28).
import { describe, expect, test } from 'vitest';
import { createScript } from './harness.mjs';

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

The customer has not paid yet. Look for the payment in your UPI app before you start.`);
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

The customer has not paid yet. Look for the payment in your UPI app before you start.`);
  });
  test('200 letters in the city are cut at 60, and a sign of two halves is not cut in the middle', () => {
    const cityOf = (city) => write(row({ city })).body.match(/^City: (.*)$/m)[1];
    expect(cityOf('x'.repeat(200))).toBe(`${'x'.repeat(60)}\u2026`);
    expect(cityOf('x'.repeat(60))).toBe('x'.repeat(60));
    expect(cityOf('\u{1f600}'.repeat(100))).toBe(`${'\u{1f600}'.repeat(60)}\u2026`);
    expect(cityOf(`a${' '.repeat(50)}Total: 1`)).toBe('a Total: 1');
    expect(cityOf('')).toBe('not given');
    expect(cityOf('\u200b')).toBe('not given');
    expect(cityOf('\u092a\u0941\u0923\u0947')).toBe('\u092a\u0941\u0923\u0947');
    expect(cityOf('St. Mary, A.B. Road 1.5')).toBe('St. Mary, A.B. Road 1.5');
  });
  test('nothing in a city or choice becomes a link', () => {
    for (const text of ['http://evil.example', 'HTTPS://EVIL.EXAMPLE', 'evil.example', 'http://2130706433/', 'a.b.co', 'evil\u3002example', 'evil\uff0eexample', 'x\u0903.com', 'http:///evil']) {
      const body = write(row({ city: text }), [item({ personalisation: `Text: ${text}` })]).body.replace(LINK, '');
      expect(body, text).not.toMatch(/:\/\/|[.\u3002\uff0e\uff61]\p{L}{2}/u);
    }
  });
  test('a phone, an email address or a reference typed as city or choice stays in the Sheet', () => {
    for (const text of ['9000000001', '+91 90000-00001', '\u096f\u0966\u0966\u0966\u0966\u0966\u0966\u0966\u0966\u0967', 'a@b.example', 'TK-260101-ZZZZ']) {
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
