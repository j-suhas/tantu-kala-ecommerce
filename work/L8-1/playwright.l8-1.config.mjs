// Runs the L8-1 spec from work/L8-1 (the e2e/ folder is outside the frontend write scope). Same projects and server as the main config.
import { fileURLToPath } from 'node:url';
import base from '../../playwright.config.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
export default {
  ...base,
  testDir: '.',
  outputDir: `${root}test-results`,
  reporter: [['list']],
  webServer: { ...base.webServer, cwd: root },
};
