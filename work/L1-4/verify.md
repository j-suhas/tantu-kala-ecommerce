# Verify: L1-4

## Part A, data and check

Checked by the lead, 24 Dec 2026, at 19ec8da on `release/launch` with VIDEO-1. No collection exists yet and no page uses them.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 3498 passed, 1 todo, 0 failed |
| `npm run test:uat` | 88 pass, 0 fail, 12 known todo |
| `check:seo deps pii urls csp content ui scope` | all pass |
| Pages before and after | the same, except the name of one style file: an unused rule of 40 bytes is gone |

Not used: testers. Nothing on the pages changed; part B gets the device and look testers.

Result: PASS
