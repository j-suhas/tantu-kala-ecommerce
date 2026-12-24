# Verify: CONTENT-FW part 1, plain messages for mistakes in the product file

Checked by the lead, 24 Dec 2026, on the branch with `release/launch` merged in.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 1846 passed, 0 failed |
| `npm run test:uat` | 88 pass, 0 fail |
| `check:seo deps pii urls csp content ui scope` | all pass |
| 6000 copies of the real product file, each damaged in one place, on commits 908c95a and 87b4cc4 | a problem was reported exactly when the file cannot be read, 0 mismatches. A smaller version is in the unit tests |
| Current products | all accepted; one warning, a space at the end of one name |
| Photos the image script would count as unused today | 0 of 52, and 0 of 27 share pictures |
| Pages, before and after (on 908c95a) | same content; one unused style of 29 bytes added, because a message contains the word "invisible" |

The image script ran in the tests only, in a temporary folder with made-up products. `npm run optimize` was not run on the real photos.

No page changed, so there was nothing for the browser testers.

## Known and accepted

- `npm run optimize -- --prune` can still delete a photo when its name is misspelt in the product file and the photo itself is missing. The script names such photos first and asks to check them.
- `scripts/make-placeholders.mjs` makes no `.webp`, so its placeholders fail the check (in LATER.md).

# Part 2: the owner guide, and tests that work with any products

Checked by the lead, 24 Dec 2026, with `release/launch` (F-6 included) merged in.

| Check | Result |
| --- | --- |
| `npm run build` | pass |
| `npx vitest run` | 2306 passed, 0 failed |
| `npm run test:uat` | 88 pass, 0 fail |
| `check:seo deps pii urls csp content ui scope` | all pass |
| Every example of the guide through the real check | pass, in `tests/unit/guide-examples.test.ts` |
| Changed browser specs on today's products (tk-qa) | shop, product and pricing 47 passed on small Android; ver1-data 6 passed, 1 skipped on small Android and 4 passed, 3 skipped on iPhone |
| A made-up shop of 29 pieces with other fees, offer, contacts and a festival (tk-qa) | 1873 unit tests and all other checks pass; changed browser specs 43 passed, 2 skipped |

## Known and accepted

- About 30 browser specs still expect today's pieces, prices or offer (`any-catalogue.md` section 2). For eight of them auto mode refused the edit, and it was not done another way. A new price or offer can turn them red though the shop is right. Most of them test the old cart, which goes with L3-3.
- With a free-delivery amount set, "FREE over ₹900" runs off a 320 or 360 px screen at 200% text in today's cart. The new cart (L3-1 part B) has to pass this.
- `coupon.ts` and the v1 script can charge ₹1 more than the exact sum for some percentages, 45% for example. Not with today's 20%. The new pricing engine does not have this fault.

Result: PASS
