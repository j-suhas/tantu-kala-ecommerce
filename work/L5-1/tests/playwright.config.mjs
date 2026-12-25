// npx playwright test -c work/L5-1/tests/playwright.config.mjs   (TK_UAT_SLOT=38..40)
// Device findings of the order status page. The specs named "finding" fail until the finding is repaired.
import base from '../e2e-proposed/playwright.config.mjs';

export default { ...base, testDir: '.', testMatch: 'device-*.spec.mjs' };
