import { createScript, during, probe, rng, rowsOf, seed, shop, order, claim, ask, lastLog, at, HOUR, NOON, MINUTE } from './kit.mjs';
const { ctx } = createScript();
const show = (t) => JSON.stringify(t);
console.log('--- text that reaches the email');
const P = '90000', Q = '00001';
for (const [n, t] of Object.entries({
  comma: `${P}, ${Q}`, endash: `${P}\u2013${Q}`, nbhyphen: `${P}\u2011${Q}`, zwj: `${P}\u200d${Q}`, zwnj: `${P}\u200c${Q}`, slash: `${P}/${Q}`, plus: `${P}+${Q}`, colon: `Ph:${P}:${Q}`, star: `${P}*${Q}`, middot: `${P}\u00b7${Q}`,
  nbsp: `${P}\u00a0${Q}`, full: [...(P + Q)].map((c) => String.fromCharCode(0xff10 + +c)).join(''), deva: [...(P + Q)].map((c) => String.fromCharCode(0x966 + +c)).join(' '),
  circled: '\u2468' + '\u24ea'.repeat(8) + '\u2460', words: 'nine zero zero', mark: `${P}\u0301${Q}`, keycap: [...(P + Q)].map((c) => c + '\ufe0f\u20e3').join(''), vs16: `${P}\ufe0f${Q}`,
  mailFull: 'a.b\uff20example.com', mailSmall: 'a\ufe6bexample.com', mailAt: 'a.b (at) example.com', refSpace: 'TK 260101 ZZZZ', refDash: 'TK\u2011260101-ZZZZ', refV1: 'TK-0101-ABCD',
  addr: 'Flat 12, 77 Zebra Street, Pune 411038', bharat: 'evil.\u092d\u093e\u0930\u0924', bharatHttp: 'http://evil.\u092d\u093e\u0930\u0924/x', zwdot: 'evil.\u200dcom', leader: 'evil\u2024com', softmail: 'mailto:x', tel: 'tel:+9190000', upi: 'upi:pay?pa=x&am=1', ip: '1.2.3.4/pay', colonb: 'https:\\\\evil.example', punct: 'evil.x-y.io', digitdom: 'evil.1a', zwsp:'evil.\u200bcom', wj:'evil\u2060.com', bidi:'\u2067\u202eabc\u2069', khmer:'a\u17b4\u17b5b', music:'a\u{1d159}b', zalgo:'a'+'\u0301'.repeat(70), surrogate:'a\ud800b', tagc:'a\u{e0041}b', nel:'a\u0085b', vt:'a\u000bb', interl:'a\ufff9b\ufffac\ufffb',
})) console.log(n.padEnd(11), show(ctx.mailText_(t, 60)));
