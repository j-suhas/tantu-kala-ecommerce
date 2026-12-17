# Plan: F-2, content validation

Brief: `work/F-2/brief.md` (read it first; it is the spec)   Agent: tk-data
Model: default   Branch: `task/F-2-content-validation` (already created by the lead; run only `git switch task/F-2-content-validation`)   PR base: `release/r1`. Do not open a PR, do not push.

Approved: lead, 18 Dec 2026. Inside the R1 scope the owner approved (backlog row F-2); requirements and LLD sections are quoted in the brief.

Stop line: this plan ends at "built, unit tests and build pass, committed on the task branch". No tester pass (the lead schedules it).

Use the `tdd` skill: for every rule, write the failing test first, run it, then the smallest code.

## Step 1: read, narrowly
The files listed in the brief's "Read only" line. Verify: you can say which fields on `Product` hold tags, `includes`, image paths, size class and `hidden`.

## Step 2: taxonomy config
Files: `src/config/taxonomy.mjs` create. Content: the starting slugs from the brief, the slug rule as a regex, a `label` per slug from LLD-01. Verify: a test that every slug passes the slug rule and none repeats.

## Step 3: the failing tests
Files: `tests/unit/content.test.ts` create. One fixture per "build fails on" rule, one for the minimal product, one per audit rule. Verify: `npx vitest run tests/unit/content.test.ts` fails for the right reasons.

## Step 4: the pure checks
Files: `src/lib/content.ts` create: `validateProducts(products, taxonomy, imageExists)`, `validateCollections(collections, products)`, `auditProducts(products, taxonomy)`. `imageExists` is passed in so the file stays pure. Verify: the tests pass.

## Step 5: the script
Files: `scripts/validate-content.mjs` create: loads products and taxonomy, builds `imageExists` from `public/`, prints errors and the audit report, writes the report file, `--strict` flag, exit code. Verify: `node scripts/validate-content.mjs` prints the report for the 26 products and exits 0; with `--strict` it exits 1 and says "run task C-1".

## Step 6: commit and hand back
`git add src/config src/lib scripts tests && git commit`. Hand back in 8 lines: what you built, test counts, what the real data report says (counts, not the list), anything you had to assume, hook blocks quoted word for word, a "Lesson for the lead". Do not `cd`, do not use `2>&1` or `>` in shell commands.
