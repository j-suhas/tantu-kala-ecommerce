// Built pages next to the approved mockups, 390 and 1280 px. Run after `npm run build`:
//   node work/R1-PARITY/shots.mjs <output folder> [page ...]
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
const out = resolve(process.argv[2]); await mkdir(out, { recursive: true });
const PAGES = {
  home: ['/', 'homepage'], shop: ['/shop/', 'catalog-nav'], pdp: ['/products/evil-eye-flower-rakhi-blue/', 'product-detail'],
  cart: ['/cart/', 'cart-checkout'], contact: ['/contact/', 'contact'], about: ['/about/', 'about'], 404: ['/404.html', '404'],
};
const want = process.argv.slice(3); const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const srv = http.createServer(async (q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(join('dist', p)); r.setHeader('content-type', T[extname(p)] ?? 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); }
}).listen(0); const base = `http://localhost:${srv.address().port}`;
const b = await chromium.launch();
await Promise.all([390, 1280].map(async (w) => {
  const c = await b.newContext({ viewport: { width: w, height: 844 }, reducedMotion: 'reduce' });
  const pg = await c.newPage();
  await pg.goto(base + '/products/evil-eye-flower-rakhi-blue/'); await pg.click('#add-btn');
  for (const [n, [url, mock]] of Object.entries(PAGES)) {
    if (want.length && !want.includes(n)) continue;
    const imgs = [];
    for (const u of [base + url, pathToFileURL(`docs/design/mockups/${mock}.html`).href]) {
      await pg.goto(u);
      await pg.evaluate(async () => { document.querySelectorAll('img').forEach((i) => (i.loading = 'eager')); await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); await document.fonts.ready; });
      await pg.waitForTimeout(300); imgs.push(await pg.screenshot({ fullPage: true }));
    }
    const m = await Promise.all(imgs.map((i) => sharp(i).metadata()));
    const H = Math.max(m[0].height, m[1].height);
    const j = await sharp({ create: { width: w * 2 + 40, height: H, channels: 3, background: '#888' } }).composite([{ input: imgs[0], left: 0, top: 0 }, { input: imgs[1], left: w + 40, top: 0 }]).png().toBuffer();
    await sharp(j).resize({ width: w === 390 ? 820 : 1500 }).extract({ left: 0, top: 0, width: w === 390 ? 820 : 1500, height: Math.min(w === 390 ? H : Math.floor(H * 1500 / 2600), 4000) }).jpeg({ quality: 72 }).toFile(join(out, `${n}-${w}.jpg`));
  }
}));
await b.close(); srv.close();
