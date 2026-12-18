// Probe 3 (tk-test-device, F-3): font blocked / slow. Layout shift (CLS), invisible text, fallback.
// Run: node probe-fonts.mjs [baseUrl]
import { chromium, devices } from '../../../../node_modules/@playwright/test/index.mjs';
const base = process.argv[2] || 'http://127.0.0.1:4375';
const pages = ['/', '/products/pastel-rainbow-rakhi/', '/cart/'];
const browser = await chromium.launch();

async function run(url, mode) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  // Playwright's own screenshot waits for fonts, which hides a font-display problem: use CDP directly.
  const shot = async (loc) => {
    const bb = await loc.boundingBox();
    const r = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: bb.x, y: bb.y, width: bb.width, height: bb.height, scale: 1 } });
    return Buffer.from(r.data, 'base64');
  };
  await page.addInitScript(() => {
    window.__cls = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls.push({ v: e.value, t: Math.round(e.startTime), src: (e.sources || []).map((s) => s.node && (s.node.nodeName + ':' + (s.node.textContent || '').trim().slice(0, 20))).slice(0, 3) }); }).observe({ type: 'layout-shift', buffered: true });
  });
  if (mode === 'blocked') await page.route('**/fonts/*', (r) => r.abort());
  if (mode === 'slow4s') await page.route('**/fonts/*', async (r) => { await new Promise((s) => setTimeout(s, 4000)); r.continue(); });
  if (mode === 'hung') await page.route('**/fonts/*', () => { /* never answer */ });
  await page.goto(base + url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  // is the h1 (or first heading) painted while fonts are pending?
  const h = page.locator('h1').first();
  let visible = null;
  if (await h.count()) {
    const a = await shot(h);
    await page.addStyleTag({ content: 'h1{color:transparent !important}' });
    const b = await shot(h);
    visible = !a.equals(b);
    await page.addStyleTag({ content: 'h1{color:inherit}' });
  }
  const price = page.locator('span:has-text("₹")').first();
  let priceVisible = null;
  if (await price.count()) {
    const a = await shot(price);
    await page.addStyleTag({ content: 'span{color:transparent !important}' });
    const b = await shot(price);
    priceVisible = !a.equals(b);
  }
  await page.waitForTimeout(mode === 'slow4s' ? 5500 : 1500);
  const info = await page.evaluate(() => ({
    cls: window.__cls, total: +window.__cls.reduce((a, e) => a + e.v, 0).toFixed(4),
    fonts: [...document.fonts].map((f) => f.family + ':' + f.status).join(' '),
    h1Family: document.querySelector('h1') && getComputedStyle(document.querySelector('h1')).fontFamily,
    h1Size: document.querySelector('h1') && getComputedStyle(document.querySelector('h1')).fontSize,
  }));
  await ctx.close();
  return { url, mode, h1VisibleWhileFontsPending: visible, priceVisibleWhilePending: priceVisible, ...info };
}
for (const url of pages) for (const mode of ['normal', 'blocked', 'slow4s', 'hung']) {
  const r = await run(url, mode);
  console.log(JSON.stringify({ ...r, cls: r.cls.map((e) => `${e.v.toFixed(3)}@${e.t}ms ${e.src.join('|')}`) }, null, 1));
}
await browser.close();
