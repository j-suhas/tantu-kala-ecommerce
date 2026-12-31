// TK_UAT_SLOT=21 npx playwright test -c work/PAY-DEVICE/e2e-proposed/playwright.config.mjs --project=desktop
import base from '../../../playwright.config.mjs';
const cwd = '../../..';
export default { ...base, testDir: '.', outputDir: `${cwd}/test-results/proposed`, reporter: [['list']], webServer: base.webServer.map((s) => ({ ...s, cwd })) };
