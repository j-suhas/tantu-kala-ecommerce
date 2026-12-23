# Task brief: DZ-2b-lite, redraw the home page and product page mockups

- Requirement IDs: NFR-2, NFR-9, PG-1, CAT-3, CAT-6, CAT-7
- Decisions: D-60 (location wording), D-63 (mobile first), D-89, D-90, D-105 (fonts), D-110 (R1 preview storefront), D-114 (defaults for IN-34, IN-35, IN-40)
- Role: design (tk-design)   Release: R1   Risk: low   Size: M
- Branch: `task/DZ-2b-lite` (created by the lead; first command `git switch task/DZ-2b-lite`)
- Depends on: DZ-2a (merged: `docs/design/mockups/patterns.html`)
- Files to change: `docs/design/mockups/homepage.html`, `docs/design/mockups/product-detail.html`, `work/DZ-2b-lite/*`
- Files NOT to touch: `patterns.html`, `DESIGN-SYSTEM.md`, the other eight mockups, all of `src/`
- Read only: `docs/v2/product/briefs/DZ-2b.md` (the full audit findings: invented facts, fixes), `docs/design/mockups/patterns.html`, `docs/design/AUDIT-R1.md` section 3, `docs/truth/PRODUCT.md`, `docs/truth/DESIGN.md`, `.claude/skills/design-gates/SKILL.md` (read the skill, do not edit it)
- Model: agent default (Sonnet)

## Why

Builders copy mockups. These two pages are the front of the R1 preview storefront and the two that the
patterns sheet does not fully cover (no hero, collection tile, gallery, tag chips, tweak-or-custom switch).
Redrawing only these two (instead of all ten) lets F-4, L1-2 and L8-1 start from true pages. The other
eight are redrawn just before their own tasks.

## What to produce

1. `homepage.html` redrawn from the patterns sheet: a quiet hero with one real photo and one button, then 3 collections (one large tile, two smaller), then products second, then a short making story, then the footer pattern. **No template layout** (hero, three feature cards, CTA): use unequal tiles, real photos and a varied rhythm and background (ivory, sand). Defaults from D-114, each shown as a visible `[OWNER: ...]` marker: the homepage shape, the logo (a Fraunces wordmark), no invented numbers.
2. `product-detail.html` redrawn: gallery (swipe and thumbnails, works without JavaScript for the first photo), name and price block, size and delivery lines as `[OWNER]` gaps (D-114: "Made to order", no day count; no size, weight or "No metal" line), tag chips, the tweak-or-custom switch, quantity stepper and Add to cart, a sold-out state with "Sold out" kept visible and a notify-me link, and related products.
3. Real photos from `public/images/products/` only (26 rakhi photos exist; nothing else). Use relative paths so the files open from disk.
4. `work/DZ-2b-lite/design-gates.md`: the Floor, Reflex and Finish gates answered for both pages with the measured evidence (widths 320, 360, 412 and 768 px: no horizontal scroll, tap targets 44 px, text 16 px or more), and a list of every new composed section the patterns sheet lacks (hero, collection tile, gallery, tag chip, switch) so the lead can decide what moves into the sheet later.
5. `work/DZ-2b-lite/handoff.md` with "Lesson for the lead".

## Rules

- Facts only from the documents. Never write "Loved this week", "Handmade in India" (use "Handmade in Delhi & Pune", D-60), a shipping time, a stock count or a review. Missing facts are `[OWNER: ...]` placeholders.
- Karla and Fraunces from the fonts approved in D-105 (the files are on the F-3 branch; for the mockups use the stack in `patterns.html`).
- Tokens only: no raw pixel values from the sheet's leftovers (2, 6, 10, 21, 22 px).
- A fresh-context design review of the patterns sheet is still owed (noted in `work/DZ-2a/design-gates.md`); if you find a pattern the sheet gets wrong, list it, do not edit the sheet.
- If a hook blocks you, stop and quote the block.

## Acceptance criteria

- [ ] Both pages follow the patterns sheet; every composed section not in the sheet is listed in `design-gates.md`.
- [ ] No invented fact remains (Grep proves it for the phrases in the DZ-2b brief); every gap is an `[OWNER: ...]` marker.
- [ ] 320, 360, 412 and 768 px measured: no horizontal scroll, all tap targets at least 44 px, no text under 16 px, contrast per D-89.
- [ ] No template layout: `design-gates.md` answers the Reflex gate in words.
- [ ] Only the listed files changed; prose-lint 0 errors on `work/DZ-2b-lite/*`.

## Out of scope

The other eight mockups, new patterns in the sheet, `src/`, product copy beyond what the pages need.
