---
name: verify
description: Use after building and before review or a PR. Runs the brutal-test team (kit v4) plus every Tantu Kala check that applies and writes work/<task-id>/verify.md with real output, findings and Result PASS or FAIL. The PR gate requires PASS. Never claim a check you didn't run.
---

# Verify (gate G4) — tk-qa or lead

Credits: affaan-m/ECC `verification-loop` (MIT); obra/superpowers
`verification-before-completion` (MIT) — "no completion claims without fresh evidence".

Only run scripts that exist in `package.json` (look first); list the rest under "Not checked" with why.
A test that is known to fail and is accepted for now must carry `test.fixme` (Playwright) or
`it.todo`/`it.skip` with a ticket number in its title; never leave a silent red test.

Run what applies, in this order; stop at the first failing group and fix it:

| Group | Command (repo root of the worktree) |
| --- | --- |
| Build | `npm run build` |
| Types | `npx astro check` (or a `check` script if `package.json` has one) |
| Tests | `npm test` (report pass/fail counts) |
| Format | only if Prettier is approved (IN-15); today 437 files fail `format:check`, so skip and say so |
| Content and built site | `npm run check:content`, then after `npm run build`: `check:csp`, `check:seo`, `check:urls` |
| CI checks | `npm run check:scope`, `check:pii`, `check:deps` (CI runs the same list: `.github/workflows/ci.yml`) |
| Decision wording | grep `dist/` for strings a decision forbids or requires (D-114: "Made to order", no day count on product pages) |
| User-facing text | `node .claude/scripts/prose-lint.mjs <changed copy/markdown> --extra docs/truth/VOICE-never.txt` |
| Decisions | `node .claude/scripts/decision-check.mjs --register docs/v2/DECISIONS-LOG.md:D --register docs/v2/product/OWNER-INPUTS.md:IN` (if docs changed) |
| UI floor | `node .claude/scripts/ui-lint.mjs <page> --fonts "<fonts from DESIGN.md>"` |
| End to end | `npx playwright test` (all projects; starts site + local fake itself) |
| Fake fidelity | `node --test tests/uat/` (the local fake still behaves like Code.gs) |
| UI lint (no AI) | `npm run check:ui` (ui-ux-suite, once installed) |
| Scope | `git diff --stat origin/release/<name>...` → only planned files |

The gate function, for every claim: name the command that proves it → run it fresh and in full →
read the whole output and exit code → only then state the result.

Write `work/<task-id>/verify.md`:

```markdown
# Verify: <task-id> (<date>)
| Check | Result | Evidence (trimmed real output) |
| --- | --- | --- |
Not checked: <check — why>
Result: PASS | FAIL
```

A regression test proves itself: run (pass) → revert the fix → run (must fail) → restore → pass.

## Test pass (kit v4) — run by the lead, judged by tk-qa

Subagents can't start other agents, so the lead runs this loop:

1. **Plan:** ask tk-qa for the test brief (testers, charters, model/effort ≥ Sonnet, slots, seed,
   test Sheet yes/no). Small copy change: the 5 testers with short rounds; checkout, money, data,
   Apps Script or security: extra copies or Opus.
2. **Run:** start the testers, **3 at a time** (only testers running; otherwise 2, D-72), each in
   its own worktree on `task/<id>-t-<angle>`, with the brief.
3. **Judge:** start tk-qa to run its own rounds and consolidate into `work/<id>/verify.md`
   (findings table, coverage map, fix round n/3).
4. **Collect:** in the builder's worktree, `git cherry-pick` the tester and tk-qa commits
   (permanent tests + reports + verify.md) onto the task branch, then delete the local test
   branches (`git branch -D task/<id>-t-*`).
5. **FAIL:** the builder fixes (`receive-review`), tk-qa re-tests what failed + core + suite.
   After round 3 the lead decides: fix differently, cut scope, log a waiver for a Major (never a
   Blocker), or ask Suhas.
6. **PASS:** `review-task` → PR to `release/<name>` → `pr-watch`.

```markdown
## Findings (fix round n/3)
| # | Sev | Finding | Found by | Confirmed by tk-qa | Test | Status |
## Coverage
| Area | Testers |
```
