# Plan: R1-POLISH

Approved: lead, 20 Dec 2026 (sprint plan approved by Suhas, D-132).

1. Read `work/R1-POLISH/brief.md` (scope ruling at the bottom). Find each item in src/components, src/pages, src/scripts. Verify: list file and line per item in progress.md.
2. Fix the behaviour items first (chip Space key, accessible name, stray query string), one commit each, with a test where there is behaviour. Verify: `npm test` and the touched spec pass.
3. Fix the markup and style items (trailing slashes, About title, dash style, Add button pinned, lazy images, 768 px edges), one commit each. Verify: `npm run build` builds 40 pages; `node scripts/ci/seo-lint.mjs` 0 errors.
4. Run `npm test`, `npm run test:uat`, build and `npm run check:*`; confirm `git diff release/r1 -- src/lib src/data apps-script` is empty. Verify: paste the counts.
5. Append each step to `work/R1-POLISH/progress.md`; hand back five lines, the items left undone and why, and a "Lesson for the lead".
