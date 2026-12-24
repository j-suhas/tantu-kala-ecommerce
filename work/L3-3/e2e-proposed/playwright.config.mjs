// TK_UAT_SLOT=35 npx playwright test -c work/L3-3/e2e-proposed/playwright.config.mjs --project=android-small
// The build, the fake order script and the devices are those of L3-1. A run needs a slot of its own.
import base from '../../L3-1/e2e-proposed/playwright.config.mjs';

export default { ...base, testDir: '.', outputDir: `../../../test-results/l3-3-${process.env.TK_UAT_SLOT || 25}` };
