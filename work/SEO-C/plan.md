# Plan: SEO-C, SEO lint over the built site

Brief: `work/SEO-C/brief.md` (read it first; it is the spec)   Agent: tk-qa
Model: default   Branch: `task/SEO-C-seo-lint` (already created by the lead; run only `git switch task/SEO-C-seo-lint`)   PR base: `release/r1`. Do not open a PR, do not push.

Approved: lead, 18 Dec 2026. Inside the R1 scope the owner approved (backlog row SEO-C); the rules come from `docs/v2/standards/SEO.md` section 4.

Stop line: built, unit tests and the real-site run done, committed on the task branch. No tester pass tonight.

Use the `tdd` skill: failing test first, run it, then the smallest code.

## Step 1: read, narrowly
The brief's "Read only" files. Verify: you can say how `check-pii.mjs` exports its pure functions and how `main()` is guarded.

## Step 2: tests for the HTML reading and the checks
Files: `tests/ci/seo-lint.test.mjs`. One passing and one failing fixture per check, the markup-variety cases, the comment and script cases. Verify: fails for the right reason (the module does not exist yet).

## Step 3: the checks
Files: `scripts/ci/seo-lint.mjs`. Keep the HTML reading small: strip comments, `<script>` (except JSON-LD, read first) and `<style>` blocks, then read tags with one tolerant tag pattern and one attribute pattern. Every regex must be linear (no nested quantifiers). Verify: `npx vitest run tests/ci/seo-lint.test.mjs` passes.

## Step 4: the command line
Same file: `main()` with `--dir`, `--strict`, `--allow-local`, exit codes 0, 1, 2, output as in the brief. Tests that run it as a child process for each exit code. Verify: the tests pass.

## Step 5: run it on the real site
`npm run build`, then `node scripts/ci/seo-lint.mjs`. Do not change any page. Verify: it finishes in a few seconds and prints findings; copy the grouped counts into your hand-back and into `work/SEO-C/rulings.md`.

## Step 6: whole suite, commit and hand back
`npx vitest run`, `node scripts/ci/check-pii.mjs`, `npm run test:uat`. `git add` only your files and commit with a message ending in the attribution line the session reminder gives (written without its address in tracked files). Hand back in 10 lines: what you built; test counts; the real-site findings by rule with counts; anything you assumed; hook blocks quoted word for word; a "Lesson for the lead". Hooks: do not `cd`, do not use `2>&1` or `>` in shell commands, run one simple command at a time, never name or open an env file. If the worktree has no `node_modules`, run `npm ci` there (it changes no tracked file).
