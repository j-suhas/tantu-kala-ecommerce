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

# A tap that began before the pay screen, 26 Dec 2026

The sharpened test fails without the repair with the same words as at GitHub, and passes with it. `l3-3-tabs` and `l3-1-press` on android-small: 29 of 33 passed beside a second run that used the same results folder; the 4 others stopped on missing files of that folder and passed alone. iPhone: 8 of 8 (the press tests, 4 times each). 5346 unit and 49 order tests, every `check:*`. The full browser suite runs at GitHub on #125.

Result: PASS
