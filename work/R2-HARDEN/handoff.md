# Handoff: R2-HARDEN steps 1 to 3 (23 Dec)

## Changed
- `package.json`: `build` now ends with `node scripts/check-csp.mjs`.
- `scripts/check-csp.mjs`: also fails when the site has other than 1 distinct inline script, or the CSP line passes 1,900 characters. Exports `limitProblems`, `EXPECTED_INLINE_HASHES`, `MAX_CSP_LINE`.
- `tests/unit/content-build.test.ts` and `tests/unit/check-csp.test.ts` are new; `tests/unit/build-script.test.ts` now expects four build steps.
- No change to shared types, `content.ts`, `_headers` or dependencies.

## Today's build (measured before the change)
- 40 pages, 8 with an inline script, **1 distinct hash** (`sha256-51TWxHuIWfbbu9srmN/7KAAXVwIwcFAGIXo3fYoASgU=`, the shop filter loader).
- One CSP line (`dist/_headers:7`, rule `/*`), so every page gets the same one: **448 characters** (446 without the indent).

## Product with no `status` (differs from the brief; behaviour kept)
- `npm run build` **refuses** it: `status: "undefined" is not a known status` (`src/lib/content.ts:77`).
- The shop's readers, reached only by `astro dev` or a bare `astro build`, treat it as `available`, shown as "Made to order" and buyable (`src/data/products.ts:49-52`, `src/lib/catalog.ts:11,50`).
- So "no status counts as made to order" is not true of the real build. Both behaviours are now pinned by tests.

## Guard proofs
| Guard | Guard removed | Guard in place |
| --- | --- | --- |
| price 0 stops the content check | price check set to `if (false)`: 1 failed, 3 passed (`expected +0 to be 1`) | 4 passed |
| hash count and length | before the code: 7 tests failed (incl. build-script); with `limitProblems` not called: 2 failed, 5 passed | 7 passed |
| `check-csp` ends the build | before the `package.json` edit: build-script test failed | passed |

Real build output with a `<script>` appended by hand to `dist/index.html`, then the last two build steps: `found 2, expected 1`, exit 1 (exit 0 with the guard off). Rebuilt clean: exit 0. I did not add the script in `src/pages/`, which is outside my write scope. The long-line failure is proven on a fixture folder only.

## Build facts (repository only)
- `package.json:11` is the build command; `package.json:6-8` says `engines.node >=26`.
- `.nvmrc:1` is `26`. CI uses it (`.github/workflows/ci.yml:19,44`), runs `npm run build` (`:23`, `:47`) and then `check:csp` (`:24`, now a harmless repeat).
- `README.md:97` tells Cloudflare to use `npm run build`, output `dist`.
- `wrangler.jsonc` sets only the asset folder `./dist`; no build command or Node version.
- The repository does not show what Cloudflare really runs (owner ticket #55). If it runs `astro build` alone, none of these guards run and the CSP hashes are not written.

## Verification
All exit 0: `npm run build`, `npx vitest run` (436 passed), `npm run test:uat` (66 tests: 56 pass, 10 todo, 0 fail), `check:csp`, `check:content`, `check:seo` (1 warning), `check:urls`, `check:pii`, `check:deps`, `check:scope`, `check:ui` (6.4/10, 33 findings, threshold 1).

## Not verified
- Step 4 (browser test), the Playwright suite, the brutal-test team, tk-security review of the CSP part, `astro check`.
- Cloudflare's line limit (about 2,000) is from memory, as in the R1 review.
- `verify.md` is not written: the verify skill gives it to the lead or tk-qa, and I cannot start testers.

## Hook blocks (two, both my shell commands; nothing ran either time)
1. "product content and docs/truth/NOW.md change only through Edit/Write": my heredoc for a test file named the product data file. I wrote the test with the Write tool; it writes its fixture to a temp folder only.
2. "shell commands may not change protected files": my heredoc for these notes mentioned protected file names. I wrote the notes with the Write tool.

No protected file or product file was changed.

## later
- The build refuses a missing status while the readers default it: decide whether status should be optional (owner, hard rule 3).
- `engines` says `>=26`, `validate-content.mjs` accepts 22.18+.

## Lesson for the lead
- Concept: a guard only counts if the real command runs it and you have watched it fail.
- Check: in #55, that Cloudflare's build command is `npm run build`, not `astro build`.
- Mistake: I put protected file names inside shell commands twice, despite the brief's warning.
