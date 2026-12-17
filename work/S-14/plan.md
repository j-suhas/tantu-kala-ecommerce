# Plan: S-14, close the gaps in the PII scanner

Brief: `work/S-14/brief.md` (read it first; it is the spec)   Agent: tk-qa
Model: default   Branch: `task/S-14-pii-gaps` (already created by the lead; run only `git switch task/S-14-pii-gaps`)   PR base: `release/r1`. Do not open a PR, do not push.

Approved: lead, 18 Dec 2026. Inside the R1 scope (backlog row S-14, logged on 18 Dec).

Stop line: built, unit tests pass, committed on the task branch. Security review and a tester pass come later (the lead schedules them).

Use the `tdd` skill. The failing tests already exist (`it.fails`), so: step 1 flips one group to a normal test and watches it fail, then the smallest fix.

## Step 1: read
`scripts/ci/check-pii.mjs` and `tests/sd1-breaker-scan.test.mjs`. Verify: you can say which rule each of the four groups (h, i, k, l) needs.

## Step 2: gap (l), separators in phone numbers
Flip those tests to `it`, watch them fail, change the phone rule, run the file. Add the "does not flag" tests (dates, versions, prices). Verify: group passes.

## Step 3: gap (i), tokens
Same loop. Verify: group passes; then `node scripts/ci/check-pii.mjs` still prints OK on the real tree.

## Step 4: gap (k), unscannable files
Same loop. Verify: group passes; real tree still OK.

## Step 5: gap (h), known-file exemption
Same loop, with the lead's ruling in the brief. Verify: group passes; real tree still OK and the two known files still print their REPORT-ONLY lines as today.

## Step 6: commit and hand back
`git add scripts/ci tests && git commit`. Hand back in 8 lines: what changed per gap; test counts; the real-tree result; anything you assumed; hook blocks quoted word for word; a "Lesson for the lead". Do not `cd`, do not use `2>&1` or `>` in shell commands. If the worktree has no `node_modules`, run `npm ci` there.
