# DOCS-sync handoff (18 Dec 2026)

The agent tk-docs drafted the design and wrote the `PRODUCT.md` line; hooks reserve `BACKLOG.md`,
`OWNER-INPUTS.md` and `work/` for the lead, so the lead wrote those files from the agent's design.

| File | What changed | Why |
| --- | --- | --- |
| `docs/truth/PRODUCT.md` | Line 40 only: the photo rule now says the piece is real and untouched, an AI tool makes only the background and lighting, the policies say so (D-101, D-107) | Your answer of 18 Dec |
| `docs/v2/product/BACKLOG.md` (0.7) | R1 is the preview storefront (D-110); L1-4, L7-1, SEO-A, SEO-B moved to a new R2 seasons release with L2-1, SEASON-1, VIDEO-1, L8-2a, CONTENT-1; PB-1 and PB-2 moved to the checkout release (they depend on F-6); old R2 and R3 are now R3; new R1 rows (C-1b, ADR-007, PREACT-1, CART-R, ENG-1, POL-1, WIRE-1, CI-0, UAT-1, VER-1, REL-1, CLOSE-1, DEP-1, DZ-2b-lite); statuses for S-7, DZ-1, DZ-2b, S-0; a Done line for merged work; the worktrees and status log tables are gone | D-104 to D-116 |
| `docs/v2/product/OWNER-INPUTS.md` (0.4) | IN-10 obsolete; IN-34, IN-35, IN-40 "default used" (D-114); IN-38 answered (D-107); header line fixed | Same decisions |
| `work/DOCS-sync/goal-proposal.md` | New text proposed for the stale "Current goal" paragraph | Not applied: truth file, your call |

Open points from the agent that the lead settled or left:
- L8-2 stays in the checkout release as the backlog had it; the new L8-2a (the AI-background wording) is in the seasons release. That placement is a lead call.
- F-6S ("blocks checkout") stays in R1 because D-110 does not move it. If you want it with checkout, say so.
- Dash counts: BACKLOG and OWNER-INPUTS already exceeded the prose-lint limit before this task; no new em dashes were added.

Lesson for the lead: check an agent's write scope against the brief's file list before briefing it. The
backlog, the owner inputs and everything under `work/` are lead-only; a docs agent can only propose.
