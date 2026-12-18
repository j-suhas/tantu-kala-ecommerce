// Clip the new "Filter bar, sort and empty results" section of patterns.html at 360. Run: node look-pat.mjs <pw-dir> <outdir>
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const pw = await import(pathToFileURL(path.join(process.argv[2], 'index.mjs')).href);
const chromium = pw.chromium || pw.default.chromium;
let browser;
try { browser = await chromium.launch(); } catch { browser = await chromium.launch({ channel: 'msedge' }); }
const ctx = await browser.newContext({ viewport: { width: 360, height: 900 } });
const page = await ctx.newPage();
await page.goto(pathToFileURL(path.resolve('docs/design/mockups/patterns.html')).href);
const r = await page.evaluate(() => { const h = [...document.querySelectorAll('h2')].find((e) => /Filter bar/i.test(e.textContent)); if (!h) return null; const sec = h.closest('section') || h.parentElement; const b = sec.getBoundingClientRect(); return { y: Math.round(b.top + scrollY), h: Math.round(b.height), title: h.textContent }; });
console.log(JSON.stringify(r));
if (r) await page.screenshot({ path: `${process.argv[3]}/patterns-filter-360.png`, fullPage: true, clip: { x: 0, y: r.y, width: 360, height: Math.min(r.h, 1800) } });
await browser.close();
