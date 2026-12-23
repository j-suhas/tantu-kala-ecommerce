---
name: sprint-run
description: 'Lead, kit v5 launch sprint: the loop that keeps the release moving without Suhas. Use at the start of every session, after any break or limit stop, and after each merge. Reads NOW.md, STATE.md and LAUNCH-SPRINT.md, starts the next unblocked tasks within the concurrency limit, merges finished ones, pushes the test Apps Script when needed, and keeps STATE.md current.'
---

# Sprint run (lead, kit v5)

Why: the owner is away most of the sprint and the session can stop on a usage limit at any time.
Every step must leave the repo in a state the next session can pick up from STATE.md alone.

## Start (every session)

1. Read `docs/truth/NOW.md`, `work/release-launch/STATE.md`, the current wave in
   `docs/v2/product/LAUNCH-SPRINT.md`. Do not reread whole docs.
2. `git fetch`; list open task PRs into `release/launch` and running worktrees. Reconcile STATE.md
   with what git shows (git wins).
3. Say the plan for this session in one line, then act. No "shall I continue?" questions.

## Loop

1. **Fill slots.** Up to 4 agents at night (22:00–08:00 IST), 3 by day. Pick unblocked tasks from
   the lowest open wave, skipping pairs that touch the same files. Brief each with
   `write-task-brief` (quote decisions, threats from THREATS.md for risky work, the mockup for UI
   work, DEFAULTS rows it relies on). Approve the plan yourself (D-98). Opus for **O** tasks.
2. **Gates as usual:** plan → build → verify (+ brutal-test sized by risk) → review (+ tk-security
   for **O** tasks) → PR into `release/launch` → `pr-watch` → `release-merge`.
3. **After each merge:** update STATE.md (2–3 lines), and if `apps-script/` changed run
   `node docs/v2/claude-code/scripts/push-test-apps-script.mjs "<task id>"`, then
   `npm run uat:sheet` smoke (one order, one request) and note the result in STATE.md.
4. **Missing fact?** `defaults-log`, then continue. **Blocked task?** STATE.md "Blocked", next task.
5. **Fix rounds** stop at 3; then cut the item to LATER.md with a DEFAULTS row, or split it.
6. When a wave is done, run the full unit + e2e suite on `release/launch` before starting the next
   wave's risky tasks. A red suite is the next task (`FIX`).

## STATE.md shape (one screen, overwrite, don't append)

```markdown
# Launch sprint state (updated <date time>)
Release branch: release/launch @ <sha>   Wave: <n>
## Done (merged)          - <ID> <one line> (#PR)
## In progress            - <ID> <agent> <gate> <worktree>
## Next                   - <ID> ...
## Blocked                - <ID> <why> <what unblocks it>
## Needs Suhas            - <only stop-list items>
## Test Apps Script       - last push <date> <task id>, smoke <pass/fail>
```

## End of session / before a likely stop

Make sure every finished agent's work is committed and pushed to its task branch, STATE.md is
current, and nothing exists only in an agent's memory.

## Finish line

All waves done → `SEC-REL`, `ROB-1`, `NFR-PASS`, `DES-REL`, `MIG-1`, `LAUNCH-CHK` → release pass →
`UAT.md` → release PR. Tell Suhas with: preview link, how to test, DEFAULTS.md (his review list),
LAUNCH-CHECKLIST.md, known Minors. That is the only planned stop.
