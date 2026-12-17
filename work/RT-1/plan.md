# Plan: RT-1, URL builders, registry, redirects

Brief: `work/RT-1/brief.md` (read it first; it is the spec)   Agent: tk-data
Model: default   Branch: `task/RT-1-url-builders` (already created by the lead; run only `git switch task/RT-1-url-builders`)   PR base: `release/r1`. Do not open a PR, do not push.

Approved: lead, 18 Dec 2026. Inside the R1 scope the owner approved (backlog row RT-1); the design is LLD-01 sections 5 to 8.

Stop line: built, unit tests and build pass, committed on the task branch. No tester pass tonight.

Use the `tdd` skill: failing test first, run it, then the smallest code.

## Step 1: read, narrowly
The brief's "Read only" files. Verify: you can name the product fields that carry type, occasion and `hidden`, and how F-2 reads them.

## Step 2: tests for the builders
Files: `tests/unit/urls.test.ts`. One test per builder, the round-trip, the junk-input cases, the reference rule. Verify: fails for the right reason (missing module).

## Step 3: the builders
Files: `src/lib/urls.ts`. Verify: `npx vitest run tests/unit/urls.test.ts` passes.

## Step 4: registry and redirect tests
Files: `tests/unit/redirects.test.ts` (tests for the pure parts of `scripts/gen-redirects.mjs`: put the rule checks in a small exported function in `src/lib/redirects.ts` if that keeps the script thin). Verify: fails first.

## Step 5: registry, config, scripts
Files: `src/data/url-registry.json` (all 31 paths from the sitemap file), `src/config/redirects.mjs`, `scripts/gen-redirects.mjs`, `scripts/check-url-registry.mjs`, and `src/lib/redirects.ts` if used. Verify: tests pass; `npm run build` then `node scripts/check-url-registry.mjs` exits 0; `node scripts/gen-redirects.mjs --check` runs.

## Step 6: commit and hand back
`git add` only your files and commit. Hand back in 8 lines: what you built; test counts; the check-url-registry result; anything you assumed; hook blocks quoted word for word; a "Lesson for the lead". Do not `cd`, do not use `2>&1` or `>` in shell commands. If the worktree has no `node_modules`, run `npm ci` there (it changes no lockfile).
