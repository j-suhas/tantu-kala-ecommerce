# Task brief: DOCS-sync, bring the backlog and truth file in line with the decisions

- Requirement IDs: none new (documentation only)
- Decisions: D-101, D-104 to D-116 (all in `docs/v2/DECISIONS-LOG.md`)
- Role: docs (tk-docs)   Release: R1   Risk: low   Size: M
- Branch: `task/DOCS-sync` (created by the lead; first command `git switch task/DOCS-sync`)
- Files to change: `docs/v2/product/BACKLOG.md`, `docs/v2/product/OWNER-INPUTS.md`, `docs/truth/PRODUCT.md` (line 40 only, plus the proposal described below), `work/DOCS-sync/*`
- Files NOT to touch: `DECISIONS-LOG.md` (the lead writes decisions), `CLAUDE.md`, `.claude/`, `.github/`, the process docs, any LLD or ADR
- Read only: `work/release-r1/merges.md`, `docs/v2/DECISIONS-LOG.md` rows D-80 and later (grep), `docs/v2/product/REQUIREMENTS.md` (grep by ID), `work/release-r1/V2-ANALYSIS-BRIEF.md`

## Why

The board (D-109) will hold every task's state. The backlog must shrink to a scope list that is true,
and eight merged tasks still show no status. The owner approved a new order of work (D-110) and answered
several inputs. Documents that disagree with decisions make agents build the wrong thing.

## What to produce

1. **BACKLOG.md** (version 0.7): mark merged tasks Done with the merge fact (F-1, F-2, F-7, DZ-1, DZ-2a, PK-1 awaiting print approval, FIX-1, PH-1, RT-1, SEO-C, S-14, C-1 part 1); set F-3 and C-1b Ready; apply D-110 (R1 is the preview storefront; move L8-2, SEO-A/B, PB-1, L1-4 and L7-1 out of R1; a new release for seasons before the checkout release, keeping every task ID); rows for new work (paste from this list, adjusting IDs): ENG-1 Node pin (Done), ADR-007 Preact, C-1b apply tags, FNT-1 fonts (folded into F-3, Done in part), WIRE-1 add the `check:*` scripts to CI, CI-0 owner adds the CI file under `.github/`, POL-1 reword PRODUCT.md line 40, L8-2a policy page carrying the D-107 wording, CART-R restyle the cart in the new tokens (removes the V1 colour aliases), UAT-1 write `work/release-r1/UAT.md`, VER-1 release verify, REL-1 release PR, CLOSE-1 close old PRs after merge, DEP-1 Dependabot clean-up, SEASON-1 season switch and campaign page and video landing links (the seasons release), CONTENT-1 first non-Rakhi line (products, photos, copy: owner input). Fix F-6S and PB-1: PB-1 depends on F-6, which sits in a later release, so PB-1 moves too. Add a line at the top: **state lives on the GitHub board; this file is the scope list (D-109)**; drop the "Active worktrees" and "Status log" tables.
2. **OWNER-INPUTS.md**: move answered rows (IN-38, IN-41, IN-42) to "Recently answered" with the decision ID; mark IN-10 obsolete (Diwali 2026 has passed); note IN-34, IN-35, IN-40 as "default used until answered (D-114)"; fix the stale header line about the advisory desk.
3. **PRODUCT.md line 40** only: reword the "Real product photos only" rule to match D-101 and D-107: the piece in each photo is real and untouched; an AI tool makes only the background and lighting; the policies say so. Quote the old and the new line in the handoff. Also **propose** (do not apply) new text for the stale "Current goal" paragraph (it still describes the Diwali goal that ended on 8 Nov) in `work/DOCS-sync/goal-proposal.md`, for the owner.

## Rules

- Never write a decision as a fact: cite its ID. Never invent a date, number or status. If you are unsure whether something is merged, check `merges.md`.
- Do not add em dashes (prose-lint counts them; BACKLOG.md and OWNER-INPUTS.md already exceed the limit, do not make it worse).
- Keep every existing task ID; do not renumber.
- If a hook blocks you, stop and quote the block.

## Acceptance criteria

- [ ] Every merged task in `merges.md` shows Done in BACKLOG; every new row has id, task, requirement or decision, role, depends-on.
- [ ] No task appears in two releases; the release order matches D-110.
- [ ] PRODUCT.md differs from before in line 40 only (show `git diff --stat` and the line).
- [ ] The handoff lists every change in one table (file, what, why) so the lead can review in two minutes.
- [ ] prose-lint reports no new errors compared with before (run it on the original files first and state the baseline).

## Out of scope

Decisions log edits, LLD or ADR edits, process docs, the board itself.
