// Runs the specs in this folder before the lead moves them into e2e/. Not part of the site.
//   TK_UAT_SLOT=21 npx playwright test -c work/L2-1/e2e-proposed/playwright.config.mjs
import { fileURLToPath } from 'node:url';
import base from '../../../playwright.config.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
export default {
  ...base,
  testDir: '.',
  outputDir: `${root}test-results`,
  reporter: [['line']],
  webServer: base.webServer.map((s) => ({ ...s, cwd: root })),
};
