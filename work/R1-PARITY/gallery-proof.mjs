// Proof for review item 3: no product has two photos yet, so this builds one with throwaway data and measures it.
//   node work/R1-PARITY/gallery-proof.mjs
// It edits products.json and site.mjs for the build and puts both back, even when a check fails.
import http from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
const DATA = 'src/data/products.json', CONF = 'src/config/site.mjs';
const keep = { [DATA]: readFileSync(DATA), [CONF]: readFileSync(CONF) };
const SLUG = 'evil-eye-flower-rakhi-blue';
let bad = 0; const check = (name, ok, got) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${got}`); };
try {
  const d = JSON.parse(keep[DATA]); const p = d.find((x) => x.slug === SLUG);
  p.images = ['butterfly-rakhi-sky-blue.jpg', 'pearl-shell-rakhi.jpg']; p.size = 'TEST size';
  writeFileSync(DATA, JSON.stringify(d, null, 2));
  writeFileSync(CONF, keep[CONF].toString().replace('showOwnerMarkers: true', 'showOwnerMarkers: false'));
  execSync('npm run build', { stdio: 'pipe' });
} finally { for (const [f, b] of Object.entries(keep)) writeFileSync(f, b); }
const pages = (await readdir('dist', { recursive: true })).filter((f) => f.endsWith('.html'));
const marked = []; for (const f of pages) if ((await readFile(join('dist', f), 'utf8')).includes('[OWNER')) marked.push(f);
check(`markers off hides them on ${pages.length} pages`, marked.length === 0, marked.join(', ') || 'none left');
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript' };
const srv = http.createServer(async (q, r) => {
  let u = q.url.split('?')[0]; if (u.endsWith('/')) u += 'index.html';
  try { const b = await readFile(join('dist', u)); r.setHeader('content-type', types[u.split('.').pop()] ?? 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const b = await chromium.launch();
for (const js of [true, false]) {
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: js })).newPage();
  await pg.goto(`http://localhost:${srv.address().port}/products/${SLUG}/`);
  const tag = js ? 'script on' : 'script off';
  check(`thumbnails (${tag})`, (await pg.locator('.thumbs a').count()) === 3, await pg.locator('.thumbs a').count());
  const t = await pg.locator('.thumbs a').nth(1).boundingBox();
  check(`thumbnail is at least 44 px (${tag})`, t.width >= 44 && t.height >= 44, `${t.width} x ${t.height}`);
  if (js) await pg.screenshot({ path: 'work/R1-PARITY/gallery-three-photos-390.jpg', type: 'jpeg', quality: 70 });
  await pg.locator('.thumbs a').nth(1).click(); await pg.waitForTimeout(700);
  const strip = await pg.locator('#gallery').boundingBox(); const cap = pg.locator('#gallery .count').nth(1); const c = await cap.boundingBox();
  check(`tapping photo 2 shows its line (${tag})`, Math.abs(c.x - strip.x) < 2, `${await cap.innerText()} | offset ${Math.round(c.x - strip.x)} px`);
}
await b.close(); srv.close();
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exitCode = bad ? 1 : 0;
