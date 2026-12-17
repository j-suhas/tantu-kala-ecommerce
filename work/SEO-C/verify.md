# Verify: SEO-C SEO lint over the built site (18 Dec 2026)

Branch `task/SEO-C-seo-lint` (builder commit 43d4278, then the lead's two small fixes). The lead ran every check below. No five-tester pass: ruling 4 in the brief (D-72).

| Check | Result |
| --- | --- |
| `node scripts/ci/check-pii.mjs` | `check-pii OK`. It first failed on two email-shaped literals the task had added: the attribution line quoted in `plan.md` and a `mailto:` example in the new test file. The lead reworded the first and rebuilt the second from pieces. |
| `npx vitest run` | 15 files, 306 tests passed (69 new, in `tests/ci/seo-lint.test.mjs`). |
| `npm run test:uat` | 41 tests: 39 passed, 0 failed, 2 todo (both old). |
| `npm run build`, then `node scripts/ci/seo-lint.mjs` on the real `dist/` | 31 pages, 0 errors, 1 warning: one product title is 61 characters (the standard says about 60). No findings for description, H1, canonical, image alt, links, sitemap, JSON-LD. The build already emits a sitemap, so the sitemap checks were live. `/cart/` is indexable today (no `noindex` yet). |
| Lead probe: is the lint blind? | The lead copied two built pages to a scratch folder and broke one: removed the canonical, added a second H1, an image with no alt, a link to a missing page and a malformed JSON-LD block, and gave it the other page's title. The lint reported each fault (h1, canonical, img-alt, links, jsonld, duplicate titles) and exited 1; the missing-link errors for the other pages are expected because the scratch folder held only two pages. |
| Builder's own proof | A mutation (breaking comment stripping) made 2 tests fail; markup-variety, comment and `<script>` cases and a hostile 200 KB tag are tested; exit codes 0, 1 and 2 run as child processes. |
| Files changed against `release/r1` | Builder: `scripts/ci/seo-lint.mjs`, `tests/ci/seo-lint.test.mjs`, `work/SEO-C/*`. Lead, after the review: the same "started directly" guard in `scripts/ci/check-pii.mjs`, `check-deps.mjs` and `check-scope.mjs` (about ten lines each, same code in all four), and a new `tests/ci/guards-via-link.test.mjs`. Nothing else. |

## After the review fixes (lead, same day)

| Check | Result |
| --- | --- |
| `check-pii`, `npx vitest run`, `npm run test:uat`, `npm run build`, the lint on `dist/` | `check-pii OK`; 16 files, 318 tests passed (77 in the SEO lint file, 4 in the new link test); 39 passed, 0 failed, 2 old todo; build clean; lint: 31 pages, 0 errors, 1 warning (the same 61-character title). |
| Silent-exit bug | Shown by hand: the committed script run through a junction printed nothing and exited 0. After the fix all four guard scripts print their verdict through a junction (the new test checks it). The new tests were written together with the fixes; only the junction case was seen failing on the old code. |

Not run: Lighthouse (needs a CI job and a Chrome; out of scope in the brief), schema.org type validation (manual Rich Results Test stays in the release UAT), the lint on a deployed preview.

Result: PASS
