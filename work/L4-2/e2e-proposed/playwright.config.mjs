// npx playwright test -c work/L4-2/e2e-proposed/playwright.config.mjs   (devices, ports and slots as in L4-1)
import base from '../../L4-1/e2e-proposed/playwright.config.mjs';

export { FAKE, SITE_URL } from '../../L4-1/e2e-proposed/playwright.config.mjs';

export default {
  ...base,
  outputDir: `${base.outputDir}-bulk`,
  webServer: { ...base.webServer, command: 'node work/L4-2/e2e-proposed/serve.mjs' },
};
