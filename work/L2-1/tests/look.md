# look: L2-1 part B (2026-12-24) · model Sonnet 5.6 · seed L2-1

Rounds: core (`e2e/core-order.spec.mjs`, android-small and iphone: 2 passed); visual; wildcard 1
(`flows`, bulk buyer of 25, Android 412x915, slow network); wildcard 2 (`devices`, someone trying to
pay less, iPhone WebKit 390x844, plus 130% and 200% text, landscape, dark mode).

Covered: occasion page (before cutoff, last day, after cutoff, built after cutoff, no pieces, no
script, no festival), header lines and offer bar, cards, home tiles with 1, 2, 3 and 4 types, share
tags, both mockups, at 320, 360, 768 and 1280 px. Fixtures were test-only builds in `node_modules/`.

Not covered: real phones; WhatsApp and Instagram in-app browsers; an actual share preview (tags read
only); 412 px by eye (ui-lint only); Samsung Internet; the git diff of the change (a hook refused the
command, so I read the named source files); a festival overlapping another, by eye.

## Findings

| # | Sev | Finding | Where |
| --- | --- | --- | --- |
| 1 | Major | A festival with no tagged pieces says it has pieces | `CampaignHero.astro:24`, `[occasion].astro:24,34,38` |
| 2 | Minor | The band names macramé and pipe cleaner; the catalog has neither | `CampaignHero.astro:24` |
| 3 | Minor | Band title and page heading are the same size | `ShopList.astro:27`, `festival.css:11` |
| 4 | Minor | No piece is visible on the first screen of a phone | occasion page |
| 5 | Minor | Two equal tiles get two different heading styles | `CollectionTiles.astro:24,50` |
| 6 | Minor | With four types, the last tile is the biggest on the page | `CollectionTiles.astro:71-72` |
| 7 | Nit | Banner and countdown wrap leaving one word on the last line | `festival.css:6,11,15` |
| 8 | Nit | Without script the date is body size; the mockup sets it large | `CutoffCallout.astro:14-17` |
| 9 | Nit | The `[OWNER]` note under the tiles is now out of date | `src/pages/index.astro:27` |
| 10 | Nit | One offer, two names: "Extra 20% OFF" (bar) and "Festive 20% off" (cart) | `promo.ts:28`, `site.mjs:59` |

### 1. Major: festival with no pieces
Steps: list a running Diwali campaign with today's `products.json` (every piece is tagged Raksha
Bandhan only), open `/occasions/diwali/`. The same holds for Ganesh Chaturthi and Navratri.
Expected: mockup build note, "No pieces carry the occasion tag: hide the grid heading and grid, keep
'See all pieces'"; D-141, frameworks "hide when empty".
Actual: "Crochet, macramé and pipe cleaner pieces for the festival, each made to order", a countdown,
"Pieces for Diwali", "Showing 0 pieces", "Nothing matches Diwali yet. Take one filter off". After the
cutoff it says "You can still order these pieces". The share text is "Handmade pieces from Tantu Kala
for Diwali." Picture 1, fourth panel.
Fix: when the occasion has no pieces, drop the intro sentence, "these pieces", the "Pieces for"
heading and the filter block; keep the dates and "See all pieces".
Test to add (not added: another tester owns `e2e/` on this task). It belongs beside
`l2-1-device.spec.mjs`, with a build whose running campaign has no tagged piece:

```js
test('a festival with no tagged piece claims none', async ({ page }) => {
  await open(page, '/occasions/diwali/', DAYS_LEFT); // build without the two fixture pieces
  await expect(band(page)).not.toContainText('pieces for the festival');
  await expect(page.locator('main')).not.toContainText(/Pieces for Diwali|Showing 0 pieces|Nothing matches/);
  await expect(band(page).getByRole('link', { name: 'See all pieces' })).toBeVisible();
});
```

### 2 to 10
2. `products.json` mentions macramé 0 times and pipe cleaner 0 times. The sentence is the approved
   mockup's sample copy, typed into the component. The lead or owner should choose: keep, or "Pieces
   for the festival, each made to order."
3. Both are 32 px at 360 and 40 px at 1280. The mockup has 40 px over 24 px (32 over 22 on a phone).
   Picture 6. Give the page heading the `h2` size while a band shows.
4. First card top: 737 of 740 px (360), 794 of 640 (320), 590 of 1024 (768), 656 of 800 (1280); the
   mockup has 587 and 501. With the offer bar add 52 px on a phone (worked out, not measured). Causes:
   breadcrumb 44, two-line banner 61, band 349 to 406, a second heading, the filter row.
5. `large` goes to the first tile even when two sit side by side: "Rakhis" is Fraunces 26 px,
   "Jewellery" Karla 18 px. Picture 4.
6. At 1280 the fourth tile is 1072 x 590 against 652 x 758 for the lead tile. Picture 5.
7. "...before Raksha / Bandhan", "Last day: 6 hours left to / order". `text-wrap: balance` on the
   line, title and countdown.
8. Mockup state 5 shows "Order by {date}" at 24 px. `gates.md` says this state matches.
9. It says "Jewellery and home decor show once they have photos"; Jewellery now shows.
10. The bar's words are old copy and already waived; the cart label is older still.

## Mockup parity (differences not already ruled)

| State | Difference | Would a customer notice |
| --- | --- | --- |
| all | Breadcrumb strip between header and band | Notices little, would not care |
| open, last day | Heading sizes (finding 3); filter row and count before the grid | Yes |
| open, last day | Date line adds time and "(India time)" (ruled) | Yes, and it helps |
| closed | Matches in words and colours | |
| not running | Today's page (ruled) | |
| no script | Date small (finding 8) | Hardly |

## Measured

Contrast: header line 10.68, offer bar 6.05, band text and link 9.06, gold line on rosewood 3.90
(decoration), struck price on sand 4.68. Focus on "See all pieces": 3 px ivory ring, 2 px offset.
Sideways scroll: 0 at 320, 360, 768, 1280, and at 130% and 200% text. `ui-lint.mjs` at 320, 360, 412:
0 errors, 0 warnings on home and on a festival page with both header lines. `prose-lint`: 0 errors.
Cart lines edited in storage (price 1, quantity -5, sold-out piece) were put right by the cart.

## Three seconds

Which festival: yes. By when: yes (countdown, then date and time). What to do next: weak. The one
link in the band, "See all pieces", leaves the festival list, and the pieces start below the screen.
On a small phone the order of sight is: banner (two lines), offer bar if any, logo, breadcrumb, band.
On home, the first product starts 1638 px down with both lines.

The home tiles today: two, both showing a rakhi, so "Jewellery" does not look like jewellery. All six
pieces tagged jewellery are bracelet rakhis. The tagging and photos are the shop team's call.

Cards: the saving is still clear (new price large, old price struck beside it, no pill).

## Gates (my answers)

Floor: contrast, focus, sideways scroll, text size, 44 px targets, motion, alt text pass. Invented
facts: **fails in one state** (finding 1). Drift: findings 3 and 8 are not in the logged list.
Reflex: shouty offer bar and em dash, waiver accepted while the bar is hidden today; same photo twice
(hero and Gifts tile), waiver accepted; three signals per card, fixed on cards.
Finish: band line is about 80 characters at 768 and 1280 (slightly long); price readable; crops
consistent inside each grid; the empty festival state is not designed (finding 1); in-app browsers
not checked.
Critique: purpose 4, hierarchy 3, specificity 4, restraint 3, mobile 3, truth 2 in the empty state
(4 otherwise). Weakest: truth; fix finding 1.

## Later (not this ticket)

- The header banner is not a link and home has no link to the occasion page (the mockup is the same).
- The cart shows a struck "₹79" beside "FREE" (design-gates Floor 10; cart not touched here).
- The banner is free text and nothing checks it against `cutoffISO`.

Result: 0 Blocker, 1 Major, 5 Minor, 4 Nit
