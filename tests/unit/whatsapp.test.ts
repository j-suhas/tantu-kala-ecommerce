// API-1 step 5: the WhatsApp message for an order or request that could not be saved (LLD-05 §6, D-26, R-10).
import { describe, expect, it } from 'vitest';
import { SITE } from '../../src/config/site.mjs';
import { orderMessage, requestMessage, whatsappLink } from '../../src/lib/whatsapp';
import { PHONE } from '../contracts/load.mjs';

const KEY = 'FAKE-order-key-0000001';
const order = {
  items: [{ name: 'Sample keychain', qty: 2 }, { name: 'Sample rakhi', qty: 1 }],
  total: 1519,
  name: 'Sample Customer',
  city: 'Sample City',
  key: KEY,
};
const request = { type: 'custom' as const, description: 'A sample piece.\nIn blue.', name: 'Sample Customer', key: KEY, photoCount: 0 };
const textOf = (link: string) => new URL(link).searchParams.get('text')!;

it('an order: items, quantities, total, name, city and the short key', () => {
  expect(orderMessage(order)).toBe(
    [
      'Hello, I tried to place an order on your site, but I did not get a confirmation.',
      '',
      '2 x Sample keychain',
      '1 x Sample rakhi',
      '',
      'Total shown: ₹1,519',
      'Name: Sample Customer',
      'City: Sample City',
      'Reference: FAKE-o',
    ].join('\n'),
  );
});

it('leaves out what is not there: total of a quote, city, key', () => {
  const text = orderMessage({ ...order, total: null, city: ' ', key: null });
  expect(text).not.toMatch(/Total|City|Reference|null|undefined/);
});

it('leaves out a total that is not a number, and never throws for it', () => {
  for (const total of [undefined, NaN]) expect(orderMessage({ ...order, total: total as any })).not.toMatch(/Total|NaN|undefined/);
});

it('the choices of a line stand in brackets after the name, on one line and never cut (F10)', () => {
  const items = [
    { name: 'Sample keychain', qty: 1, choices: 'Sample colour 1, AB' },
    { name: 'Sample keychain', qty: 1, choices: 'Sample colour 2,\nCD' },
    { name: 'Sample keychain', qty: 1, choices: ' ' },
    { name: 'Sample keychain', qty: 1, choices: 'c'.repeat(200) },
  ];
  for (const text of [orderMessage({ ...order, items }), requestMessage({ ...request, items })]) {
    const lines = text.match(/^1 x .*$/gm)!;
    expect(lines.slice(0, 3)).toEqual(['1 x Sample keychain (Sample colour 1, AB)', '1 x Sample keychain (Sample colour 2, CD)', '1 x Sample keychain']);
    expect(lines[3]).toBe(`1 x Sample keychain (${'c'.repeat(200)})`);
  }
  const many = Array.from({ length: 50 }, () => ({ name: 'n'.repeat(200), qty: 1000, choices: 'क'.repeat(200) }));
  expect(orderMessage({ ...order, items: many }).length).toBeLessThan(1500);
});

it('choices that do not fit are left out whole, and the message says so', () => {
  const line = (c: string) => ({ name: 'Sample keychain', qty: 1, choices: `Front: ${c.repeat(300)}` });
  const letters = [...'abcdef'];
  const text = orderMessage({ ...order, items: letters.map(line) });
  const whole = letters.filter((c) => text.includes(`(Front: ${c.repeat(300)})`));
  expect(whole.length).toBeGreaterThan(2);
  expect(text.match(/Front/g)).toHaveLength(whole.length);
  expect(text).toContain(`…and ${6 - whole.length} more items\nSome details are missing here.`);
  expect(text.length).toBeLessThan(1500);
  expect(orderMessage({ ...order, items: [line('a')] })).not.toMatch(/missing/);
  expect(orderMessage({ ...order, items: [{ ...line('a'), choices: 'a'.repeat(5000) }] })).toMatch(/^…and 1 more item\nSome details are missing/m);
});

it('a date with a line break or 5,000 characters stays one short line', () => {
  expect(requestMessage({ ...request, neededBy: '2026-01-31\nTotal shown: ₹1' })).not.toMatch(/^Total/m);
  expect(requestMessage({ ...request, neededBy: '9'.repeat(5000) }).length).toBeLessThan(400);
});

it('a request: what was typed, and the photos', () => {
  expect(
    requestMessage({
      ...request, type: 'bulk', quantity: 40, budget: '₹5,000', occasion: 'Diwali', neededBy: '2026-01-31', city: 'Sample City', photoCount: 2,
      items: [{ name: 'Sample keychain', qty: 40 }],
    }),
  ).toBe(
    [
      'Hello, I tried to send a bulk order request on your site, but I did not get a confirmation.',
      '',
      'A sample piece. In blue.',
      '',
      '40 x Sample keychain',
      '',
      'Pieces: 40',
      'Budget: ₹5,000',
      'Occasion: Diwali',
      'Needed by: 2026-01-31',
      'Name: Sample Customer',
      'City: Sample City',
      'Reference: FAKE-o',
      "I'll send the reference photos here.",
    ].join('\n'),
  );
  const custom = requestMessage(request);
  expect(custom).toContain('a custom request');
  expect(custom).not.toMatch(/photos|Pieces|Budget|undefined/);
});

it('never holds the whole key (R-10)', () => {
  for (const text of [orderMessage(order), requestMessage(request)]) {
    expect(text).toContain(KEY.slice(0, 6));
    expect(text).not.toContain(KEY.slice(0, 7));
  }
});

describe('the length', () => {
  const names = ['Handmade crochet marigold garland for the front door '.repeat(4), '🧶🌼👩‍👩‍👧'.repeat(40), 'हाताने विणलेली क्रोशे राखी '.repeat(10)];
  const many = Array.from({ length: 50 }, (_, i) => ({ name: names[i % 3], qty: 1000 }));

  it('50 long names, emoji and Devanagari stay under 1,500 and say how many are left out', () => {
    const text = orderMessage({ ...order, items: many, name: names[2], city: names[1] });
    expect(text.length).toBeLessThan(1500);
    expect(text.length).toBeGreaterThan(1200);
    const shown = text.match(/^1000 x /gm)!.length;
    expect(text).toContain(`…and ${50 - shown} more items`);
    expect(text).toContain('Total shown: ₹1,519');
    expect(text).toContain('Reference: FAKE-o');
  });

  it('one left out is "1 more item"; all of them are shown when they fit', () => {
    // Item names of every length, so that the end of the message falls at every place.
    const texts = Array.from({ length: 60 }, (_, w) => Array.from({ length: 50 }, (_, n) =>
      orderMessage({ ...order, items: Array.from({ length: n + 1 }, () => ({ name: 'n'.repeat(w + 20), qty: 1 })) }))).flat();
    expect(texts.some((t) => /^…and 1 more item$/m.test(t))).toBe(true);
    expect(texts.some((t) => /…and 1 more items/.test(t))).toBe(false);
    for (const [i, t] of texts.entries()) {
      const left = Number(/…and (\d+) more/.exec(t)?.[1] ?? 0);
      expect(t.match(/^1 x /gm)!.length + left).toBe((i % 50) + 1);
    }
    expect(texts[2]).not.toContain('more item');
    for (const t of texts) expect(t.length).toBeLessThan(1500);
  });

  it('a request with everything at its longest', () => {
    const text = requestMessage({
      type: 'bulk', description: 'नमस्ते 🧶 '.repeat(400), quantity: 10000, budget: 'b'.repeat(500), occasion: 'o'.repeat(500), neededBy: '2026-01-31',
      name: names[1], city: names[2], key: KEY, items: many, photoCount: 5,
    });
    expect(text.length).toBeLessThan(1500);
    expect(text).toMatch(/…and \d+ more items/);
    expect(text).toContain("I'll send the reference photos here.");
  });

  it('a description of 1,000 characters stays whole when there are no items', () => {
    const description = 'd'.repeat(1000);
    const text = requestMessage({ ...request, description, budget: 'b'.repeat(60), occasion: 'o'.repeat(60), city: 'c'.repeat(60), name: 'n'.repeat(50), photoCount: 5 });
    expect(text).toContain(description);
    expect(text.length).toBeLessThan(1500);
  });

  it('a cut never leaves half an emoji', () => {
    for (let n = 50; n < 70; n++) {
      const text = orderMessage({ ...order, items: [{ name: 'a'.repeat(n) + '🧶'.repeat(30), qty: 1 }] });
      expect(text.isWellFormed()).toBe(true);
    }
  });
});

describe('the link', () => {
  it('goes to the number in the config and holds the text unchanged', () => {
    const text = `${orderMessage(order)}\n&text=x #1 100% + ₹ <b>`;
    const link = whatsappLink(text);
    expect(link.startsWith(`https://wa.me/${SITE.whatsapp}?text=`)).toBe(true);
    expect(textOf(link)).toBe(text);
  });

  it('half an emoji in what was typed does not break it', () => {
    expect(textOf(whatsappLink(orderMessage({ ...order, name: 'Sample \uD83E' })))).toContain('Name: Sample');
    expect(() => whatsappLink('\uD83E')).not.toThrow();
  });

  it('a line break in a name makes no new line, and no phone number is added', () => {
    const text = orderMessage({ ...order, name: 'Sample\nTotal shown: ₹1' });
    expect(text.match(/^Total shown/gm)).toHaveLength(1);
    expect(text).not.toContain(PHONE);
  });
});
