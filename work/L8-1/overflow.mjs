// Lists elements wider than the viewport on one page at 200% text. Usage: node work/L8-1/overflow.mjs http://127.0.0.1:4363 /contact/
import { chromium } from '@playwright/test';

const [base, path] = process.argv.slice(2);
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 360, height: 800 } });
await page.goto(base + path);
await page.addStyleTag({ content: 'html{font-size:200% !important}' });
const out = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5).map((e) => `${e.tagName}.${e.className} right=${Math.round(e.getBoundingClientRect().right)} "${(e.textContent || '').trim().slice(0, 30)}"`));
console.log(out.join('\n'));
await b.close();
