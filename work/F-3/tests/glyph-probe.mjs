// Which characters on a page fall outside the latin unicode-range (so trigger latin-ext or a system fallback)?
import { chromium } from 'playwright';
const latin = [[0,0xFF],[0x131,0x131],[0x152,0x153],[0x2BB,0x2BC],[0x2C6,0x2C6],[0x2DA,0x2DA],[0x2DC,0x2DC],[0x304,0x304],[0x308,0x308],[0x329,0x329],[0x2000,0x206F],[0x20AC,0x20AC],[0x2122,0x2122],[0x2191,0x2191],[0x2193,0x2193],[0x2212,0x2212],[0x2215,0x2215],[0xFEFF,0xFEFF],[0xFFFD,0xFFFD]];
const inL = (c) => latin.some(([a, b]) => c >= a && c <= b);
const b = await chromium.launch();
const p = await b.newPage();
for (const u of ['/', '/products/moti-bracelet-rakhi-terracotta/', '/cart/', '/about/', '/contact/']) {
  await p.goto('http://localhost:4381' + u, { waitUntil: 'networkidle' });
  const r = await p.evaluate(() => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) { const el = n.parentElement; if (['SCRIPT', 'STYLE'].includes(el.tagName)) continue; const ff = getComputedStyle(el).fontFamily.split(',')[0]; out.push([ff, n.textContent, el.tagName]); }
    return out;
  });
  const hit = {};
  for (const [ff, t] of r) for (const ch of t) { const c = ch.codePointAt(0); if (!inL(c)) { const k = ff + ' U+' + c.toString(16).toUpperCase() + ' ' + ch; hit[k] = (hit[k] || 0) + 1; } }
  console.log(u, JSON.stringify(hit));
}
await b.close();
