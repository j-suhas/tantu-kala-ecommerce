// TK_UAT_SLOT=49 npx playwright test -c work/L6-1/tests/playwright.config.mjs --project=android-small
// The builder's set-up (e2e-proposed), pointed at the testers' specs.
import base from '../e2e-proposed/playwright.config.mjs';

export default { ...base, testDir: '.', testMatch: '*.spec.mjs' };
