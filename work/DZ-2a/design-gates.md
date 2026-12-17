# design-gates: DZ-2a patterns sheet

Target: `docs/design/mockups/patterns.html` · measured by `work/DZ-2a/measure.mjs` (see `measure.md`, zero failures at 320, 360, 412 px) · reviewer: tk-design (author, so a fresh-context review is still owed at the release pass).

## Floor
| # | Gate | Result | Evidence |
| - | ---- | ------ | -------- |
| 1 | Contrast, focus visible | pass | 194 text pairs, lowest 4.68:1 (muted on Clay Sand); control borders all ≥ 3:1; real Tab shows a 3 px ring with 2 px offset (`--focus-*` tokens). Disabled controls are exempt and listed in measure.md. |
| 2 | No horizontal scroll, text ≥ 12 px | pass | 0 px overflow at 320, 360, 412; 0 text under 12 px. |
| 3 | Tap targets ≥ 44 px | pass | 86 targets, none under 44x44; inputs 48 px tall at 16 px. Targets 8 px or more apart: measure.md states "0 found" at each width (the script prints that line explicitly, and a list if any are found). |
| 4 | Reduced motion, no hover-only, no 100vh | pass | `prefers-reduced-motion: reduce` rule; spinner and toast fade only under `no-preference`; no `:hover` rules; no `100vh`. |
| 5 | No invented facts | pass with notes | Card names, prices and availability are now labelled samples (not catalog data); nav and footer labels, email and handle come from the homepage mockup; (flagged OWNER to confirm). Counts 12 and 8, "2 items", "₹1,326" on the disabled amount field are drawing samples and labelled as such. No reviews, ratings or stock numbers. |
| 6 | No AI or stock photos | pass | Dashed placeholders only, labelled "never ship". |
| 7 | No card in a card, no stacked sticky bars | pass | Card contains no card; nothing is sticky. |
| 8 | Tokens only | pass with note | 11 distinct hex, all tokens (measure.md); Rosewood is no longer used on the sheet (festival-only), so error and problem states use Umber, a thick border, a "!" icon and bold words. A few raw px values (2, 6, 10, 21, 22 px) remain for small internal offsets and sizes that have no spacing token; DZ-2b should not copy them as new tokens. |
| 9 | No placeholder copy or buzzwords | pass | Sample person name and phone removed. UI copy is plain; every wording not sourced from the repo is marked OWNER on the sheet. |

## Reflex
- Hero, three tiles, four-column footer: not present; footer is two short groups plus a place line. Pass.
- Round "!" and "i" icons sit beside words, never alone. Icons in rounded squares: the header buttons have a bordered icon plus text label. Waive: icon tiles — evidence: menu and cart buttons — reason: the border is the 44 px tap target, not decoration.
- Centred everything: left-aligned throughout except placeholders. Pass.
- Tracked uppercase labels: none (D-90, checked in measure.md). Pass.
- Emoji icons: none; check and cross are text glyphs with aria-hidden and a text equivalent beside them. Pass.
- Shadows, gradients: none. Pass.
- Ivory + serif + terracotta look: waived by the design system itself (approved brand).
- Same gap everywhere: this is a reference sheet, so uniform spacing is intended. Waive: same gap and background on every section — evidence: sheet scaffolding — reason: it is a state catalogue, not a page.

## Finish
- Line length: notes wrap at 45 to 70 characters at 360 px. Answered.
- Image crops: placeholders reserve 1:1 and 4:5 with `aspect-ratio`. Answered.
- Empty, loading, error: empty drawn (card list, cart); error drawn (field, notice, toast, stepper); loading (skeleton) not drawn, listed OWNER question.
- In-app browser: no clipboard, popup or script; menu is native `details`. Unmeasured on a real device.
- Open design questions: error colour (Rosewood borrowed), sold-out wording and visibility, stock maximum for the stepper, logo file, missing-photo behaviour.

## Pre-show critique (1 to 5)
Purpose 4 · Hierarchy 4 · Specificity 3 (a pattern sheet is generic by nature; specificity comes from real product names and cities) · Restraint 4 · Mobile 4 · Truth 4. Weakest: Specificity. Fix: DZ-2b brings real photos once they exist.

Fix round 1 (tk-reviewer): Rosewood removed from errors; problem tone is Umber 3 px border + "!" + bold (Umber on ivory 10.68:1). Menu aria-label dropped (WCAG 2.5.3). Card samples relabelled; discount slot gap noted for DZ-2b. Logo can shrink; real-font re-measure noted. Terracotta sentence added to DESIGN-SYSTEM.md. Busy-button, quantity-label and live-region notes added.

Findings handed to the lead: brand Terracotta `#B5603A` fails as a button fill with 16 px text (ivory on it is 4.05:1), so primary buttons are Umber; DZ-2b should not reintroduce terracotta fills.

Floor: clean
