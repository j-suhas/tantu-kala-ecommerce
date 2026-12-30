import { chromium, webkit, devices } from '@playwright/test';
import { SITE_URL, FAKE } from '../../../playwright.config.mjs';
export * from '../../../e2e/pay-shop.mjs';
export { openBag, fill, closeNetwork, WHO, saved, NO, answer, useFixture, putBag, FIX, storage } from '../../../e2e/bag-shop.mjs';
export { FAKE };
export const OUT = process.env.OUT + '/';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
const linux = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
export const SHAPES = {
  'android-360': [chromium, { ...devices['Pixel 7'], viewport: { width: 360, height: 800 } }],
  'iphone': [webkit, { ...devices['iPhone 14'] }],
  'phone-land-844': [webkit, { ...devices['iPhone 14'], viewport: { width: 844, height: 390 } }],
  'ipad-820': [webkit, { userAgent: mac, viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }],
  'ipad-1180': [webkit, { userAgent: mac, viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }],
  'android-desktopsite-980': [chromium, { userAgent: linux, viewport: { width: 980, height: 1743 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }],
  'desktop-1366': [chromium, { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } }],
  'desktop-1920': [chromium, { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } }],
};
const open = {};
export async function ctx(shape, more = {}) {
  const [type, o] = SHAPES[shape];
  const b = (open[type.name()] ??= await type.launch());
  const c = await b.newContext({ ...o, baseURL: SITE_URL, ...more });
  if (type === chromium) await c.grantPermissions(['local-network-access']);
  const page = await c.newPage();
  page.on('pageerror', (e) => console.log('   PAGEERROR', shape, e.message.slice(0, 200)));
  page.on('console', (m) => m.type() === 'error' && console.log('   CONSOLE', shape, m.text().slice(0, 160)));
  return page;
}
export const end = async () => { for (const b of Object.values(open)) await b.close(); };
export const tops = (page, names) => page.evaluate((names) => Object.fromEntries(names.map((n) => {
  const e = document.querySelector(`[data-testid="${n}"]`);
  if (!e) return [n, '-'];
  const r = e.getBoundingClientRect();
  return [n, r.height ? `${Math.round(r.top + scrollY)}..${Math.round(r.bottom + scrollY)}` : 'hidden'];
})), names);
