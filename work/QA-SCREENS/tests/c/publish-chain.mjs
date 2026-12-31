// node publish-chain.mjs <throwaway shop>: the owner changes Settings, chooses Publish; the real build pulls them from the real script.
// Leaves <shop>/uat/A (before) and <shop>/uat/B (after, also with changed products).
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { readyScript, SETUP } from '../../../../tests/gs/harness.mjs';
import { HOOK, GOOD_REPLY } from '../../../../tests/gs/publish-kit.mjs';
const T = process.argv[2]; const SITE = 'http://localhost:4581'; const PORT = 9047;
const here = new URL('.', import.meta.url).pathname.replace(/^\//, '');
const s = readyScript({ now: Date.now(), props: { ...SETUP, SITE_URL: SITE, OWNER_EMAIL: 'owner (fake)', DEPLOY_HOOK_TEST: HOOK } });
let ahead = 0; let online = '';
s.ctx.UrlFetchApp = { fetch: (url, o = {}) => {
  if (String(o.method).toLowerCase() === 'post') { console.log('  [build is started]'); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(GOOD_REPLY) }; }
  const f = online && join(online, new URL(url).pathname); const ok = f && existsSync(f);
  return { getResponseCode: () => (ok ? 200 : 404), getContentText: () => (ok ? readFileSync(f, 'utf8') : '') }; } };
const item = (name, ...answers) => { s.g.now = Date.now() + ahead; s.g.answers = answers; s.g.dialogs.length = 0; s.g.toasts.length = 0; s.g.active = null; s.ctx[name](); console.log(`\n>> ${name}\n` + [...s.g.dialogs.map((d) => d.text), ...s.g.toasts].join('\n--\n')); };
const web = createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; s.g.now = Date.now() + ahead; r.end(JSON.stringify(s.post(b))); }).listen(PORT, '127.0.0.1');
const run = (args, env = {}) => new Promise((ok) => { const c = spawn(process.execPath, args, { cwd: T, env: { ...process.env, PUBLIC_SITE_URL: SITE, PUBLIC_API_URL: `http://localhost:${PORT}/exec`, PUBLIC_ORDER_WEBHOOK_URL: `http://localhost:${PORT}/exec`, ...env }, stdio: ['ignore', 'pipe', 'pipe'] }); let t = ''; c.stdout.on('data', (d) => (t += d)); c.stderr.on('data', (d) => (t += d)); c.on('exit', (code) => ok({ code, t })); });
const build = async (name) => {
  const p = await run(['scripts/pull-site-data.mjs'], { BUILD_TOKEN: SETUP.BUILD_TOKEN, PUBLIC_BUILD_ID: name }); console.log('pull', p.code, p.t.trim().split('\n').slice(-4).join('\n'));
  if (p.code) return false;
  const v = await run(['scripts/validate-content.mjs', '--strict']); console.log('content', v.code, v.t.trim().split('\n').slice(-3).join('\n'));
  if (v.code) return false;
  const b = spawnSync(process.execPath, [join(here, 'build.mjs'), T, name, name], { encoding: 'utf8' }); console.log('build', b.status, b.status ? b.stdout.slice(-900) : ''); online = join(T, 'uat', name); return b.status === 0;
};
item('checkBeforePublish'); item('publishSite', 'YES');
console.log('Settings tab as made:', JSON.stringify(s.sheet('Settings')?.rows));
const set = (k, v) => { const rows = s.sheet('Settings').rows; const at = rows.findIndex((r) => r[0] === k); if (at < 0) rows.push([k, v, '']); else rows[at][1] = v; };
const A = { 'shipping.standard': 89, 'shipping.freeAbove': 900, 'giftWrap.fee': 30, 'giftMessage.maxLength': 500, 'cart.bulkPitchQty': 10, 'cart.quoteAboveQty': 25, 'offers.auto': '[{"minGoods":700,"percentOff":25,"label":"25% off from ₹700"}]', 'offers.codes': '[{"code":"NEWYEAR","percentOff":30,"validFrom":"2026-12-30","validUntil":"2026-12-31"},{"code":"JAN10","percentOff":10,"validFrom":"2027-01-01","validUntil":"2027-01-31"},{"code":"SHIPFREE","freeDelivery":true,"minGoods":300}]' };
for (const [k, v] of Object.entries(A)) set(k, v);
item('checkBeforePublish'); item('publishSite', 'YES'); await build('A'); item('isItLive');
const file = join(T, 'src/data/products.json'); const was = readFileSync(file, 'utf8'); const list = JSON.parse(was);
const change = { 5: { price: 300 }, 8: { price: 100 }, 10: { status: 'sold-out' }, 11: { stock: 2 }, 12: { discountPercent: 20 } };
for (const [i, c] of Object.entries(change)) Object.assign(list[i], c);
writeFileSync(file, JSON.stringify(list, null, 2) + '\n');
set('shipping.standard', 99); set('giftWrap.fee', 45); set('shipping.freeAbove', 1200); set('offers.auto', '[{"minGoods":800,"percentOff":20,"label":"20% off from ₹800"}]'); set('offers.codes', '[{"code":"JAN10","percentOff":10,"validFrom":"2027-01-01","validUntil":"2027-01-31"}]');
ahead = 11 * 60_000; item('checkBeforePublish'); item('publishSite', 'YES'); await build('B'); item('isItLive');
ahead = 30 * 60_000; // a broken setting
set('shipping.standard', '₹99'); item('publishSite', 'YES');
set('shipping.standard', 99);
writeFileSync(file, was);
console.log(s.sheet('Publish log').rows.map((r) => [String(r[0]), r[1], r[3]]), s.rows('Log').slice(-6).map((r) => Object.values(r).join(' ')));
web.close(); web.closeAllConnections();
