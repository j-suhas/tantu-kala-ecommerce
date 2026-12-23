# Review: DZ-2a

Verdict: approve

Reviewer: tk-reviewer (18 Dec 2026, first pass: "changes requested"). Fix round 1 done by tk-design (commit 93b3b5a); the lead re-read the hand-back, re-ran nothing itself except two screenshots (see "Re-check") and approves for the next gate. This sheet is a drawing, so a Blocker here would be a rule broken, and there is none.

## First pass: findings and what was done

| # | Level | Finding | Result |
| --- | --- | --- | --- |
| 1 | Major | Rosewood used for every error and problem state, but DESIGN-SYSTEM section 1 and truth DESIGN.md reserve it for festival moments | Fixed. Rosewood token and swatch removed from the sheet. Errors use Umber, a 3 px border, a "!" icon and bold words. One `[OWNER: an error colour is not decided]` note stays. |
| 2 | Minor | Menu button `aria-label="Menu"` hides the visible word "Close" (WCAG 2.5.3); no Escape or outside-tap close with a zero-JS menu | Fixed: `aria-label` dropped on all three menu buttons; limit noted on the sheet (accepted, task C-4). |
| 3 | Minor | The "Sold out" card used a real product that is available; real "In stock" labels while `stock` is null | Fixed: four generic "Sample" cards; note that every catalog product has a 10% discount and the card has no discount slot (DZ-2b adds one). |
| 4 | Minor | Header tight at 320 px with real fonts | Fixed: logo may shrink (`min-width:0`, ellipsis); note that DZ-2b must re-measure with real Fraunces and Karla. |
| 5 | Minor | 198 against 194 text pairs; "none closer than 8 px" claimed from silence | Fixed: both files say 194; the script now prints "Targets closer than 8 px: 0 found". |
| 6 | Minor | Terracotta row in DESIGN-SYSTEM still advised white-on-terracotta | Fixed: one sentence added (primary buttons Umber, prices in text terracotta, white on terracotta fill only for bold text of at least 18.66 px). |
| 7-9 | Nit | `aria-disabled` busy button wording; duplicate "Quantity" label and inline style; static `role` attributes | Fixed (note, rename plus `is-error` class, note). |

## Re-check (lead)

- Measure report after the fixes (agent output, not re-run by the lead): zero failures at 320, 360 and 412 px; 86 tap targets all 44 x 44 or more; inputs 48 px tall at 16 px; no text under 12 px; lowest contrast 4.68:1 over 194 pairs; the new problem tone is Umber on ivory, 10.68:1.
- The lead looked at screenshots of the Form field and Notice sections at 360 px. The error field and the note and problem notices read clearly. One thing to watch: the error field border and the focus border look the same (both thick Umber); the "!" icon and bold message are what tell them apart. DZ-2b should check this with a real keyboard.
- Not checked by anyone: 200% text zoom, keyboard open on a real phone, Instagram and WhatsApp in-app browsers, real fonts. Listed in `measure.md`.

## Owner decisions this sheet leaves open (all marked `[OWNER: ...]` on the sheet)

Logo file, error colour, sold-out wording, stock maximum for the stepper, missing-photo state, button and error wording, whether the contact email and Instagram handle are live.

Lesson for the lead: a reserved colour is a brand decision, not a drawing detail. A sheet that borrows one "pending the owner" spreads it into every page copied from it.
