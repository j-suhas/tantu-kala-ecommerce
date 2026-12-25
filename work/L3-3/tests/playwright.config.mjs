// TK_UAT_SLOT=39 npx playwright test -c work/L3-3/tests/playwright.config.mjs --project=android-small
import base from '../../L3-1/e2e-proposed/playwright.config.mjs';

export default { ...base, testDir: '.', testMatch: /(breaker|device).*\.spec\.mjs/, outputDir: `../../../test-results/l3-3-b-${process.env.TK_UAT_SLOT || 25}` };
