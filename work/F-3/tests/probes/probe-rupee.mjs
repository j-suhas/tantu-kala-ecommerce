// Probe 8 (tk-test-device, F-3): which platform font actually draws the rupee sign and the headings?
import { chromium, devices } from '../../../../node_modules/@playwright/test/index.mjs';
const base = process.argv[2] || 'http://127.0.0.1:4375';
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await page.goto(base + '/products/pastel-rainbow-rakhi/');
await page.waitForTimeout(1000);
await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
for (const sel of ['main h1', 'main span:has-text("₹")', 'main p']) {
  const handle = await page.locator(sel).first().elementHandle();
  const { node } = await cdp.send('DOM.describeNode', { objectId: (await cdp.send('Runtime.evaluate', { expression: 'null' })).result.objectId ?? undefined }).catch(() => ({}));
  const q = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel.startsWith('main span') ? 'main .text-sm, main span' : sel.replace(':has-text("₹")', '') });
  void handle; void node;
  const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId: q.nodeId });
  console.log(sel, JSON.stringify(fonts));
}
// the price span specifically: find by text
const nodeId = (await cdp.send('DOM.performSearch', { query: '//span[contains(text(),"₹")]' }));
const res = await cdp.send('DOM.getSearchResults', { searchId: nodeId.searchId, fromIndex: 0, toIndex: 1 });
const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId: res.nodeIds[0] });
console.log('price span ₹', JSON.stringify(fonts));
await browser.close();
