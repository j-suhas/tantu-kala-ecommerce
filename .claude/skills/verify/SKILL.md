---
name: verify
description: Use after building and before review or a PR. Runs the brutal-test team (kit v4) plus every Tantu Kala check that applies and writes work/<task-id>/verify.md with real output, findings and Result PASS or FAIL. The PR gate requires PASS. Never claim a check you didn't run.
---

# Verify (gate G4) — tk-qa or lead

Credits: affaan-m/ECC `verification-loop` (MIT); obra/superpowers
`verification-before-completion` (MIT) — "no completion claims without fresh evidence".

Run what applies, in this order; stop at the first failing group and fix it:

| Group | Command (repo root of the worktree) |
| --- | --- |
| Build | `npm run build` |
| Types | `npm run check` (or `npx astro check`) |
| Tests | `npm test` (report pass/fail counts) |
| Format | `npx prettier --check <changed files>` |
| CI checks | `node scripts/ci/check-scope.mjs`, `check-pii.mjs`, `check-deps.mjs` (F-7) |
| User-facing text | `node .claude/scripts/prose-lint.mjs <changed copy/markdown> --extra docs/truth/VOICE-never.txt` |
| Decisions | `node .claude/scripts/decision-check.mjs --register docs/v2/DECISIONS-LOG.md:D --register docs/v2/product/OWNER-INPUTS.md:IN` (if docs changed) |
| UI floor | `node .claude/scripts/ui-lint.mjs <page> --fonts "<fonts from DESIGN.md>"` |
| End to end | `npx playwright test` (all projects; starts site + local fake itself) |
| Fake fidelity | `node --test tests/uat/` (the local fake still behaves like Code.gs) |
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
