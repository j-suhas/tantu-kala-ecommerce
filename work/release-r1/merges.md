# release/r1 merge log

Branch created from `v2` at e6ca946 on 17 Dec 2026. One squash commit per folded PR.

| Folded | PR | Commit | Conflicts (resolved by the lead) | Re-test after merge |
| --- | --- | --- | --- | --- |
| Baseline fix: e2e core order test | none | fd70954 | none | Playwright 4/4, three runs |
| F-1 shared types | #28 | 9931c38 | none | build OK, fake-backend 7 pass + 1 todo, `tsc` shows no error in the new files |
| F-7 test harness | #29 | 8692d89 | `package.json`, `package-lock.json`: kept both sides (Playwright and Vitest, both already approved) | `npm ci` clean in a fresh worktree |
| Fix: UAT tools hidden by `.gitignore` | none (S-13, #39) | 82ce278 | none | see next row |
| Fix: harness fit to kit v4 | none | a09defb | none | build, Vitest 14/14, fake-backend 7 + 1 todo, Playwright 4/4, check scope/deps/pii OK |
| DZ-1 design audit | #30 | d2b0288 | none | docs only |
| PK-1 packaging sticker | #22 | 6ad3385 | none | docs only |
| ADR-006 | #31 | 844f48f | none | docs only |
| R1 wave 1 briefs | #24 | b12b5bb | none | docs only |
| DZ-2 briefs, D-89…D-91 | #35 | 0506872 | `OWNER-INPUTS.md`: kept both sets of rows | docs only |
| Status sync | #23 | e48ef88 | `DECISIONS-LOG.md` (newer D-70/D-71 wording), `OWNER-INPUTS.md` (newer IN-21), `BACKLOG.md` (version header) | docs only |
| Kit v4 decisions D-92…D-100, test backend facts | none | f1ba11d | `DECISIONS-LOG.md`: kept both; the "DZ-1 labels" open note is settled by D-90 | `decision-check` 136 IDs, 0 problems; all code checks re-run green |

## Old PRs to close, only after the release PR merges

#22, #23, #24, #28, #29, #30, #31, #35. Their branches can be deleted at the same time.
Not part of this release: the Dependabot PRs (#9, #17, #36, #38), which target `main`.

## Task branches merged after the fold

- **FIX-1** (order intake and checkout fixes), PR #40, merged 18 Dec by `git merge --no-ff` (merge commit 929e94c, pushed). Before: `verify.md` PASS, `review.md` approve (tk-security and tk-reviewer, two rounds). After the merge: Vitest 57 passed, node:test 39 passed. No AI-reviewer comments: Sourcery declined (PR over its 150,000-character limit); Cloudflare build and GitGuardian passed.
- **PH-1** (AI marks off 16 product photos), no PR yet, merged 18 Dec by `git merge --no-ff` (merge commit 3be31f8, pushed). Before: `verify.md` PASS (lead; no five-tester pass, ruling in `work/PH-1/rulings.md`), `review.md` approve (tk-reviewer). After the merge: Vitest 109 passed after turning the SD-1 L1 photo test from expected-fail into a real test (ec4330d); node:test 39 passed.
- **DZ-2a** (shared patterns sheet, D-89/D-90 tokens), no PR yet, merged 18 Dec by `git merge --no-ff` (docs and design files only). Before: `verify.md` PASS (the lead re-ran `measure.mjs`), `review.md` approve after one fix round (tk-reviewer first pass: 1 Major, 5 Minor, 3 Nit, all fixed). After the merge: Vitest 109 passed.
- **F-2** (content validation: taxonomy, pure checks, build script), no PR yet, merged 18 Dec by `git merge --no-ff` (docs, config, library and script files only). Before: `verify.md` PASS (the lead re-ran the tests and the script; no five-tester pass, ruling in `work/F-2/rulings.md`), `review.md` approve after one fix round (tk-reviewer first pass: 1 Major, 5 Minor, 1 Nit, all fixed or logged). After the merge: Vitest 140 passed (12 files; the F-2 branch alone had 88 because it was cut before the 52 photo tests were merged: 57 + 31 + 52 = 140).
- **RT-1** (URL builders, URL registry, redirects generator), no PR yet, merged 18 Dec by `git merge --no-ff` (library, config, data and script files; no page). Before: `verify.md` PASS (the lead re-ran tests, build and the registry check; no five-tester pass, ruling in `work/RT-1/rulings.md`), `review.md` approve after one fix round (tk-reviewer: 5 Minor, 3 Nit; the cheap ones fixed). After the merge: Vitest 185 passed (14 files). The `_redirects` precedence spike is not done (needs `wrangler`, a new dependency): release UAT item.
- **C-1 part 1** (tagging proposal for the 26 products), docs only, merged 18 Dec. It changes no product data; the owner answers five questions (IN-41) before part 2 applies the tags.
- **S-14** (stricter personal-data and secret scanner, `scripts/ci/check-pii.mjs`), no PR yet, merged 18 Dec by `git merge --no-ff`. Before: `verify.md` PASS (lead re-ran everything, with probes), `review.md` approve by tk-security after one fix round (first pass: 2 Major, 7 Minor; all closed; re-check approved with 4 optional Nits). No five-tester pass (D-72). After the merge on `release/r1`: `check-pii` OK, Vitest 237 passed (14 files), node:test 39 passed and 2 old todo, build OK. Side effect: the scanner now flags spaced or hyphenated phone numbers, so three tracked files and the RT-1 tests were reworded.
- **SEO-C** (SEO lint over the built site, `scripts/ci/seo-lint.mjs`), no PR yet, merged 18 Dec by `git merge --no-ff`. Before: `verify.md` PASS (lead re-ran everything, plus a probe that broke a copy of two pages and saw every fault reported), `review.md` approve by tk-reviewer after one lead fix round (8 Minor, 3 Nit). The review found that the "started directly" guard in four CI scripts did nothing when run through a symlink or junction; all four fixed, new test `tests/ci/guards-via-link.test.mjs`. After the merge on `release/r1`: `check-pii` OK, Vitest 318 passed (16 files), node:test 39 passed and 2 old todo, build OK, lint on the real build: 31 pages, 0 errors, 1 warning. Lead also added npm scripts `check:seo`, `check:urls`, `check:content`, `gen:redirects` (no dependency change; `check:deps` OK).

## Findings from folding

- `.gitignore` had `uat/`, which also matched `scripts/uat/` and `tests/uat/`. The kit v4 local
  test server, fake backend and tests existed only on the owner's disk. Now committed.
- The e2e core test failed on plain `v2`: it did not wait for the pincode lookup, and four
  parallel projects reset one shared fake sheet.
