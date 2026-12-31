# Verify: VIDEO-1

Checked by the lead, 24 Dec 2026, on `task/VIDEO-1-links` with the review points repaired and SEASON-1 part A merged in.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 3470 passed, 1 todo, 0 failed |
| `npm run test:uat` | 88 pass, 0 fail, 12 known todo |
| `check:seo deps pii urls csp content ui scope` | all pass; `check:seo` now also proves that every link opens a built page |
| The command by hand | prints the Diwali link; an unknown page gives the list of pages |

Not used: testers. No page and no order code changed. Not checked: a tap from a phone app, the email of a real order.

Result: PASS
