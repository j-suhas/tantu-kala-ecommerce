// L6-1 part B: every screen at the widths that matter, also with text twice as large. With TK_SHOTS=1 one picture of
// each at 360 and 1280 px, and at 320 px with large text, goes to work/L6-1/screens/.
import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { readQr } from '../../L3-3/e2e-proposed/qr-read.mjs';
import { NOT_TO_PAY, PAY, amount, giveUp, id, open, pass, pretend, show, tap, view } from './help.mjs';

const { PNG } = createRequire(import.meta.url)('pngjs');
const MINUTE = 60_000;
const seen = (name, replies, more = async () => {}) => ({ name, replies, do: async (p) => { await open(p); await giveUp(p, name); await more(p); } });
const STATES = {
  '01-pay': seen('pay', [PAY]),
  '02-pay-qr-open': seen('pay', [PAY], async (p) => { if (await id(p, 'show-qr').count()) await tap(p, 'show-qr'); await expect(id(p, 'qr')).toBeVisible(); }),
  '03-pay-longest': seen('pay', [amount(9999999)]),
  '04-checked-again': seen('pay', [PAY, 'silent'], async (p) => { await pass(p, MINUTE + 1000); await tap(p, 'copy-amount'); await expect(id(p, 'again')).toContainText('Checking'); }),
  '04b-still-right': seen('pay', [PAY], async (p) => { await pass(p, MINUTE + 1000); await tap(p, 'copy-amount'); await expect(id(p, 'again')).toContainText('Do not pay again'); }),
  '05-changed': seen('pay', [PAY, amount(700)], async (p) => { await pass(p, MINUTE + 1000); await tap(p, 'copy-amount'); await expect(p.locator('#paylink .co-notice')).toBeVisible(); }),
  '06-copy-refused': seen('pay', [PAY], async (p) => { await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject() } })); await tap(p, 'copy-upi'); await expect(p.locator('.co-err')).toBeVisible(); }),
  '07-opening': { replies: ['silent'], do: async (p) => { await open(p); await view(p, 'opening'); } },
  '08-rest': seen('pay', [PAY], async (p) => { await pass(p, 10 * MINUTE + 31_000); await view(p, 'rest'); }),
  '09-none': { replies: [PAY], do: async (p) => { await open(p, '/pay/'); await view(p, 'none'); } },
  ...Object.fromEntries(Object.entries(NOT_TO_PAY).map(([name, r], i) => [`${10 + i}-${name}`, seen(name, [r])])),
};

/** What sticks out of the screen, or is cut off inside its own box. */
const tooWide = () => {
  const wide = document.documentElement.clientWidth;
  const out = [];
  if (document.documentElement.scrollWidth > wide) out.push(`page ${document.documentElement.scrollWidth} > ${wide}`);
  for (const el of document.querySelectorAll('header *, main *')) {
    if (el.closest('.co-unseen, noscript, style, script')) continue;
    const box = el.getBoundingClientRect();
    if (box.width && (box.right > wide + 0.5 || box.left < -0.5)) out.push(`${el.tagName}.${el.className} ${Math.round(box.left)}..${Math.round(box.right)}`);
    if (['BUTTON', 'A', 'SUMMARY', 'H1', 'H2'].includes(el.tagName) && el.scrollWidth > el.clientWidth + 1 && el.clientWidth) out.push(`cut: ${el.tagName} ${el.textContent.slice(0, 40)}`);
  }
  return out;
};
/** A word cut in two by the end of a line. Not the UPI ID, which has no place to break. */
const broken = () => {
  const out = [];
  const walk = document.createTreeWalker(document.querySelector('#paylink'), NodeFilter.SHOW_TEXT);
  for (let node; (node = walk.nextNode()); ) {
    if (node.parentElement.closest('[data-copy="upi"], .co-unseen')) continue;
    for (const m of node.data.matchAll(/[A-Za-z]{4,20}/g)) {
      const range = document.createRange();
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) out.push(m[0]);
    }
  }
  return out;
};
const small = () =>
  [...document.querySelectorAll('header a, main button, main summary, main a[href]')]
    .filter((el) => !el.closest('noscript'))
    .map((el) => [el, el.getBoundingClientRect()])
    .filter(([, b]) => b.width && (b.width < 43.9 || b.height < 43.9))
    .map(([el, b]) => `${el.tagName} ${el.textContent.slice(0, 30)} ${Math.round(b.width)}x${Math.round(b.height)}`);
const weak = () => {
  const rgb = (c) => c.match(/[\d.]+/g).map(Number);
  const light = ([r, g, b]) => [r, g, b].map((v) => ((v /= 255), v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
  const behind = (el) => { for (; el; el = el.parentElement) { const c = rgb(getComputedStyle(el).backgroundColor); if (c[3] !== 0) return c; } return [255, 255, 255]; };
  return [...document.querySelectorAll('header *, main *')].filter((el) => el.getClientRects().length && [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()))
    .map((el) => { const [a, b] = [light(rgb(getComputedStyle(el).color)), light(behind(el))].sort((x, y) => y - x); return [(a + 0.05) / (b + 0.05), el.textContent]; })
    .filter(([c]) => c < 4.5);
};

for (const [name, s] of Object.entries(STATES))
  test(`${name}: fits 320, 360, 412, 768 and 1280 px, also with text twice as large`, async ({ page, context }, info) => {
    test.setTimeout(120_000);
    await pretend(context, ...s.replies);
    await s.do(page);
    await expect(page.locator('h1:visible')).toHaveCount(1);
    expect(await page.evaluate(weak)).toEqual([]);
    for (const text of ['100%', '200%'])
      for (const width of [320, 360, 412, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
        expect.soft(await page.evaluate(tooWide), `${width} px, text ${text}`).toEqual([]);
        expect.soft(await page.evaluate(broken), `${width} px, text ${text}`).toEqual([]);
        expect.soft(await page.evaluate(small), `${width} px, text ${text}`).toEqual([]);
        if (process.env.TK_SHOTS && ((info.project.name === 'desktop') === (width === 1280)) && info.project.name !== 'iphone' && ((text === '100%' && (width === 360 || width === 1280)) || (width === 320 && (text === '200%' || name === '01-pay'))))
          await page.screenshot({ fullPage: true, path: `work/L6-1/screens/${name}-${width}${text === '200%' ? '-text200' : ''}.jpg`, type: 'jpeg', quality: 60, scale: 'css' });
      }
  });

test('did not load: fits, and can be read', async ({ page, context }) => {
  await pretend(context, PAY);
  await page.route('**/_astro/mount*.js', (route) => route.abort());
  await open(page);
  await expect(page.locator('main [role="alert"]')).toBeVisible();
  expect(await page.evaluate(weak)).toEqual([]);
  for (const text of ['100%', '200%'])
    for (const width of [320, 360, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
      expect([...(await page.evaluate(tooWide)), ...(await page.evaluate(small))], `${width} px, text ${text}`).toEqual([]);
    }
});

test('"Paid already?" stands before the pay button, also at 320 px', async ({ page, context, isMobile }) => {
  test.skip(!isMobile);
  await page.setViewportSize({ width: 320, height: 568 });
  await pretend(context, PAY);
  await open(page);
  await view(page, 'pay');
  const top = (name) => id(page, name).evaluate((e) => e.getBoundingClientRect().top);
  await expect(id(page, 'paid-already')).toBeInViewport({ ratio: 1 });
  expect(await top('paid-already')).toBeLessThan(await top('pay-app'));
});

test('on a laptop of 1366 x 768 the whole QR code and "do not pay again" are in sight together', async ({ page, context, isMobile }) => {
  test.skip(isMobile);
  for (const height of [657, 625]) {
    await page.setViewportSize({ width: 1366, height });
    await pretend(context, PAY);
    await open(page);
    await view(page, 'pay');
    await expect(id(page, 'qr')).toBeInViewport({ ratio: 1 });
    await expect(id(page, 'paid-already')).toBeInViewport({ ratio: 1 });
  }
});

test('"Checking" is in sight on a low screen, also from the top of the page', async ({ page, context }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await pretend(context, PAY, 'silent');
  await open(page);
  await view(page, 'pay');
  await pass(page, MINUTE + 1000);
  await show(page, 'hidden');
  await show(page, 'visible');
  await expect(id(page, 'again')).toContainText('Checking');
  await expect(id(page, 'again')).toBeInViewport({ ratio: 1 });
});

test('the pay button stands on the first screen of a small phone', async ({ page, context, isMobile }) => {
  test.skip(!isMobile);
  await page.setViewportSize({ width: 360, height: 640 });
  await pretend(context, PAY);
  await open(page);
  await view(page, 'pay');
  await expect(id(page, 'pay-app')).toBeInViewport({ ratio: 1 });
});

// The size is set before the answer, so that the page itself has to bring the heading into view.
for (const [width, height, text] of [[320, 568, '200%'], [640, 320, '200%'], [360, 640, '100%']])
  for (const [what, reply, at] of [['pay', PAY, 'h1'], ['offline', 'offline', '#co-problem strong']])
    test(`${what} at ${width} x ${height}, text ${text}: what has the focus is seen`, async ({ page, context }) => {
      await page.setViewportSize({ width, height });
      await pretend(context, reply);
      await context.addInitScript((t) => document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = t)), text);
      await open(page);
      await giveUp(page, what);
      await expect(page.locator(at === 'h1' ? '#paylink h1' : '#co-problem')).toBeFocused();
      const [top, bottom] = await page.locator(`#paylink ${at}`).evaluate((e) => [e.getBoundingClientRect().top, Math.min(e.getBoundingClientRect().top + 60, innerHeight)]);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(top).toBeLessThan(bottom - 20);
    });

test('nothing moves for someone who asked for less motion', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await pretend(context, 'silent');
  await open(page);
  await view(page, 'opening');
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
});

test('the QR code can be read on a page that the browser darkens', async ({ playwright, baseURL, browserName }) => {
  test.skip(browserName !== 'chromium');
  const browser = await playwright.chromium.launch({ args: ['--enable-features=WebContentsForceDark', '--blink-settings=forceDarkModeEnabled=true'] });
  const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
  const page = await context.newPage();
  await pretend(context, PAY);
  await open(page);
  await view(page, 'pay');
  if (await id(page, 'show-qr').count()) await tap(page, 'show-qr');
  await expect(id(page, 'qr')).toBeVisible();
  const { data } = PNG.sync.read(await page.locator('.co-header').screenshot());
  expect(data[0] + data[1] + data[2], 'the page is dark').toBeLessThan(200);
  await id(page, 'qr').evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
  // Two pixels less on each side: between the code and its light edge the reader can see a hair of the dark page.
  const { x, y, width, height } = await id(page, 'qr').boundingBox();
  const code = await page.screenshot({ clip: { x: x + 2, y: y + 2, width: width - 4, height: height - 4 } });
  expect(new URL(readQr(code)).searchParams.get('am')).toBe('519.00');
  await browser.close();
});
