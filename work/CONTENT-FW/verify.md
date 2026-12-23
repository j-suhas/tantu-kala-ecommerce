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

Result: PASS
