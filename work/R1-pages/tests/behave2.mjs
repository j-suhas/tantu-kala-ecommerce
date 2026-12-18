// Device tester: Back/Forward settle check, keyboard-only use of the filter. Usage: node behave2.mjs <baseURL>
import { chromium, devices } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4375';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 }, hasTouch: false, isMobile: false });
const page = await ctx.newPage();
const log = console.log;
const ready = () => page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
const snap = async (tag, wait = 600) => {
  await page.waitForTimeout(wait);
  const cards = await page.locator('[data-shop-grid] [data-slug]:not([hidden])').count();
  const live = await page.getByTestId('live').innerText();
  const sel = await page.locator('.sh-chip.on').evaluateAll((as) => as.map((a) => a.textContent.trim()));
  log(`${tag}: url=${page.url().replace(base, '')} cards=${cards} live="${live}" sel=${JSON.stringify(sel)}`);
};

log('=== Back/Forward with settle time');
await page.goto(base + '/shop/'); await ready();
await page.getByTestId('filter-toggle').click();
await page.getByTestId('chip-type-jewellery').click(); await snap('J');
await page.getByTestId('chip-type-gifts-combos').click(); await snap('J+G');
await page.getByTestId('chip-occasion-raksha-bandhan').click(); await snap('J+G+R');
for (const [i, d] of [['back', -1], ['back', -1], ['back', -1], ['fwd', 1], ['fwd', 1], ['fwd', 1]].entries()) {
  if (d < 0) await page.goBack(); else await page.goForward();
  await snap(`${i + 1} ${d < 0 ? 'back' : 'fwd'}`);
}

log('=== Keyboard only (desktop-style input, 360 px)');
await page.goto(base + '/shop/'); await ready();
const focusInfo = () => page.evaluate(() => {
  const a = document.activeElement;
  if (!a || a === document.body) return 'body';
  const cs = getComputedStyle(a);
  return `${a.tagName.toLowerCase()} "${(a.textContent || '').trim().slice(0, 22)}" outline=${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} boxShadow=${cs.boxShadow.slice(0, 40)}`;
});
const order = [];
for (let i = 0; i < 14; i++) { await page.keyboard.press('Tab'); order.push(await focusInfo()); }
log(order.map((o, i) => `${i + 1}. ${o}`).join('\n'));
// focus the summary and toggle with Enter and Space
await page.getByTestId('filter-toggle').focus();
await page.keyboard.press('Enter');
log('summary Enter -> open =', await page.locator('details.sh-filters').evaluate((d) => d.open));
await page.keyboard.press('Space');
log('summary Space -> open =', await page.locator('details.sh-filters').evaluate((d) => d.open));
await page.keyboard.press('Space');
// chip + Enter
await page.getByTestId('chip-type-jewellery').focus();
await page.keyboard.press('Enter'); await snap('Enter on Jewellery', 400);
log('   focus after Enter:', await focusInfo());
await page.getByTestId('chip-type-gifts-combos').focus();
const y0 = await page.evaluate(() => scrollY);
await page.keyboard.press('Space'); await snap('Space on Gifts chip', 400);
log('   scrollY before/after Space:', y0, await page.evaluate(() => scrollY), 'focus:', await focusInfo());
// dimmed chip + Enter
await page.getByTestId('chip-occasion-diwali').focus();
await page.keyboard.press('Enter'); await page.waitForTimeout(300);
log('Enter on dimmed Diwali -> focus:', await focusInfo(), 'url', page.url().replace(base, ''));
// sort with keyboard
await page.getByTestId('sort').focus();
await page.keyboard.press('ArrowDown'); await snap('sort ArrowDown', 400);
log('   sort value:', await page.getByTestId('sort').inputValue());
await b.close();
