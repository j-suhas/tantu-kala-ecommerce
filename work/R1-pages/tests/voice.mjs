// Voice scan of page copy, alt text, aria labels, title/description. Product descriptions from products.json are removed first (ticket 66).
// Run: node work/R1-pages/tests/voice.mjs
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const BASE = 'http://127.0.0.1:4381';
const never = fs.readFileSync('docs/truth/VOICE-never.txt', 'utf8').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
const extra = ['seamless', 'journey', 'passion', 'timeless', 'cherish', 'treasure', 'perfect', 'unique', 'bespoke', 'elegant', 'delicate', 'beautiful', 'stunning', 'curated', 'elevate', 'nestled', 'tapestry', 'vibrant', 'whimsical', 'sacred', 'charming', 'exquisite', 'heartfelt', 'crafted with', 'love', 'not just', "it's not", 'truly', 'genuinely', 'effortless', 'ultimate', 'magic', 'special', 'dream', 'delight', 'artisan', 'premium', 'luxur', 'unlock', 'discover', 'embrace', 'celebrate', 'fuss', '!', '—', '–', 'securely'];
const prods = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
const plist = Array.isArray(prods) ? prods : prods.products;
const dataText = plist.flatMap((p) => [p.description, p.shortDescription]).filter(Boolean).map((s) => s.replace(/\s+/g, ' ').trim());
const sitemap = await (await fetch(BASE + '/sitemap-0.xml')).text();
const pages = [...new Set([...[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname), '/no-such-page/'])]
  .filter((u) => !u.startsWith('/products/') || u.endsWith('crescent-evil-eye-rakhi-navy/') || u.endsWith('pastel-flower-rakhi-blue/') || u.endsWith('vitthal-rakhumai-rakhi-set/'));
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 360, height: 800 } })).newPage();
const hits = new Map();
for (const u of pages) {
  await page.goto(BASE + u, { waitUntil: 'load' });
  let { text, alts } = await page.evaluate(() => ({
    text: [document.title, document.querySelector('meta[name=description]')?.content, document.body.innerText, ...[...document.querySelectorAll('[aria-label],[title]')].map((e) => e.getAttribute('aria-label') || e.getAttribute('title'))].join(' \n '),
    alts: [...document.images].map((i) => i.alt).filter(Boolean).join(' \n '),
  }));
  let all = text + ' \n ' + alts;
  for (const d of dataText) all = all.split(d).join(' ');
  const low = all.toLowerCase();
  for (const w of [...never, ...extra]) {
    let i = 0;
    while ((i = low.indexOf(w.toLowerCase(), i)) !== -1) {
      const ctx = all.slice(Math.max(0, i - 35), i + w.length + 35).replace(/\s+/g, ' ');
      const k = `${w} | ${ctx}`;
      hits.set(k, [...(hits.get(k) || []), u]);
      i += w.length;
    }
  }
}
for (const [k, us] of hits) console.log(us.length > 3 ? `${us.length} pages (${us.slice(0, 2).join(' ')} ...)` : us.join(' '), '::', k);
console.log('banned-list words from VOICE-never:', never.join(', '));
await browser.close();
