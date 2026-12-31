// The steps of GO-LIVE-SHEET.md in order, in a new empty Sheet with the live set-up and made-up old orders. Prints each window.
import { liveScript, oldTab, old, formula, contents } from '../../../../tests/gs/old-kit.mjs';
import { readyScript } from '../../../../tests/gs/harness.mjs';
const s = liveScript(); s.g.now = Date.parse('2027-01-03T10:00:00+05:30'); s.g.timeZone = 'Asia/Kolkata';
// formulas are asked of the old tab only
const { SpreadsheetApp } = s.ctx; const book = SpreadsheetApp.getActiveSpreadsheet;
s.ctx.SpreadsheetApp = { ...SpreadsheetApp, getActiveSpreadsheet: () => { const b = book(); return { ...b, getSheetByName: (n) => { const t = b.getSheetByName(n); return t && n === 'Old orders' ? { ...t, getRange: (r, c, nr = 1, nc = 1) => Object.assign(t.getRange(r, c, nr, nc), { getFormulas: () => Array.from({ length: nr }, () => Array(nc).fill('')) }) } : t; } }; } };
const go = (item, ...answers) => { s.g.answers = answers; s.g.dialogs.length = 0; s.g.toasts.length = 0; s.g.canAsk = true; let e = ''; try { s.ctx[item](); } catch (x) { e = 'ERROR ' + x.message; } console.log(`\n>> ${item} ${answers}\n` + [...s.g.dialogs.map((d) => d.text), ...s.g.toasts.map((t) => `(small) ${t}`), e].filter(Boolean).join('\n--\n')); };
go('makeLiveTabs', 'YES'); console.log('tabs', s.g.sheets.map((t) => t.name + (t.hidden ? '(hidden)' : '')).join(', '));
oldTab(s, [old(1, { Status: 'DELIVERED' }), old(2, { Timestamp: '31 Dec 2026, 11:58 PM', 'Order Ref': 'TK-3112-C3D4' }), old(3, { Status: 'CLAIMED PAID', Timestamp: '01 Jan 2027, 12:03 AM', 'Order Ref': 'TK-0101-0A0B' }), old(4, { Status: 'waiting' }), old(5, { 'To Pay (client)': 399 }), old(6, { Status: 'VERIFIED' })]);
go('tryOldOrders'); go('bringInOldOrders', 'YES'); go('bringInOldOrders', 'YES');
console.log(s.rows('Orders').map((r) => [r.ref, r.createdAt.toISOString?.() ?? r.createdAt, r.total, r.delivery, r.status, r.channel, r.phone].join(' ')).join('\n'));
go('setUpDailyJobs'); go('openOrders'); go('checkBeforePublish');
s.g.now += 86_400_000; s.g.mail.length = 0; s.ctx.dailyJob(); s.ctx.nightlyJob(); console.log(s.g.mail.map((m) => m[1] + '\n' + m[2]).join('\n====\n')); console.log(s.rows('Log').map((r) => Object.values(r).slice(1).join(' ')).join('\n'));
console.log(s.ctx.doGet().text);
