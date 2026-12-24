// Runs one hostile act at every single Google call of an order and of a claim, and compares three stories:
// the Sheet, the reply, the email. Prints each kind of disagreement once, with the calls where it happens.
import { probe, rowsOf, seed, shop, order, claim, ask, lastLog, at, HOUR, MINUTE } from './kit.mjs';
const found = new Map();
const tell = (what, where) => found.set(what, [...(found.get(what) ?? []), where]);
const orders = (s) => s.rows('Orders').filter((r) => r.ref);
const insertCol = (name) => (s) => { const r = rowsOf(s); const i = r[0].indexOf(name); s.sheet('Orders').maxCols++; r.forEach((x) => { while (x.length < i) x.push(''); x.splice(i, 0, ''); }); };
const indexOfRef = (s, ref) => rowsOf(s).findIndex((r) => r[0] === ref);
const flushIf = (f) => (s, ref) => f(s, ref);

/* An order, with an act in the middle. */
const actsOnOrder = {
  'the same order 5 times': (s) => { for (let i = 0; i < 5; i++) s.post(order(1)); },
  'the same order, then its claim': (s) => { const r = s.post(order(1)); if (r.ok) s.post(ask(r.data.ref, r.data.claimToken)); },
  'claim of another order': (s) => claim(s, 'TK-000000-FAKA'),
  'another order': (s) => s.post(order(2)),
  'sort': (s) => { const r = rowsOf(s); r.splice(1, r.length - 1, ...r.slice(1).reverse()); },
  'delete first row': (s) => rowsOf(s).splice(1, 1),
  'header renamed': (s) => { rowsOf(s)[0][11] = 'Town'; },
  'column before total': insertCol('total'),
  'column before statusAt': insertCol('statusAt'),
  'copy the last row': (s) => rowsOf(s).push([...rowsOf(s).at(-1)]),
  'quota gone': (s) => { s.g.quota = 0; },
  'address emptied': (s) => { s.g.props.OWNER_EMAIL = ''; },
};
for (const [what, act] of Object.entries(actsOnOrder)) {
  const make = () => { const s = shop(); seed(s, 'TK-000000-FAKA'); seed(s, 'TK-000000-FAKB', { status: 'Paid' }); return s; };
  const dry = make(); const total = probe(dry); dry.post(order(1));
  for (let k = 1; k <= total.n; k++) for (const when of ['before', 'after']) {
    const s = make(); const p = probe(s); const where = `${when} ${k} ${total.calls[k - 1]}`;
    p.hook = (c) => { if (c.n !== k || c.when !== when) return; p.hook = null; act(s); };
    let reply; try { reply = s.post(order(1)); } catch (e) { tell(`${what}: THROW ${e.message}`, where); continue; }
    const mine = orders(s).filter((r) => r.key === order(1).key);
    const mails = s.g.mail.filter((m) => reply.ok && m[1].includes(reply.data.ref));
    const word = lastLog(s)?.error;
    if (reply.ok && mine.length !== 1) tell(`${what}: ok, rows with the key: ${mine.length}`, where);
    if (reply.ok && mine[0] && (mine[0].ref !== reply.data.ref || mine[0].total !== reply.data.total)) tell(`${what}: reply and row differ: ${reply.data.total} / ${mine[0].total}`, where);
    if (reply.ok && mails.length !== 1) tell(`${what}: ok, ${mails.length} emails, check ${JSON.stringify(mine[0]?.check)}, log ${word}`, where);
    if (reply.ok && mine[0] && mine[0].status !== reply.data.status && what !== 'the same order, then its claim') tell(`${what}: reply ${reply.data.status} row ${JSON.stringify(mine[0].status)}`, where);
    if (!reply.ok && mine.length) tell(`${what}: refused ${reply.error.code}/${reply.error.retryable} ${word} but saved, mails ${s.g.mail.length}`, where);
    if (!reply.ok && s.g.mail.length > mine.length + (what === 'another order' ? 1 : 0)) tell(`${what}: refused, but email`, where);
    if (new Set(s.g.mail.map((m) => m[1])).size !== s.g.mail.length) tell(`${what}: two emails for one order`, where);
    for (const m of s.g.mail) if (!orders(s).some((r) => m[1].includes(r.ref)) ) tell(`${what}: email without a row`, where);
  }
}
/* A claim, with an act in the middle. */
const ME = 'TK-000000-FAKA';
const actsOnClaim = {
  'claim again 5 times': (s) => { for (let i = 0; i < 5; i++) claim(s, ME); },
  'claim of the next order': (s) => claim(s, 'TK-000000-FAKC'),
  'sort': (s) => { const r = rowsOf(s); r.splice(1, r.length - 1, ...r.slice(1).reverse()); },
  'my row deleted': (s) => rowsOf(s).splice(indexOfRef(s, ME), 1),
  'my row deleted, seen': (s) => { rowsOf(s).splice(indexOfRef(s, ME), 1); s.ctx.SpreadsheetApp.flush(); },
  'my row cut to the end': (s) => { const r = rowsOf(s); r.push(...r.splice(indexOfRef(s, ME), 1)); },
  'first row deleted': (s) => rowsOf(s).splice(1, 1),
  'my row copied below': (s) => { const i = indexOfRef(s, ME); rowsOf(s).splice(i, 0, [...rowsOf(s)[i]]); },
  'row above': (s) => rowsOf(s).splice(1, 0, ['OWN-1']),
  'column before status': insertCol('status'), 'column before statusAt': insertCol('statusAt'), 'column before claimedAt': insertCol('claimedAt'),
  'header renamed': (s) => { rowsOf(s)[0][11] = 'Town'; },
  'owner: Paid': (s) => { rowsOf(s)[indexOfRef(s, ME)][22] = 'Paid'; },
  'owner: Cancelled': (s) => { rowsOf(s)[indexOfRef(s, ME)][22] = 'Cancelled'; },
  'owner: Cancelled with a later time': (s) => { s.g.now += 1000; const r = rowsOf(s)[indexOfRef(s, ME)]; r[22] = 'Cancelled'; r[23] = s.date(new Date(s.g.now).toISOString()); },
  'an order comes in': (s) => s.post(order(3)),
};
for (const status of ['Placed', 'Expired']) for (const [what, act] of Object.entries(actsOnClaim)) {
  const make = () => { const s = shop(); seed(s, 'TK-000000-FAKD', { status: 'Shipped' }); seed(s, 'TK-000000-FAKB'); seed(s, ME, { status }); seed(s, 'TK-000000-FAKC', { status: 'Paid' }); return s; };
  const dry = make(); const total = probe(dry); claim(dry, ME);
  for (let k = 1; k <= total.n; k++) for (const when of ['before', 'after']) {
    const s = make(); const token = s.ctx.token_('claim', ME, ''); const p = probe(s); const where = `${when} ${k} ${total.calls[k - 1]}`;
    let done = false;
    p.hook = (c) => { if (c.n !== k || c.when !== when) return; p.hook = null; done = true; act(s); };
    let reply; try { reply = s.post(ask(ME, token)); } catch (e) { tell(`${status}, ${what}: THROW ${e.message}`, where); continue; }
    const word = s.rows('Log').filter((r) => r.action === 'order.claimPaid').at(-1)?.error;
    const said = reply.ok ? reply.data.status : `${reply.error.code}/${reply.error.retryable}`;
    const same = { 'TK-000000-FAKD': 'Shipped', 'TK-000000-FAKB': 'Placed', 'TK-000000-FAKC': 'Paid' };
    const hurt = orders(s).filter((r) => same[r.ref] && !what.startsWith('column') && (r.status !== same[r.ref] || r.claimedAt)).map((r) => `${r.ref.slice(-1)} ${same[r.ref]}->${r.status}`);
    if (hurt.length) tell(`${status}, ${what}: OTHER ORDER HURT ${hurt} reply ${said} log '${word}'`, where);
    const mine = orders(s).filter((r) => r.ref === ME);
    if (reply.ok && !mine.length) tell(`${status}, ${what}: reply ${said}, no row, log '${word}'`, where);
    if (reply.ok && mine.length && mine.some((r) => r.status !== reply.data.status)) tell(`${status}, ${what}: reply ${said}, row ${mine.map((r) => JSON.stringify(r.status))}, log '${word}'`, where);
    if (reply.ok && status === 'Expired' && mine.length && !mine.some((r) => r.claimedAt)) tell(`${status}, ${what}: ok without claimedAt`, where);
    if (!reply.ok && mine.some((r) => r.claimedAt)) tell(`${status}, ${what}: reply ${said} ${word}, but written`, where);
  }
}
for (const [w, at] of found) console.log(`${w}\n     ${at.length}x: ${at.slice(0, 4).join(' | ')}`);
