// L6-1 part B: which link /pay/ takes, and what each answer of the order script brings on the screen (R-05, R-09, R-24).
import { describe, expect, it } from 'vitest';
import { load } from '../contracts/load.mjs';
import { checkReply, noReply } from '../../src/lib/api-guards';
import { FRESH, WORDS, isFresh, isOld, question, readLink, viewOf, type View } from '../../src/components/paylink/view';

const REF = 'TK-000000-FAKA';
const TOKEN = 'FAKE-pay-token-0000001';
const LINK = { ref: REF, payToken: TOKEN };
const read = (hash = '', search = '') => readLink({ hash, search });
const good = `#ref=${REF}&t=${TOKEN}`;

describe('the link', () => {
  it.each([
    ['as the script makes it', good],
    ['the other way round', `#t=${TOKEN}&ref=${REF}`],
    ['with the reference of an old order', '#ref=TK-0000-FA4E&t=' + TOKEN, { ref: 'TK-0000-FA4E', payToken: TOKEN }],
    ['with "&" and "=" written as signs', `#ref%3D${REF}%26t%3D${TOKEN}`],
    ['with the end of a sentence', `${good}.`],
    ['with a bold star and a space', `${good}*%20`],
    ['with a hidden sign in it', `#ref=${REF}\u200b&t=\u2060${TOKEN}`],
    ['with an amount and a payee of somebody else', `${good}&am=1&amount=1&pa=x@y&payee=Somebody`],
  ])('%s is taken, and nothing but reference and token', (_, hash, want: object = LINK) => expect(read(hash)).toEqual(want));

  it('its token may end in "-" or "_"', () => {
    for (const end of ['-', '_']) expect(read(`#ref=${REF}&t=${'a'.repeat(21)}${end}`)).toEqual({ ref: REF, payToken: 'a'.repeat(21) + end });
  });

  it.each([
    ['no token', `#ref=${REF}`], ['no reference', `#t=${TOKEN}`], ['a short token', `#ref=${REF}&t=FAKE`], ['a long token', `${good}x`],
    ['two references', `${good}&ref=TK-000000-NNNN`], ['two tokens', `${good}&t=${TOKEN}`], ['a reference of another form', `#ref=TK-000000-0O1I&t=${TOKEN}`],
    ['code in the reference', `#ref=<img src=x>&t=${TOKEN}`], ['empty parts', '#ref=&t='], ['a broken sign', `#ref=${REF}&t=%E0%A4%A`],
  ])('%s: damaged', (_, hash) => expect(read(hash)).toBe('damaged'));

  it('an old address with the reference in front of the "#" is damaged, also with a token', () => {
    expect(read('', `?ref=${REF}`)).toBe('damaged');
    expect(read('', `?ref=${REF}&t=${TOKEN}`)).toBe('damaged');
    expect(read(good, '?ref=TK-000000-NNNN')).toEqual(LINK); // only what stands behind the "#" counts
  });

  it.each([['nothing', '', ''], ['the skip link', '#main', ''], ['marks of an app', '', '?fbclid=abc&utm_source=x']])('%s: no link', (_, hash, search) => expect(read(hash, search)).toBe('none'));
});

describe('the answer', () => {
  const answer = (id: string) => checkReply('order.payInfo', JSON.stringify(load('order.payInfo').cases.find((c: { id: string }) => c.id === id).reply));
  it.each([
    ['unpaid order', 'pay'], ['already paid', 'paid'], ['closed', 'closed'], ['wrong token', 'invalid'], ['short token', 'invalid'], ['unknown reference', 'invalid'],
    ['too many tries', 'limit'], ['right token after too many wrong ones', 'pay'], ['try again', 'fault'], ['saved amount does not add up', 'stuck'], ['hidden field filled', 'stuck'],
  ])('"%s" of the contract: %s', (id, want) => expect(viewOf(answer(id), true)).toBe(want));
  it('has a case here for each example of the contract', () => expect(load('order.payInfo').cases).toHaveLength(11));
  it.each([['OFFLINE', 'offline'], ['TIMEOUT', 'offline'], ['BAD_REPLY', 'fault']] as const)('%s: %s', (code, want) => expect(viewOf(noReply(code), true)).toBe(want));

  it('without a whole UPI ID in the settings there is no way to pay', () => expect(viewOf(answer('unpaid order'), false)).toBe('noUpi'));

  it.each([0, -1, 1.5, '519', null, 10_000_000])('an amount of %s is not taken', (amount) => {
    const reply = checkReply('order.payInfo', JSON.stringify({ ok: true, data: { amount }, serverTime: '2026-01-01T06:30:00.000Z' }));
    expect(viewOf(reply, true)).toBe('fault');
  });
  it('a payee, a UPI ID or a link in the answer does not come through', () => {
    const data = { amount: 519, vpa: 'x@y', pa: 'x@y', payeeName: 'Somebody', link: 'upi://pay?pa=x@y' };
    const reply = checkReply('order.payInfo', JSON.stringify({ ok: true, data, serverTime: '2026-01-01T06:30:00.000Z' }));
    expect(reply).toEqual({ ok: true, data: { amount: 519 }, serverTime: '2026-01-01T06:30:00.000Z' });
  });
});

describe('how long an answer counts', () => {
  it.each([[0, true], [FRESH - 1, true], [FRESH, false], [-1, false], [NaN, false]])('%s ms old: %s', (age, want) => expect(isFresh(1_000_000, 1_000_000 + age)).toBe(want));
  it.each([[0, false], [599_999, false], [600_000, true], [10_800_000, true], [-1, true], [NaN, true]])('%s ms old, off the page: %s', (age, want) => expect(isOld(1_000_000, 1_000_000 + age)).toBe(want));
});

describe('the words', () => {
  const views = Object.keys(WORDS) as View[];
  it('every screen without the amount says what someone who has paid must do, or that there is nothing to pay', () => {
    for (const v of views.filter((v) => !['opening', 'pay', 'invalid', 'limit'].includes(v))) expect(WORDS[v].join(' '), v).toMatch(/do not pay/i);
  });
  it('a phone that dropped the page while she paid lands on "open it again": not paying twice comes first', () =>
    expect(WORDS.none[1]).toMatch(/^If you have already paid, or your app says pending, do not pay again\./));
  it('the reference goes into every message once our script knew it, and none names an order without it', () => {
    for (const v of views) expect(question(v, REF), v).toContain(REF);
    for (const v of ['opening', 'none', 'invalid', 'limit', 'offline', 'fault', 'stuck'] as View[]) expect(question(v), v).toBe('Hello, my payment link does not open. Can you help me?');
  });
});
