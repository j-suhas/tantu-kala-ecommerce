# Checkpoint 00:55 (night of 18 Dec), written because the lead's context was at 87%

Resume from here after a compaction. `STATE.md` and `NIGHT-LOG.md` point to this file.

## Where things are (all pushed unless noted)

- `release/r1` holds: FIX-1, PH-1, DZ-2a, F-2, RT-1 and C-1 part 1 (a proposal only). Vitest 185 passed (14 files) and node:test 39 passed on the last run. The owner already pasted the new `Code.gs` into the TEST script; 5 of 5 test-Sheet checks passed (`test-sheet-checks.md`). The owner still has to paste the same file into the LIVE script.
- **S-14 (PII scanner gaps) is NOT merged.** Branch `task/S-14-pii-gaps` (bb8e1c3, pushed): Vitest 150 passed, node:test 39, `check-pii` OK on the real tree. A tk-security review is running (agent ab16f4704b5b02299, reading the detached checkout `.claude/worktrees/s14-review`). When it returns:
  1. write `work/S-14/review.md` from its text (add what the lead fixed);
  2. commit it on the S-14 branch (r1-verify can switch to that branch; it is free);
  3. merge into `release/r1` only if the verdict is approve (fix findings first if not);
  4. run `npx vitest run` and `node scripts/ci/check-pii.mjs` on release after the merge;
  5. log it in `merges.md`;
  6. remove the checkout with `git worktree remove --force ../s14-review`.
- Side effects of the stricter scanner the owner should know: the test Apps Script's Script ID was taken out of OWNER-INPUTS section 3 (a pointer only; the ID is still in older commits; the owner may instead approve its hash for the allow list); two SD-1 notes lost a spaced fake phone number.
- Owner inputs added tonight: IN-37 error colour, IN-38 AI backgrounds wording, IN-39 three photos to look at, IN-40 pattern-sheet gaps, IN-41 five tagging questions (C-1).

## Hook blocks seen tonight (quote them in the morning report)

1. A worker's `git switch -c ... origin/release/r1`: "Blocked by Tantu Kala guardrails: worker agents stay on their own task branch; the lead combines release branches."
2. "Blocked by Tantu Kala guardrails: shell commands may not change protected files; use Edit/Write inside your scope or hand back to the lead." Fired on: a `cd` into a worktree path together with `2>&1`; plain reads in earlier sessions; the RT-1 builder's shell command with `>`; the F-2 builder's `rm` of a demo file and two long chained commands; the S-14 builder's `node -e` containing `=>`.
3. "Blocked by Tantu Kala guardrails: plain force-push is forbidden; use --force-with-lease on your own task branch." Fired on the lead's `git branch -f` inside a chained command (nothing in it ran).
4. "Blocked by Tantu Kala guardrails: reading or writing .env files is forbidden." Fired on the S-14 builder's hashing attempt and twice on the lead's shell commands whose text merely contained an env file name; redone with the Edit and Write tools.
5. "Blocked by Tantu Kala guardrails: git clean is lead-only." (the F-2 builder).
6. tk-reviewer's shell is read-only: git and `cd` are blocked.
7. tk-content has no shell at all (its first command failed with "No such tool available: Bash"). Workaround used: absolute read paths into a read-only checkout, write inside its own worktree, the lead copies the file.

## Lessons for the lead (for the morning report)

- Pre-create the task branch and check that a worker has a shell before giving it a "first command".
- A bash hook can block a command for hidden reasons: split compound commands.
- A stricter checker must be run on the real tree, and old tests that encode the old behaviour must be updated.
- Copy a format rule from the code that makes the value (the order-reference pattern).
- A brief's data assumption must be checked against the real file (the F-2 "no tags field" rule).

## Next in the queue

1. S-14 review and merge (above).
2. Release prep: `work/release-r1/UAT.md` (draft) and `work/release-r1/verify.md` need the release-level test pass. That costs about one full 5-hour window with at least five testers, so it waits for the owner's go.
3. Pages (F-3, F-4, L1-1, L1-2, L7-1, L8-1) are blocked on owner inputs IN-34 to IN-36 and IN-40. DZ-2b is blocked on IN-34. SEO-A waits on Q-21 and Q-23. PB-1 touches the Apps Script (the owner must push it). F-3 downloads fonts (needs the owner's yes). So after S-14 there is no safe queued build left for tonight: write `work/release-r1/MORNING-REPORT.md` and stop.

## Open for the owner (nobody has decided)

- The Node version `engines` and `.nvmrc` before C-1 part 2 wires `--strict` into the build.
- Which order-reference format is real (LLD-04 against LLD-06).
- The `_redirects` precedence check on the preview deploy (no `wrangler` here).
- Clean-up of the old agent worktrees `.claude/worktrees/agent-*` from FIX-1 and SD-1 testers (they hold local test branches).
