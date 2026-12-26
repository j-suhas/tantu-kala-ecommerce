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

Result: PASS
