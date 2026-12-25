// Tries the repair of the covered Copy button (and of the moving buttons) by adding the style in the page only.
// node work/NFR-PASS/measure/try-contact.mjs
import { chromium } from '@playwright/test';
import { STATES, visit } from './scan.lib.mjs';
import { motion } from '../../../e2e/nfr-scan.mjs';

const browser = await chromium.launch();
const contact = await visit(browser, STATES.find((s) => s.name === 'contact'));
await contact.page.addStyleTag({ content: '.done { pointer-events: none; }' });
for (const text of ['100%', '200%']) {
  await contact.page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
  const covered = await contact.page.evaluate(() => {
    const b = document.getElementById('copy-email');
    b.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = b.getBoundingClientRect();
    let n = 0;
    for (let x = r.left + 6; x < r.right - 5; x += 3) for (let y = r.top + 6; y < r.bottom - 5; y += 3) if (document.elementFromPoint(x, y) !== b) n++;
    return n;
  });
  console.log(`360/${text} with the repair: points of the Copy button under something else: ${covered}`);
}
const home = await visit(browser, STATES.find((s) => s.name === 'product'));
await home.page.addStyleTag({ content: '@media (prefers-reduced-motion: reduce) { .btn { transition: none; } }' });
console.log('product with .btn still:', await motion(home.page));
await browser.close();
