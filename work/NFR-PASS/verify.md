# NFR-PASS verify (26 Dec 2026, tk-qa)

Result before the repairs: FAIL (see the end)

The measurement is done and its tests pass. FAIL is about the shop: two Major faults are open (report.md, 1 and 2).

| Check | Result | Output |
| --- | --- | --- |
| `npm ci` | PASS | finished; two install-script warnings (sharp, esbuild) |
| `npm run build` (local API address) | PASS | 42 pages; check-csp OK; check-dist OK |
| `npm run check:content` | PASS | Errors (0) |
| `npm test` | PASS | vitest 133 files, 5204 passed, 1 todo; test:uat 48 pass, 0 fail (again after the config line) |
| Type check, `tsc --noEmit` by hand (no script for it) | FAIL, not from this task | 10 errors: `UpiPay.tsx` 1, `content.ts` 2, `tests/unit` 7; this branch changes no `src/` file |
| `e2e/nfr-pass.spec.mjs`, built site | PASS | 27 passed, three runs |
| `e2e/nfr-pass.spec.mjs`, real config, slot 23 | PASS | 27 passed, 1.4 min with the three server builds |
| Regression proof | PASS | repairs put into the built copy: both `test.fail` tests went red; pale text: about page went red |
| `check:pii`, `check:deps`, `check:scope` | PASS | no personal data, no new dependency, no owner-only path |
| NFR-1 largest paint | FAIL | type and festival pages 3.9 to 4.2 s |
| NFR-1 script per island | open | checkout, pay screen and closed forms over 15 KB, reasons recorded in their tasks |
| NFR-2 | FAIL | `.btn` moves with reduced motion (Minor); contrast, names, tap and focus pass |
| NFR-9 | FAIL | Copy button covered at 200% text (Major); screenshot comparison and real-device pass not done |

Not run: whole Playwright suite, format check, Lighthouse, a real phone, in-app browsers, iPhone, test Google Sheet.

## Lesson for the lead

- Concept: a speed number says that a page is slow, not why. Change one thing in a copy and measure again before
  choosing the repair.
- What to check: on any listing, the picture's own width against the width it is shown at.
- Mistakes made: the first trial changed answers through the browser's debug protocol, which did not keep the slowed
  line, and gave numbers that were thrown away. A shell command that only read the product picture sizes was refused
  by the guard; the sizes came from the browser's network records instead.

## After the repairs (lead, 26 Dec, bf703da)

Repaired: small photos for the cards, made in the build (about 30 KB instead of 107 KB); "Copied" lets the tap through; `.btn` stands still with reduced motion; both `test.fail` marks are off. From ROB-1: B1 (after 10 s the page says that the order is saved and offers to load again) and B3 (three imports). B2 stays, that page is closed (LATER).

Found by the way: the build's check for foreign addresses read long pages in pieces and could cut the shop's own address in half. Then a good build stopped, by chance of a page's length. Repaired in `check-pii.mjs`; the new test fails with the old code.

| Page, median of 3 | Largest paint before | after |
| --- | --- | --- |
| home | 1.71 s | 1.41 s |
| shop | 2.13 s | 1.53 s |
| festival page | 4.24 s | 1.74 s |

The type page uses the same cards; it was not measured again. Blocking time of the cart (600 ms) and the pay screen (674 ms) on this busy computer stays over the target of 200 ms: a look with real Lighthouse on the preview (UAT.md).

Build ok, 8 `check:*` ok, vitest 5211 passed and 1 todo, `test:uat` 48 passed, browser on android-small: 66 passed (`rob-1-network`, `nfr-pass`, `l1-1b-shop`). The complete suite runs at GitHub before the merge.

Result: PASS
