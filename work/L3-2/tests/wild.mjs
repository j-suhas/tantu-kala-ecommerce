// Wildcard rounds. Seed L3-2-breaker. Round 1: a fault or an ended run plus an act of somebody else, at random
// calls. Round 2: random hostile texts through doPost, and the largest order.
import { probe, rowsOf, seed, shop, order, claim, ask, lastLog, rng, MINUTE, PHONE } from './kit.mjs';
const SEED = 'L3-2-breaker';
const r = rng(SEED); const pick = (a) => a[Math.floor(r() * a.length)];
const found = new Map(); const tell = (w, at) => found.set(w, [...(found.get(w) ?? []), at]);
const orders = (s) => s.rows('Orders').filter((x) => x.ref);
const ended = () => { throw new Error('ended'); };
const N = 6000;
const acts = {
  none: () => {}, same: (s) => s.post(order(1)), other: (s) => s.post(order(2)),
  sameClaim: (s) => { const x = s.post(order(1)); if (x.ok) s.post(ask(x.data.ref, x.data.claimToken)); },
  sort: (s) => { const o = rowsOf(s); o.splice(1, o.length - 1, ...o.slice(1).reverse()); },
  del: (s) => rowsOf(s).splice(1, 1), claimA: (s) => claim(s, 'TK-000000-FAKA'),
};
let silent = 0, saved = 0; const silentAt = new Map();
for (let i = 0; i < N; i++) {
  const s = shop(); seed(s, 'TK-000000-FAKA'); seed(s, 'TK-000000-FAKB', { status: 'Paid' });
  const kF = 1 + Math.floor(r() * 125), kA = 1 + Math.floor(r() * 125), mode = pick(['fail', 'kill', 'fail2']), when = pick(['before', 'after']), what = pick(Object.keys(acts));
  const p = probe(s); let acted = false, faulted = 0, dead = false; let at = '';
  const label = `#${i} ${mode} ${when} ${kF}, ${what} at ${kA}`;
  p.hook = (c) => {
    if (dead) ended();
    if (!acted && c.n >= kA && c.when === 'before') { acted = true; const h = p.hook; p.hook = null; const n = p.n; acts[what](s); p.n = n; p.hook = h; }
    if (c.when === when && c.n >= kF && (faulted === 0 || (mode === 'fail2' && faulted === 1))) { faulted++; at ||= c.name; if (mode === 'kill') dead = true; ended(); }
  };
  let reply; try { reply = s.post(order(1)); } catch (e) { tell(`THROW ${e.message}`, label); continue; }
  p.hook = null; s.g.locked = false;
  const key = order(1).key; let mine = orders(s).filter((x) => x.key === key);
  if (reply.ok && !mine.length) tell(`ok without a saved order (${mode}, ${what})`, label + ' ' + at);
  if (reply.ok && mine.length && (mine[0].ref !== reply.data.ref || mine[0].total !== reply.data.total)) tell(`reply is another order (${mode}, ${what})`, label);
  for (const m of s.g.mail) { const o = orders(s).find((x) => m[1].includes(x.ref)); if (!o) tell(`email without order (${mode}, ${what})`, label + ' ' + at); else if (!m[2].includes(`Total: \u20b9${o.total}\n`)) tell('email total differs', label); }
  s.g.now += MINUTE; s.clearCache();
  const again = s.post(order(1)); mine = orders(s).filter((x) => x.key === key);
  if (!again.ok) tell(`retry refused ${again.error.code} ${lastLog(s).error} (${mode}, ${what})`, label);
  if (mine.length !== 1) tell(`${mine.length} rows after the retry (${mode}, ${what})`, label);
  const mails = s.g.mail.filter((m) => mine[0] && m[1].includes(mine[0].ref)).length;
  if (mails > 1) tell(`${mails} emails (${mode}, ${what})`, label);
  saved++;
  if (mails === 0 && mine[0]?.check === '') { silent++; const kn = `${mode}, ${what}: no email, no mark`; silentAt.set(kn, [...(silentAt.get(kn) ?? []), `${label} ${at}`]); }
}
console.log(`round 1, seed ${SEED}: ${N} runs, saved ${saved}, silent ${silent}`);
for (const [w, a] of [...found, ...silentAt]) console.log(`${w}\n   ${a.length}x ${a.slice(0, 3).join(' | ')}`);

// Round 2
const bits = ['\n', '\r\n', '\u2028', '\u0085', '\u202e', '\u2067', '\u200b', '\u200d', '\t', ' '.repeat(9), 'Total: \u20b91', 'Paid', 'http://evil.example', 'www.evil.example', '\uff0e', '.com', '@', PHONE, 'TK-260101-ABCD', '=1+1', '\u{1f600}', '\u0301', '\ud800', '$&', '$1', '$`', '&lt;b&gt;', '<b>', '%0a', '\\n', 'Bcc: x', '"', "'", '\u092a\u0941\u0923\u0947', '\u0000', ',', '..', ':', '//'];
let ok = 0;
for (let i = 0; i < 3000; i++) {
  const s = shop();
  const city = Array.from({ length: 1 + Math.floor(r() * 6) }, () => pick(bits)).join(pick(['', ' ', 'a']));
  const initials = Array.from({ length: 1 + Math.floor(r() * 3) }, () => pick(bits)).join('');
  const m = order(1, (p) => { p.customer.city = city; p.items[0].personalisation.initials = initials; });
  const reply = s.post(m); if (!reply.ok) continue; ok++;
  const [to, subject, body] = s.g.mail[0] ?? [];
  const t = JSON.stringify([city, initials]);
  if (!body) { tell('no email', t); continue; }
  if (subject !== `New order ${reply.data.ref}, \u20b9519`) tell('subject', t);
  if (body.split('\n').length < 20 || body.split('\n').length > 24 || (body.match(/^Total: /gm) ?? []).length !== 1 || !/^City: /m.test(body)) tell('lines', t);
  const rest = body.replace(/https:\/\/sheet\.example\/fake-test-sheet-id/, '');
  if (/:\/\/|[.\u3002\uff0e\uff61]\p{L}{2}/u.test(rest)) tell('link', t);
  if (rest.replace(reply.data.ref, '').match(new RegExp(`${PHONE}|@|TK-\\d{6}`))) tell('personal', t);
  if (/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069]/.test(body)) tell('control sign', t);
}
console.log(`round 2: ${ok} of 3000 accepted`);
for (const [w, a] of found) if (/^(no email|subject|lines|link|personal|control)/.test(w)) console.log(`${w}\n   ${a.length}x ${a.slice(0, 3).join(' | ')}`);
