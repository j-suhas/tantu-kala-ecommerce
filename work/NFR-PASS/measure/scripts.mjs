// JavaScript each page really asks for, gzipped (level 9, 1 KB = 1000 bytes): the files the browser requested in
// each state of scan.lib.mjs, sized from the built folder, plus the scripts written inside the page.
// Needs the servers of scan.mjs. node work/NFR-PASS/measure/scripts.mjs
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { STATES, visit } from './scan.lib.mjs';

const DIRS = { 4551: 'dist', 4553: 'uat/nfr-request-23', 4554: 'uat/nfr-status-23', 4555: 'uat/nfr-pay-23' };
const size = (data) => gzipSync(data, { level: 9 }).length;
const kb = (n) => (n / 1000).toFixed(1);
const WANT = ['home', 'shop', 'festival raksha bandhan', 'product', 'cart, empty', 'cart, 3 pieces', 'pay screen', 'contact', 'privacy', 'custom order (closed today)', 'bulk order (closed today)', 'order status (closed today)', 'payment link (closed today)'];

const browser = await chromium.launch();
console.log('| Page | All scripts KB gzipped | Files (KB) |\n| --- | --- | --- |');
for (const s of STATES.filter((x) => WANT.includes(x.name))) {
  const asked = new Set();
  const port = new URL(s.url).port;
  const wrapped = {
    ...browser,
    newContext: async (o) => {
      const context = await browser.newContext(o);
      context.on('request', (r) => r.resourceType() === 'script' && new URL(r.url()).port === port && asked.add(new URL(r.url()).pathname));
      return context;
    },
  };
  const { context, page } = await visit(wrapped, s);
  await page.waitForLoadState('networkidle');
  const inline = await page.evaluate(() => [...document.scripts].filter((x) => !x.src && !/json/.test(x.type)).map((x) => x.textContent).join('\n'));
  const files = [...asked].map((p) => [p.split('/').pop().split('.')[0], size(readFileSync(join(DIRS[port], p)))]);
  if (inline) files.push(['inside the page', size(inline)]);
  console.log(`| ${s.name} | ${kb(files.reduce((n, [, v]) => n + v, 0))} | ${files.sort((a, b) => b[1] - a[1]).map(([n, v]) => `${n} ${kb(v)}`).join(', ')} |`);
  await context.close();
}
await browser.close();
