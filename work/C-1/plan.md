# Plan: C-1 part 1, tagging proposal

Brief: `work/C-1/brief.md` (read it first; it is the spec)   Agent: tk-content
Model: default   Branch: `task/C-1-tag-proposal` (already created by the lead; run only `git switch task/C-1-tag-proposal`)   Do not push, do not open a PR.

Approved: lead, 18 Dec 2026. Inside the R1 scope the owner approved (backlog row C-1); this part only proposes, so nothing ships without the owner's yes.

Stop line: `work/C-1/tag-proposal.md` written, linted, committed on the task branch.

## Step 1: read
The brief's "Read only" files. Verify: you can list the allowed type and occasion slugs and say which product fields exist.

## Step 2: draft the table and questions
File: `work/C-1/tag-proposal.md`. One row per product, reasons quoting the product's own words, the needs-your-call list, the count table, the description of the data change. Verify: 26 rows; every slug is in `taxonomy.mjs`.

## Step 3: check the counts
Run `node scripts/validate-content.mjs` to see today's warnings; compute the counts your proposal would give. Verify: the count table adds up to 26 per facet.

## Step 4: finish
Run `humanize` on the prose, then `node .claude/scripts/prose-lint.mjs work/C-1/tag-proposal.md`. Commit: `git add work/C-1` then `git commit`. Hand back in 6 lines: what the proposal says in one sentence, how many rows are high confidence and how many are questions for the owner, anything you assumed, hook blocks quoted word for word, a "Lesson for the lead". Do not `cd`, do not use `2>&1` or `>` in shell commands; run each git command on its own, not chained.
