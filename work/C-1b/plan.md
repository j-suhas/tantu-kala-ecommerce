# Plan: C-1b, apply the tags

Brief: `work/C-1b/brief.md` (read it first; it is the spec)   Agent: tk-data
Model: default   Branch: `task/C-1b-apply-tags` (created by the lead; run only `git switch task/C-1b-apply-tags`)   Do not push, do not open a PR.

Approved: lead, 18 Dec 2026. Inside the R1 scope; the owner approved the sprint plan and decisions D-106 and D-110 the same day.

Stop line: `products.json` tagged, checks run, `work/C-1b/handoff.md` written, everything committed on the task branch.

## Step 1: read
The proposal table and section 4, the taxonomy slugs, the types. Verify: list the allowed `type:` and `occasion:` slugs and the product fields that exist today.

## Step 2: apply
Edit `src/data/products.json` per the brief. Verify: `node scripts/validate-content.mjs` runs; count products per type and occasion.

## Step 3: prove nothing else moved
Compare the JSON before and after with a small script in `scripts/` is NOT allowed; use `git diff` and read it. Verify: only `tags` and `pieces` lines changed.

## Step 4: checks
`npm test`, `npm run test:uat`, `npm run build`, `npm run check:urls`, `node scripts/validate-content.mjs --strict`. Verify: paste counts, not logs.

## Step 5: finish
Write `work/C-1b/handoff.md` (before and after counts, the open `shippingClass` item, the `--strict` result, Lesson for the lead). Run `node .claude/scripts/prose-lint.mjs work/C-1b/handoff.md`. Commit `git add src/data/products.json work/C-1b` with a `feat(C-1b): ...` message. Hand back in 6 lines.
