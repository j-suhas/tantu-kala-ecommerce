# Plan: DZ-2a, design patterns sheet

Brief: `docs/v2/product/briefs/DZ-2a.md` (read it first; it is the spec)   Agent: tk-design
Model: default   Branch: `task/DZ-2a-patterns-sheet`, created from `release/r1` (the brief says `v2`;
the release branch is where the R1 work lives now)   PR base: `release/r1`. Do not open a PR.

Approved: lead, 18 Dec 2026. The brief has been ready since 29 Oct, the owner's inputs are D-89, D-90 and
D-91, and the task is inside the R1 scope the owner approved.

Stop line: this plan ends at "built, measured, committed on the task branch". The five-tester pass and the
review run later (release pass, or when the weekly limit allows). Do not run testers.

## Step 1: read, narrowly

Read the brief, then `docs/truth/DESIGN.md`, `docs/design/AUDIT-R1.md` section 1 and
`docs/v2/standards/MOBILE-UX-STANDARD.md` section 3. Open `docs/design/DESIGN-SYSTEM.md` only at the
colour and label sections. Open one existing mockup (for example the home page) only to match its look.
Verify: you can name the 11 Must-fix items from AUDIT-R1 and the three new text colours from D-89.

## Step 2: tokens and the label rule in the design system

Files: `docs/design/DESIGN-SYSTEM.md` edit (colour tokens per D-89, small-label rule per D-90, nothing else).
Change: add the three text shades with their contrast ratios, mark `#A08D7C` as retired, write the label rule.
Verify: every hex in the file is in the token table; ratios quoted are the ones in D-89.

## Step 3: the patterns sheet

Files: `docs/design/mockups/patterns.html` create (one file, plain HTML and CSS, no framework, no external
requests, a menu that works with zero JS).
Change: every piece and every state listed in the brief's first acceptance criterion, at 360 px, each marked
"static" or "island" (C-1 to C-4). Footer text "Handmade in Delhi & Pune" (D-60). Use only tokens; define
a focus ring token and a `prefers-reduced-motion` rule; no `100vh`.
Verify: open it in a browser at 320, 360 and 412 px; no horizontal scroll.

## Step 4: measure it (a script, not a guess)

Files: `work/DZ-2a/measure.mjs` create (Playwright is installed; run it with `TK_UAT_SLOT=7`, never slot 0,
and serve the file with `file://` or a throwaway static server you stop afterwards).
Change: check tap targets (at least 44 by 44 px), input height and font (16 px), smallest text (12 px),
no horizontal scroll at 320, 360 and 412 px, and contrast of every text and background pair from the
computed styles (4.5:1, or 3:1 for bold at least 18.66 px). Write the output to `work/DZ-2a/measure.md`.
Verify: zero failures, or each failure listed as a finding with its fix.

## Step 5: design-gates

Files: `work/DZ-2a/design-gates.md` create.
Change: run the `design-gates` skill on the sheet. Floor must be clean. Reflex items fixed, or waived with a
reason a person can read.
Verify: the file ends with "Floor: clean" or lists what blocks it.

## Step 6: commit and hand back

Commit on the task branch (`git add docs/design work/DZ-2a && git commit`). Do not push, do not open a PR.
Hand back in 8 lines: what was built, what the measure script found, the design-gates result, anything you
could not measure (label it "unmeasured"), hook blocks quoted word for word, and a "Lesson for the lead".
Budget: aim for under 120 tool calls and at most 6 screenshots. If you are blocked twice on the same
thing, stop and report.
