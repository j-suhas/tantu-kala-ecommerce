// Every page and its states through e2e/nfr-scan.mjs.
// Needs: node work/NFR-PASS/measure/serve.mjs dist:4551 uat/nfr-request-23:4553 uat/nfr-status-23:4554 uat/nfr-pay-23:4555
// node work/NFR-PASS/measure/scan.mjs [part of a state name]
import { chromium } from '@playwright/test';
import { contrast, misfits, motion, smallTargets, structure, unnamed, unseenFocus } from '../../../e2e/nfr-scan.mjs';
import { STATES, WIDTHS, visit } from './scan.lib.mjs';

const only = process.argv[2];
const browser = await chromium.launch();
for (const s of STATES) {
  if (only && !s.name.includes(only)) continue;
  try {
    const { context, page, errors } = await visit(browser, s);
    const out = {};
    out.contrast = await contrast(page);
    out.names = await unnamed(page);
    out.structure = await structure(page);
    out.under24 = await smallTargets(page, 24, { spacing: true });
    out.under44 = await smallTargets(page, 44);
    out.motion = await motion(page);
    const fits = [];
    for (const [width, text] of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      for (const f of await misfits(page)) fits.push(`${width}/${text}: ${f}`);
    }
    out.fit = fits;
    await page.setViewportSize({ width: 360, height: 800 });
    await page.evaluate(() => (document.documentElement.style.fontSize = ''));
    out.focus = await unseenFocus(page);
    out.errors = errors;
    const bad = Object.entries(out).filter(([, v]) => v.length);
    console.log(`\n## ${s.name}${bad.length ? '' : ': nothing'}`);
    for (const [k, v] of bad) console.log(`  ${k} (${v.length}):\n    ${v.slice(0, 14).join('\n    ')}`);
    await context.close();
  } catch (e) {
    console.log(`\n## ${s.name}: NOT MEASURED: ${e.message.split('\n')[0]}`);
  }
}
await browser.close();
