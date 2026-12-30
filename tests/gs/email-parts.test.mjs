// SCRIPT-FIX, tk-test-data: the order email and the morning email with hard text. The plain part and the HTML part say the
// same amounts and the same words, nothing typed becomes HTML, and nothing personal is in either of them (D-66, R-28).
import { describe, expect, test } from 'vitest';
import { EMAIL, load, OTHER_PHONE, PHONE } from '../contracts/load.mjs';
import { example, HOUR } from './harness.mjs';
import { at, DAY, put, shop } from './owner-kit.mjs';

const FAMILY = '👨‍👩‍👧‍👦';
const HARD = {
  'long Marathi': 'माझ्या ताईसाठी सुंदर लाल राखी '.repeat(2).trim().slice(0, 58),
  emoji: `${FAMILY.repeat(4)} 🎁`,
  HTML: `<img src=x onerror="a">&amp;<b>PAID</b>'"`,
  formula: '=HYPERLINK("x","y")',
  plus: '+1+1 @SUM(A1) -2',
  'a total of its own': 'Total: ₹1',
  'directions and marks': '\u202Etxt.exe\u200B\u2066 ok',
  link: 'www.sample.example/pay',
};
const SECRET = { name: 'Zebra Quagga', address: 'Flat Okapi, Tapir Lane 99', note: 'Ring the walrus bell', giftMessage: 'Love from the narwhal' };

/** The words that a person sees in the HTML part, one after the other. */
const seen = (html) => html.replace(/<[^>]*>/g, '\n').replace(/&times;/g, '×').replace(/&minus;/g, '−').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).split('\n').map((x) => x.trim()).filter(Boolean);
const order = (choice, city, more = {}) => {
  const s = shop();
  const feed = structuredClone(load('pricing-feed').feed);
  const keychain = feed.products.find((p) => p.slug === 'sample-keychain');
  keychain.personalisation[0].maxLength = 60;
  keychain.name = more.product ?? keychain.name;
  s.g.site = { code: 200, text: JSON.stringify(feed) };
  const m = structuredClone(example('order.create', 'smallest order').request);
  m.payload = {
    items: [{ slug: 'sample-keychain', qty: 3, personalisation: { initials: choice, colour: 'Sample colour 2' } }, { slug: 'sample-combo', qty: 1 }],
    customer: { name: SECRET.name, phone: PHONE, address: SECRET.address, pincode: '411038', city }, giftWrap: true, giftMessage: SECRET.giftMessage, note: SECRET.note,
    clientTotals: { itemsSubtotal: 1549, discount: 309, delivery: 0, wrapFee: 30, total: 1270 }, // by hand: 3 x 250 + 799, 20% off, free delivery, wrap
  };
  const reply = s.post(m);
  expect(reply.ok, JSON.stringify(reply)).toBe(true);
  const [[to, subject, body, { htmlBody }]] = s.g.mail;
  return { s, ref: reply.data.ref, to, subject, body, html: htmlBody };
};

describe('the order email', () => {
  for (const [what, text] of Object.entries(HARD)) {
    test(what, () => {
      const { ref, subject, body, html } = order(text, text.replace(/[<>"=]/g, ' ').slice(0, 50), { product: text });
      expect(subject).toBe(`New order ${ref}, ₹1270`);
      const amounts = [['Price of the pieces', 1549], ['Discount', 309], ['Delivery', 0], ['Gift wrap', 30], ['Total', 1270]];
      const words = seen(html);
      for (const [name, amount] of amounts) {
        expect(body.split('\n').filter((l) => l === `${name}: ₹${amount}`), name).toHaveLength(1);
        const shown = words[words.lastIndexOf(name) + 1];
        expect(Number(shown.replace(/[−₹,\s]/g, '')), `${name} in HTML`).toBe(amount);
      }
      // What stands in the plain part for a piece, its choices and the city stands in the HTML part too, sign by sign.
      const lines = body.split('\n');
      const pieces = lines.slice(3, lines.indexOf('', 3));
      expect(pieces).toHaveLength(3);
      expect(words).toContain(pieces[0].replace('- 3 x ', '').trim());
      expect(words).toContain(pieces[1].trim());
      expect(words).toContain('× 3');
      expect(words).toContain(lines.find((l) => l.startsWith('City: ')).trim());
      // Only tags of the script, whole signs, one line for each value, and nothing that an inbox makes a link of.
      expect(new Set([...html.matchAll(/<\/?([a-z]+)/gi)].map((m) => m[1]))).toEqual(new Set(['div', 'table', 'tr', 'td', 'b']));
      expect(html).not.toMatch(/<[^>]*(?:onerror|src=|href=)/i);
      for (const part of [subject, body, html]) {
        expect(part.isWellFormed()).toBe(true);
        expect(part).not.toMatch(/[\u202A-\u202E\u2066-\u2069]/);
        expect(part).not.toMatch(/www\.sample/);
      }
    });
  }
  test('nothing personal in either part, also when it was typed in the wrong field', () => {
    const spaced = `${PHONE.slice(0, 5)} ${PHONE.slice(5)}`;
    const devanagari = [...PHONE].map((d) => String.fromCharCode(0x966 + Number(d))).join('');
    for (const typed of [PHONE, spaced, `+91-${spaced}`, devanagari, EMAIL, '411 038', '४११०३८']) {
      const { subject, body, html } = order(typed, typed.includes('@') ? 'Pune' : `Pune ${typed}`);
      for (const part of [subject, body, seen(html).join('\n')]) {
        for (const secret of [...Object.values(SECRET), PHONE, spaced, devanagari, EMAIL, '411038', ...(typed.length < 8 ? [`Pune ${typed}`] : [])]) expect(part, `${typed}: ${secret}`).not.toContain(secret);
      }
      expect(body).toContain('There is a note.');
      expect(seen(html).join(' ')).toContain('There is a note');
    }
  });
});

test('the morning email holds references, amounts and fixed words: no text of a customer, and no reference typed by hand', () => {
  const s = shop();
  const texts = Object.values(HARD);
  texts.forEach((text, i) => put(s, i % 2 ? text : `TK-260101-AAA${'ABCDEFGH'[i]}`, {
    key: `k${i}`, name: text, address: text, city: text, note: text, giftMessage: text, ownerNotes: text, consignment: text, courier: text, phone: `+91${OTHER_PHONE}`,
    createdAt: at(-30 * HOUR - i), statusAt: at(-30 * HOUR - i), itemsSubtotal: 700 + i, discount: 0, delivery: 0, wrapFee: 0, total: 700 + i, ...(i === 3 ? { status: text } : {}), ...(i === 4 ? { check: text } : {}),
  }));
  s.seed('Requests', { id: '<b>RQ</b>', type: '<i>', createdAt: at(-HOUR), name: SECRET.name, phone: PHONE, description: SECRET.note, status: 'New', check: '=1+1' });
  s.g.now += DAY / 24;
  s.ctx.dailyJob();
  const [[, subject, body, options]] = s.g.mail;
  expect(options).toBeUndefined(); // plain text only
  expect(subject).toBe('Tantu Kala, daily list of 2026-01-01');
  for (const text of [...texts, SECRET.name, SECRET.note, PHONE, OTHER_PHONE, '<b>', '<i>', '=1+1']) expect(body).not.toContain(text);
  for (let i = 0; i < texts.length; i++) expect(body).toContain(`₹${700 + i}, `);
  expect(body).toContain('- the order in row 3, ₹701');
});
