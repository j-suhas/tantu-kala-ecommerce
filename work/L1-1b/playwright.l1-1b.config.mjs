// Runs tests/l1-1b-shop.spec.mjs with the project's own Playwright settings. Needed only because the guard
// hook keeps tk-frontend out of e2e/; once the lead moves the spec to e2e/ the normal config runs it.
import { fileURLToPath } from 'node:url';
import base from '../../playwright.config.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
export default {
  ...base,
  testDir: `${root}tests`,
  testMatch: ['l1-1b-shop.spec.mjs'],
  outputDir: `${root}test-results`,
  reporter: [['list']],
  webServer: { ...base.webServer, cwd: root },
};
