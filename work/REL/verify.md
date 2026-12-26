# Verify: release test and its repairs

By the lead, 26 Dec 2026, on `task/REL-repairs`, which holds everything of the release.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 5334 passed, 1 todo |
| `npm run test:uat` | 49 passed |
| `check:seo deps pii urls csp content ui scope` | all pass |
| Browser, android-small: order tests, tabs, slow networks, speed, two release sessions | 73 passed, 1 skipped |
| Browser, all devices | at GitHub, on the pull request |

| Tester | Result |
| --- | --- |
| Journeys (Sonnet), `tests/journey.md` | 0 Blocker, 1 Major, 3 Minor, 3 Nit. The Major: a test run by hand did not say "Test shop" while the UPI ID is the real one. Repaired |
| Attack (Opus), `tests/breaker.md` | 0 Blocker, 0 Major, 4 Minor, 1 Nit. 1,806 made-up orders, each saved once at the total on the button. REL-A, B, C and E repaired or answered, REL-D in LATER |

Found by the browser tests and not by the testers: a name used twice in `CheckoutApp.tsx` (a repair of the lead on 26 Dec, #122) stopped the order screen from opening. Repaired in #122 before any merge.

Not checked: Google with the new script, Cloudflare, real phones, a real UPI app.

Result: PASS
