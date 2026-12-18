# Plan: DZ-2b-lite, redraw the home page and product page

Brief: `work/DZ-2b-lite/brief.md` (read it first; it is the spec)   Agent: tk-design
Model: default   Branch: `task/DZ-2b-lite` (created by the lead; run only `git switch task/DZ-2b-lite`)   Do not push, do not open a PR.

Approved: lead, 18 Dec 2026. Inside the R1 scope; the owner approved the sprint plan and D-110 and D-114 the same day.

Stop line: both mockups redrawn, gates written, measured, committed on the task branch.

## Step 1: read
The brief's read-only files. Verify: list the patterns the sheet offers and the five composed sections it lacks.

## Step 2: home page
Redraw `homepage.html`. Verify: open it, measure at 360 px, no horizontal scroll; Grep for the invented phrases (none).

## Step 3: product page
Redraw `product-detail.html` with the gallery, chips, tweak-or-custom switch, stepper, sold-out state. Verify: same measures and Grep.

## Step 4: gates and evidence
Write `work/DZ-2b-lite/design-gates.md` with measured numbers at 320, 360, 412 and 768 px and the Reflex answer. Verify: every claim has a number or a file line.

## Step 5: finish
Write `work/DZ-2b-lite/handoff.md`, run `node .claude/scripts/prose-lint.mjs` on both work files, commit `git add docs/design/mockups work/DZ-2b-lite` with a `docs(DZ-2b-lite): ...` message. Hand back in 6 lines.
