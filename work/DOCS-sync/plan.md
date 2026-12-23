# Plan: DOCS-sync

Brief: `work/DOCS-sync/brief.md` (read it first; it is the spec)   Agent: tk-docs
Model: default   Branch: `task/DOCS-sync` (created by the lead; run only `git switch task/DOCS-sync`)   Do not push, do not open a PR.

Approved: lead, 18 Dec 2026. The owner approved D-110 to D-116 the same day.

Stop line: the three documents changed as the brief says, the handoff table written, linted, committed.

## Step 1: read and baseline
Read `merges.md`, the decisions D-101 and D-104 to D-116, BACKLOG and OWNER-INPUTS. Run `node .claude/scripts/prose-lint.mjs` on the two files and note the baseline error counts. Verify: a list of merged tasks and their merge facts.

## Step 2: BACKLOG
Edit as the brief says. Verify: every task ID in `merges.md` has a Done row; no task is in two releases.

## Step 3: OWNER-INPUTS and PRODUCT.md
Edit as the brief says; write `work/DOCS-sync/goal-proposal.md`. Verify: `git diff --stat` shows PRODUCT.md with one changed line.

## Step 4: handoff and checks
Write `work/DOCS-sync/handoff.md` (one table of every change, "Lesson for the lead"). Run prose-lint on the changed files; no more errors than the baseline. Verify: counts match.

## Step 5: finish
`git add docs work/DOCS-sync`, commit with a `docs(DOCS-sync): ...` message. Hand back in 6 lines.
