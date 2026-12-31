// The repo's own setup (site and local fake of the slot), for the journey spec of this folder only.
// TK_UAT_SLOT=18 npx playwright test -c work/L3-3/tests/journey-b.config.mjs --project=android-small
import { fileURLToPath } from 'node:url';
import base from '../../../playwright.config.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const [site] = base.webServer;

export default {
  ...base,
  testDir: '.',
  testMatch: /journey-b\.spec\.mjs/,
  outputDir: '../../../test-results/l3-3-journey-b',
  reporter: 'list',
  webServer: [{ ...site, cwd: root }],
};
