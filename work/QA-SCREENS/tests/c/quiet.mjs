// What the owner is NOT told: a declined request whose order can still be paid, a paid order without an address, two paid orders of one request.
import { readyScript, SETUP, NOON, HOUR } from '../../../../tests/gs/harness.mjs';
const DAY = 24 * HOUR;
const s = readyScript({ props: { ...SETUP, OWNER_EMAIL: 'owner (fake)' } });
const go = (item, tab, key, ...answers) => { if (tab) s.g.active = { tab, row: s.sheet(tab).rows.findIndex((r) => r[0] === key) + 1 }; s.g.answers = answers; s.g.dialogs.length = 0; s.ctx[item](); return s.g.dialogs.at(-1)?.text; };
const seed = (n) => s.seed('Requests', { id: `RQ-260101-AAA${n}`, key: `k${n}`, type: 'custom', createdAt: new Date(NOON), name: 'Sample Customer', phone: `+91900000000${n}`, quantity: 1, description: 'x', photoCount: 0, status: 'New' });
const edit = (tab, key, v) => s.edit(tab, s.sheet(tab).rows.findIndex((r) => r[0] === key) + 1, 'status', [[v]]);
const morning = () => { s.g.now += DAY; s.g.props.LAST_BACKUP = new Date(s.g.now).toISOString(); s.g.mail.length = 0; s.ctx.dailyJob(); return s.g.mail.map((m) => m[2]).join('\n') || '(no email)'; };
[2, 3, 4].forEach(seed);
go('quoteRequest', 'Requests', 'RQ-260101-AAA2', '1000', '50', 'YES'); const a = s.rows('Orders').at(-1).ref;
edit('Requests', 'RQ-260101-AAA2', 'Declined'); console.log('1. declined in Requests. Windows and small messages after the edit:', s.g.toasts.slice(-1)); console.log(morning()); console.log(s.rows('Orders')[0].status, s.rows('Requests')[0].status, '| link:', go('makePaymentLink', 'Orders', a)?.slice(0, 160));
console.log('  the customer pays:', go('markPaid', 'Orders', a, '600112345678'), s.rows('Requests')[0].status);
go('quoteRequest', 'Requests', 'RQ-260101-AAA3', '1000', '50', 'YES'); const b = s.rows('Orders').at(-1).ref; go('quoteRequest', 'Requests', 'RQ-260101-AAA3', '1200', '50', 'YES'); const c = s.rows('Orders').at(-1).ref;
console.log('2.', go('markPaid', 'Orders', c, '600112345679')); console.log('   the replaced one too:', go('markPaid', 'Orders', b, '600112345680')); console.log(s.rows('Orders').map((o) => [o.ref, o.status, o.total, o.key].join(' ')));
console.log('3. next mornings, three paid orders, none with an address:'); console.log(morning()); console.log(morning()); console.log(go('markShipped', 'Orders', a, '1', 'EA123456789IN'));
