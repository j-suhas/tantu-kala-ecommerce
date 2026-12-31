// Looks closer at what scan.mjs found: the Copy button of /contact/, the "Copied" word over it, the QR code of the
// pay screen, and pictures of the words that are wider than their box.
// node work/NFR-PASS/measure/probe.mjs <folder for pictures>
import { chromium } from '@playwright/test';
import { STATES, visit } from './scan.lib.mjs';
import { contrast, misfits, smallTargets, unseenFocus } from '../../../e2e/nfr-scan.mjs';

const out = process.argv[2];
const browser = await chromium.launch();
const state = (name) => STATES.find((s) => s.name === name);

{
  const { context, page } = await visit(browser, state('contact'));
  for (const [width, text] of [[320, '100%'], [360, '100%'], [412, '100%'], [320, '130%'], [360, '150%'], [320, '200%'], [360, '200%']]) {
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
    const at = await page.evaluate(() => {
      const b = document.getElementById('copy-email');
      b.scrollIntoView({ block: 'center', behavior: 'instant' });
      const r = b.getBoundingClientRect();
      let covered = 0;
      let all = 0;
      for (let x = r.left + 2; x < r.right - 1; x += 3) for (let y = r.top + 2; y < r.bottom - 1; y += 3) (all++, document.elementFromPoint(x, y) !== b && covered++);
      return { covered: Math.round((100 * covered) / all), centre: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.id };
    });
    console.log(`copy button ${width}/${text}: ${at.covered}% of it is under something else, a tap in the middle hits #${at.centre}`);
    if (text === '200%' && width === 360) {
      const tapped = await page.locator('#copy-email').tap({ timeout: 3000 }).then(() => 'tap reaches the button', (e) => `tap fails: ${e.message.split('\n').find((l) => l.includes('intercepts'))?.trim().slice(0, 120)}`);
      console.log(tapped);
      await page.screenshot({ path: `${out}/contact-360-200.png` });
    }
  }
  await context.close();
}
for (const [name, width, pick] of [['festival raksha bandhan', 320, 'h1'], ['terms', 360, 'p'], ['shipping and returns', 390, 'p']]) {
  const { context, page } = await visit(browser, state(name));
  await page.setViewportSize({ width, height: 800 });
  const text = name === 'shipping and returns' ? '100%' : '200%';
  await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
  const spill = await page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1).map((e) => {
    const range = document.createRange();
    range.selectNodeContents(e);
    const right = Math.max(...[...range.getClientRects()].map((r) => r.right));
    e.scrollIntoView({ block: 'start', behavior: 'instant' });
    return { words: e.textContent.trim().slice(0, 40), textEndsAt: Math.round(right), screen: document.documentElement.clientWidth };
  }), pick);
  console.log(name, `${width}/${text}`, JSON.stringify(spill));
  await page.screenshot({ path: `${out}/${name.split(' ')[0]}-${width}.png` });
  await context.close();
}
{
  const { context, page } = await visit(browser, state('pay screen, code shown'));
  console.log('pay screen with code: contrast', await contrast(page), 'under 44', await smallTargets(page, 44));
  for (const [width, text] of [[320, '100%'], [360, '100%'], [430, '100%'], [320, '200%']]) {
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
    console.log(`  fit ${width}/${text}`, await misfits(page));
  }
  await page.evaluate(() => (document.documentElement.style.fontSize = ''));
  console.log('  focus', await unseenFocus(page));
  await context.close();
}
for (const name of ['home', 'shop, filters open', 'cart, 3 pieces', 'pay screen']) {
  const { context, page } = await visit(browser, state(name), { scheme: 'dark' });
  console.log(`dark phone, ${name}: contrast`, await contrast(page));
  await context.close();
}
await browser.close();
