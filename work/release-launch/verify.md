# Verify: release launch

By the lead, 26 Dec 2026, on `release/launch` after #124.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 5346 passed, 1 todo |
| `npm run test:uat` | 49 passed |
| `check:seo deps pii urls csp content ui scope` | all pass |
| Browser suite at GitHub: small Android, iPhone, desktop | 32 skipped, 1087 passed (#124, the same files) |
| Real Cloudflare preview of #122, by hand on a phone-sized screen | pages, small photos, security headers and "Test shop" line there; cart total right; no browser errors; closed pages answer 404; ordering leads to WhatsApp, as planned until the test script is connected |

| Pass | Result | Report |
| --- | --- | --- |
| Final review of all code | 0 High; all Mediums repaired | `FINAL-REVIEW.md` |
| Security (SEC-REL) | approve | `work/SEC-REL/` |
| Speed and access (NFR-PASS) | 2 Major repaired; largest picture 1.4 to 1.7 s on a simulated slow phone | `work/NFR-PASS/` |
| Slow and broken networks (ROB-1) | 0 Blocker, 0 Major | `work/ROB-1/` |
| Design (DES-REL) | Floor gates pass | `work/DES-REL/` |
| Customer journeys and attack on the whole site | 0 Blocker; 1 Major repaired | `work/REL/tests/` |

**Not checked by anybody yet:** the new order script at Google, orders from a preview into the test Sheet, real phones, a real UPI app, a screen reader. The first two are `UAT.md` section 5, with Suhas at the laptop. CodeQL did not run on the release pull request: so far it has scanned only `main`, so it has not looked at this code. By GitHub's usual setting it scans a pull request into `main` (not checked, the lead may not read the setting): look at it there before the merge.

## 31 December: after the repairs of the night

Release at 0144f61 (shop files as in 55373d2, after it only tests and notes changed).

| What | Result |
| --- | --- |
| Unit tests, order tests, build, the eight `check:*` | 5509 passed, 1 todo; 51 passed; ok; ok |
| Browser tests at GitHub (pull-request list) on 0144f61 | green in 13 min 50 s |
| The browser tests GitHub does not run, here, on 55373d2 | Android 712 passed, 53 skipped; computer 616 passed, 41 skipped, 2 failed; iPhone 377 passed, 46 skipped, 2 failed; small phone 79 passed |
| One order through the test script at Google, from the preview shop | `TK-261231-DJ3R`, ₹638 on the button, the pay screen and in the email; "I've paid" answered |

The 4 failures here and 1 earlier at GitHub were faults of the tests: a finger press without a touch screen (2), Tab on links in Safari's engine, a tap counted late on a slow computer, two tabs that did not press together. Repaired, run again: fast taps 12 of 12 on three devices, and red without the guard; two tabs 6 of 6; money 20 of 20.

A fifth one came at GitHub on 1 Jan (W1 on the computer): while the cart starts, the page also holds the hidden title of "Your cart did not load", and the test counted it. Measured: that title stays hidden while the cart starts. Every test of the cart now looks at the titles that can be seen; 230 passed on the small phone.

Not proven: real phones and tablets, a real UPI app, Chrome's own translation. They are in `UAT.md`.

Result: PASS
