# NFR-PASS verify (26 Dec 2026, tk-qa)

Result: FAIL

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
