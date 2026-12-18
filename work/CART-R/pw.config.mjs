// Runs the CART-R spec from work/CART-R (the e2e/ folder is outside tk-frontend's write scope).
import base from '../../playwright.config.mjs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
export default {
  ...base,
  testDir: '.',
  testMatch: '*.spec.mjs',
  outputDir: '../../test-results',
  reporter: [['list']],
  webServer: { ...base.webServer, cwd: root },
};
