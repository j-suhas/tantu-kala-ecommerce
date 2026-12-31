# Brief: DRAW-1, fresh drawings for every screen, with the play back in (D-144, issues #128 and #129)

Suhas, 31 Dec: "get some creative with the best model and best efforts you want to, and start with the fresh drawings. Also remember the older drawings … Compare it
with the previous designs we had." Nothing is built from these before he approves them himself. No page code changes in this task.

**Problem.** The shop was drawn for phones and stretched for the rest. The agreed play (October) was lost in the redraw of 18 December. That was the lead's mistake.

**Read first:** issues #128 (looks) and #129 (play), "For the drawings" in `work/QA-SCREENS/tests/a.md`, `docs/truth/DESIGN.md`, `docs/truth/VOICE.md`, D-07, D-89, D-90, D-143.
**Old drawings:** `git show 75e8cbc:docs/design/mockups/<name>.html` (404, about, cart-checkout, festival-landing, homepage, product-detail, catalog-nav),
`docs/design/concepts/*.html`, `docs/design/moodboard.html`, "Playful ideas: final call" in `docs/design/DESIGN-CHANGES.md`; V1: `git show origin/main:src/...`.
LOOK at them rendered, not only at their code.

| Part | Draws | File |
| --- | --- | --- |
| A. The frame | One page column shared by header, hero text, content and footer, at each width; header with links in a row where there is room, Menu button on phones; hero 768 to 1023 px (two ways, one recommended); home rows that never leave a hole; shop with filters beside the list; product page; cart and checkout with the total in sight; Contact; forms on tablets; 1920 and 2560 px | `docs/design/mockups/draw-1-frame.html` |
| B. The play | Order placed with thread confetti; 404 with the yarn ball that got away; empty cart; logo wiggle; dot on a running festival; loading; hover, pressed and focus state of button, link, card, chip, tile; "added to cart"; three to five NEW ideas that fit a shop of hand-made thread things | `docs/design/mockups/draw-1-play.html` |
| C. Comparison | Side by side: October, the shop today, new, for each page at phone, tablet and computer, with one line on what was taken back, what is new and what was left out and why | `docs/design/draw-1-compare.html` + pictures in `work/DRAW-1/screens/` |

**Rules.** Existing colours, fonts and tokens; a new token only with a reason. Phones stay as they are, except for the play. Design-gates: Floor never ships; no page that could be
any shop. Everything moves only once or on a touch, nothing with reduced motion, nothing that hides the amount to pay or slows paying, nothing that needs hover.
Each effect says its weight and whether it needs script (15 KB budget of a page, small islands only, no new library).
Real photos from the shop only, by link, no made-up pieces, no hands or makers, no AI pictures, no invented facts, reviews or numbers. The home hero picture stays (D-143). His rule "no text on the photo
below 1024 px" may only be shown changed as a choice for him.

**Done means.** The files open by double click and work with touch, mouse and keyboard; pictures at 390, 820, 1180, 1366, 1920 and 2560 px looked at one by one; `humanize` and prose-lint on
all words; a list of at most six choices for Suhas, each with a recommendation.
