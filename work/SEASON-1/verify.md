# Verify: SEASON-1

## Part A, data and logic

Checked by the lead, 24 Dec 2026, on `release/launch` with PB-1. No page uses the season yet.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 3451 passed, 1 todo, 0 failed |
| `npm run test:uat` | 88 pass, 0 fail, 12 known todo |
| `check:seo deps pii urls csp content ui scope` | all pass |
| Pages before and after | the same 158 files. 8 list pages load the filter script under a new file name (34 bytes more), nothing else in them differs |

Not used: testers. Nothing on the pages changed; part B gets the device and look testers.

Result: PASS
