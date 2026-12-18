// Runs the L1-2 spec from work/L1-2/ with the project's Playwright config (same projects, same server).
import base from '../../playwright.config.mjs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
export default {
  ...base,
  testDir: '.',
  testMatch: 'l1-2-product.spec.mjs',
  outputDir: '../../test-results',
  webServer: { ...base.webServer, cwd: root },
};
