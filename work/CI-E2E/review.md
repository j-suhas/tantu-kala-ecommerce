# Review: CI-E2E

## tk-reviewer, 23 Dec, on 3479662: changes requested

No test deleted, skipped or weakened; R-60 met; no path out of the built folder found by reading.

| # | Severity | Finding | Fix |
| --- | --- | --- | --- |
| 1 | Major | No iPhone run in CI for `l1-2-product` (Add to cart, quantity, stored cart) or `l7-1-seo` | Merge `release/launch`, add both to `iphone`, re-time |
| 2 | Minor | A new spec gets android-small only, and the comment does not say so clearly | "and nowhere else; add it to iphone if it touches orders, storage or input" |
| 3 | Minor | A `.spec.ts` or `.test.mjs` file runs in the full list but in no CI project, unseen by the guard | No `testMatch` on android-small |
| 4 | Minor | No test fails when the real-script refusal or the folder containment is removed; site-to-fake wiring unproven | Unit test, junction case, check of the served cart code |
| 5 | Minor | Two `npm test` runs can draw the same slot in `phone-server.test.mjs` | Assert the port is silent first |
| 6 | Older bug | `ver1-breaker-csp.spec.mjs:29` builds with no order address override, so the test site carries the live one | Lead: fix now, a test must never be able to reach the real order script |

Merge condition: the first CI run shows F3-DEV-2 and F3-DEV-3 passing on iPhone.

Lead: all accepted. Fix round 1 of at most 3.

## tk-reviewer re-review, 23 Dec, on d6a5156: approve

All six findings closed. No test build or page found that can reach the real order script. No money or order spec that would run on WebKit is left out of the iPhone list. New, Minor, noted only: `ci-projects.test.mjs` spots a build started by its usual command, not one through Astro's `build()`. After d6a5156 only documents and the merge of `release/launch` were added.

Verdict: approve
