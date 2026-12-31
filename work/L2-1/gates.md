# L2-1 part B: design gates and mockup parity

Pages: home, `/occasions/<occasion>/`, header lines, product cards. Screenshots in `shots/`
(`festival-*` and `home-360`, `home-1280` use made-up festivals and pieces; `home-today-tiles-*` use
today's data).

## Floor

| Gate | Result | How checked |
| --- | --- | --- |
| Contrast | ivory on Rosewood and on umber; by eye in the screenshots, not measured | screenshots |
| Sideways scroll, 320 to 1280 px | none on home and festival page | browser spec |
| Text 12 px or more | yes: the smallest new text is `--text-small` (14 px) | CSS |
| Targets 44 px | the one new link, "See all pieces" | browser spec |
| Motion, hover | no animation and no hover-only action added | diff |
| Invented facts | none; dates come from the list; no day count for making or delivery | diff |
| Tokens only | yes | `festival.css`, `CollectionTiles.astro` |
| Mockup drift | listed below and in `rulings.md` | |

`ui-lint.mjs`: **not run**. The guard hook refused the shell command that built the fixture site and
wrote a helper calling `.claude/scripts/ui-lint.mjs`. I did not retry another way.
`npm run check:ui` passes.

## Reflex (waived)

- Waive: shouty promo copy and em dash in the offer bar. The words are the existing ones (D-139 keeps
  the bar) and the bar is hidden with today's products. For the lead or owner to reword.
- Waive: same photo twice on the home page. With combo data the Gifts & combos tile would use the hero
  photo, as the approved homepage did. Today that tile is hidden.

## Parity with `festival-landing.html`

State 1 (running), 2 (last day), 3 (closed) and 5 (no script) match in words and colours. Differences:
"See all pieces" sits in the band; the list keeps today's filters; the date line adds the time and
"(India time)"; state 4 is today's occasion page.

## Parity with `homepage.html`

Three tiles: unchanged layout. One, two or four tiles: see `rulings.md`.

## Critique (1 to 5)

Purpose 4, hierarchy 4, specificity 4, restraint 3, mobile 4, truth 5. Weakest: restraint. With a
festival and an offer, two coloured lines sit above the header and take about 170 px at 360 px.

## Fix round 1

- Waive: mockup wording: the band sentence in `festival-landing.html` names crochet, macramé and pipe
  cleaner. The page says "Handmade pieces for the festival, each made to order." The catalogue has no
  macramé or pipe-cleaner piece, so the mockup sentence was not true of it.
- Differences from the mockup now: no "See all pieces" link; a festival with no piece is not shown at
  all (the mockup hides only the grid); the list keeps today's filters.
- Heading sizes match: title over a 22 px (24 px wide) list heading. The date without script is large.
- "See all pieces" in the parity section above no longer applies. The 44 px row in the Floor table
  has no subject: the change adds no new control.
