// npx playwright test -c work/SHOP-FIX/e2e-proposed/playwright.config.mjs   (the spec builds and serves its own shop)
import base from '../../../playwright.config.mjs';

export default { ...base, testDir: '.', outputDir: '../../../test-results/shop-fix', reporter: 'list', webServer: undefined };
