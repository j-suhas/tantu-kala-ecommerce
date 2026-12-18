// Probe 2 (tk-test-device, F-3): which characters on a page fall into the latin-ext unicode-range?
// Run: node probe-chars.mjs [baseUrl]
import { chromium } from '../../../../node_modules/@playwright/test/index.mjs';
const base = process.argv[2] || 'http://127.0.0.1:4375';
const pages = ['/', '/products/pastel-rainbow-rakhi/', '/cart/', '/contact/', '/about/', '/shipping-returns/'];
// ranges copied from src/styles/fonts.css (latin file) -> a char NOT in these but in latin-ext triggers the big file
const latin = [[0x0, 0xff], [0x131, 0x131], [0x152, 0x153], [0x2bb, 0x2bc], [0x2c6, 0x2c6], [0x2da, 0x2da], [0x2dc, 0x2dc], [0x304, 0x304], [0x308, 0x308], [0x329, 0x329], [0x2000, 0x206f], [0x20ac, 0x20ac], [0x2122, 0x2122], [0x2191, 0x2191], [0x2193, 0x2193], [0x2212, 0x2212], [0x2215, 0x2215], [0xfeff, 0xfeff], [0xfffd, 0xfffd]];
const inLatin = (c) => latin.some(([a, b]) => c >= a && c <= b);
const browser = await chromium.launch();
for (const url of pages) {
  const page = await browser.newPage();
  await page.goto(base + url);
  const found = await page.evaluate((latinArr) => {
    const inL = (c) => latinArr.some(([a, b]) => c >= a && c <= b);
    const res = {};
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode;
      const el = n.parentElement;
      if (!el || ['SCRIPT', 'STYLE'].includes(el.tagName)) continue;
      if (el.checkVisibility && !el.checkVisibility()) { /* hidden: still counts for font loading only if rendered */ continue; }
      for (const ch of n.textContent) {
        const c = ch.codePointAt(0);
        if (!inL(c)) {
          const key = 'U+' + c.toString(16).toUpperCase().padStart(4, '0') + ' ' + ch;
          const fam = getComputedStyle(el).fontFamily.split(',')[0];
          (res[key] ||= new Set()).add(`${fam} <${el.tagName.toLowerCase()}> ${(n.textContent.trim().slice(0, 40))}`);
        }
      }
    }
    return Object.fromEntries(Object.entries(res).map(([k, v]) => [k, [...v].slice(0, 4)]));
  }, latin);
  console.log(url, JSON.stringify(found, null, 1));
  await page.close();
}
await browser.close();
