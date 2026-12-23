// The repo's Playwright config, pointed at the spec in this folder.
import { fileURLToPath } from 'node:url';
import base from '../../playwright.config.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
export default {
  ...base,
  testDir: fileURLToPath(new URL('.', import.meta.url)),
  outputDir: `${root}test-results`,
  reporter: [['list']],
  webServer: { ...base.webServer, cwd: root },
};
