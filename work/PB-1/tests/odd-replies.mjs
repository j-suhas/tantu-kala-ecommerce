// Odd replies from a server on this computer. Prints results only.
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { pullSiteData, GENERATED } from '../../../scripts/pull-site-data.mjs';
import { load } from '../../../tests/contracts/load.mjs';
const T = 'FAKE-build-token-00001';
const good = () => structuredClone(load('site.export').cases[0].reply);
const J = JSON.stringify;
let handler; let hits = [];
const s = createServer((q, r) => { let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => { hits.push([q.method, q.url, b.includes(T)]); handler(q, r, hits.length); }); });
let other = []; const s2 = createServer((q, r) => { let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => { other.push([q.method, b.includes(T)]); r.end(J(good())); }); });
await new Promise((k) => s.listen(0, '127.0.0.1', k)); await new Promise((k) => s2.listen(0, '127.0.0.1', k));
const url = `http://127.0.0.1:${s.address().port}/x/exec`; const url2 = `http://127.0.0.1:${s2.address().port}/other`;
async function go(name, h, { env = {}, tryMs = 400 } = {}) {
  handler = h; hits = []; other = []; const root = mkdtempSync(join(tmpdir(), 'pb1b-')); const said = []; const t = performance.now(); let out;
  try { out = await pullSiteData({ root, env: { BUILD_TOKEN: T, PUBLIC_API_URL: url, ...env }, files: {}, tryMs, waitsMs: [1, 1], log: (l) => said.push(l) }); } catch (e) { out = `${e.constructor.name}: ${e.message.slice(0, 120)}`; }
  const f = join(root, GENERATED); const g = existsSync(f) ? readFileSync(f, 'utf8') : '';
  console.log(name.padEnd(26), '=>', out, `| ${hits.length} asked, ${Math.round(performance.now() - t)} ms | token: file ${g.includes(T)} log ${said.join().includes(T) || out.includes(T)} | other`, J(other), g ? J(JSON.parse(g).settings.offers.auto[0]?.label) : '');
  rmSync(root, { recursive: true, force: true });
}
const text = J(good());
await go('drip', (q, r) => { let i = 0; const x = setInterval(() => (r.destroyed || i >= text.length ? (clearInterval(x), r.end()) : r.write(text[i++])), 20); r.on('close', () => clearInterval(x)); });
await go('302 to other (GET)', (q, r) => { r.writeHead(302, { location: url2 }); r.end(); });
await go('307 to other', (q, r) => { r.writeHead(307, { location: url2 }); r.end(); });
await go('308 to other', (q, r) => { r.writeHead(308, { location: url2 }); r.end(); });
await go('redirect loop', (q, r) => { r.writeHead(302, { location: url }); r.end(); });
await go('60 MB of spaces', (q, r) => r.end(' '.repeat(6e7)), { tryMs: 5000 });
await go('60 MB + good', (q, r) => r.end(' '.repeat(6e7) + text), { tryMs: 5000 });
await go('gzip', (q, r) => { r.writeHead(200, { 'content-encoding': 'gzip' }); r.end(gzipSync(text)); });
await go('broken gzip', (q, r) => { r.writeHead(200, { 'content-encoding': 'gzip' }); r.end('nope'); });
await go('BOM', (q, r) => r.end('\ufeff' + text));
await go('utf-16', (q, r) => r.end(Buffer.from(text, 'utf16le')));
await go('latin1 bytes', (q, r) => { const g = good(); g.data.settings.offers.auto[0].label = 'Caf\u00e9 10% off'; r.end(Buffer.from(J(g), 'latin1')); });
await go('HTTP 500, good body', (q, r) => { r.writeHead(500); r.end(text); });
await go('404 empty', (q, r) => { r.writeHead(404); r.end(); });
await go('3rd ok', (q, r, n) => (n < 3 ? r.end('<html>') : r.end(text)));
await go('content-length lies', (q, r) => { r.writeHead(200, { 'content-length': 999999 }); r.write(text); });
await go('busy, NOT_FOUND', (q, r, n) => r.end(n < 2 ? J({ ok: false, error: { code: 'SERVER', retryable: true } }) : J({ ok: false, error: { code: 'NOT_FOUND' } })));
await go('error.retryable "true"', (q, r) => r.end(J({ ok: false, error: { code: 'SERVER', retryable: 'true' } })));
await go('deep nesting', (q, r) => r.end('['.repeat(1e6)));
await go('two replies', (q, r) => r.end(text + text));
const echo = (f) => (q, r) => { const g = good(); f(g); r.end(J(g)); };
await go('echo in version', echo((g) => (g.data.settingsVersion = T)));
await go('echo in review', echo((g) => (g.data.reviews[0].text = T)));
await go('echo in label', echo((g) => (g.data.settings.offers.auto[0].label = T)));
await go('echo as setting name', echo((g) => (g.data.settings[T] = 1)));
await go('echo as field name', echo((g) => (g.data[T] = 1)));
await go('echo in error message', (q, r) => r.end(J({ ok: false, error: { code: T, message: T } })));
const LT = 'abcdefghijklmnopqrstuvwxyzABCD'; { handler = (q, r) => { const g = good(); g.data.settings.shipping[LT] = 1; r.end(J(g)); }; const root = mkdtempSync(join(tmpdir(), 'pb1b-')); await pullSiteData({ root, env: { BUILD_TOKEN: LT, PUBLIC_API_URL: url }, files: {}, tryMs: 400, waitsMs: [1, 1], log() {} }).catch((e) => console.log('letters-only token as setting name, in message:', e.message.includes(LT))); }
for (const t of ['a b'.repeat(9), T + ' ', '"' + T + '"', T + '\u200b', '$(whoami)'.repeat(3), 'x'.repeat(65), '\u0915'.repeat(22)]) await go('token ' + J(t).slice(0, 14), (q, r) => r.end(text), { env: { BUILD_TOKEN: t } });
await go('userinfo trick', (q, r) => r.end(text), { env: { PUBLIC_API_URL: `http://127.0.0.1:x@127.0.0.1:${s2.address().port}/` } });
await go('port trick', (q, r) => r.end(text), { env: { PUBLIC_API_URL: 'http://localhost:.example/' } });
s.closeAllConnections(); s2.closeAllConnections(); s.close(); s2.close();
