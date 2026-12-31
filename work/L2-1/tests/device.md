# device — L2-1 part B (24 Dec 2026) · model claude-sonnet-5-6 · seed L2-1

Rounds: core; devices, perf, a11y; wildcard 1 attack (someone paying less than shown, Android
360 × 800, slow 3G); wildcard 2 visual (bulk buyer, 25 pieces, desktop 1366 × 768, fake backend
delayed 5 s).

Covered: home, the four occasion pages, shop and type pages, cards, header lines, cart and pay screen
(core check only). Fixture builds: festivals before, open, last day, last hour, closed, over; a tab left
open across start, cutoff and end; Back after the cutoff; clock jumps; two time zones; no script;
`countdown.js` and `festival.css` blocked or late; 320, 360, 768, 800 × 360 and 1366 px; text at 130%
and 200%; an 80-character word, Hindi and Tamil banners; forced colours; dark mode; keyboard; one to six
home tiles. Chromium, and WebKit for the width and tile checks.

Not covered: real phones; Samsung Internet; TalkBack or VoiceOver (accessibility tree only); axe and
Lighthouse; how Hindi and Tamil look in a phone's own fonts (Windows fonts here); the bag warning
(L3-1); the test Google Sheet; `ui-lint.mjs`.

| # | Sev | Finding | Steps | Expected (source) | Actual | Proof | Test added |
| --- | --- | --- | --- | --- | --- | --- | --- |
| L2-1-DEV-1 | Major | A festival listed for an occasion with no piece still offers pieces and counts down (`src/components/campaign/CampaignHero.astro:24`, `src/pages/occasions/[occasion].astro:23`). Today no product is tagged Diwali, Navratri or Ganesh Chaturthi, and nothing in `campaigns.mjs` or the build check says to tag pieces first | List a Diwali campaign with today's products; open `/occasions/diwali/` | Festivals hide when empty (D-141) | "Crochet, macramé and pipe cleaner pieces for the festival, each made to order", "3 days 6 hours left to order", then "Showing 0 pieces: Diwali / Nothing matches Diwali yet". After the cutoff: "You can still order these pieces" | `shots/dev-1-no-pieces-360.png` | `e2e/l2-1-device.spec.mjs`, expected failure |
| L2-1-DEV-2 | Minor | Two runs of one occasion, page not republished: after the first ends, the header shows the second run's banner and the occasion page has no band, countdown or date (`src/components/campaign/view.ts:32`, one campaign picked at build time) | Runs A and B back to back; build during A; open the page during B | The band follows the header line | Header "B", band hidden | probe and test | same spec, expected failure |
| 3 | Minor | The page jumps when the script is slow (`src/components/campaign/CutoffCallout.astro:15`, the countdown line takes no space until it is filled) | `/occasions/diwali/`, 360 px | No important jump (charter perf) | Fast network: layout shift 0.02. Slow 3G: countdown line pushes the grid down 62 px (0.04), then the title font swap pulls it up (0.06). Script 1.5 s late on a page published before the start: band appears under the thumb (0.36); on a page left after the end: band vanishes (0.37) | layout-shift entries | no |
| 4 | Nit | The page heading keeps the wording of the day it was built (`[occasion].astro:24`) | Build before the start, open after it | "Pieces for Navratri" (mockup) | "Navratri"; a page left after the end keeps "Pieces for Diwali" | probe | no |
| 5 | Nit | Without script (or with `countdown.js` blocked), a page not republished keeps "Order by 20 October for delivery before Diwali" in the header and band after the cutoff and after the end; the band's date has no year | Block `countdown.js`, set the clock past the cutoff | Brief point 7 lets script-off visitors see the date; the header line is the owner's free text | Both stay | `shots/no-script-after-cutoff-360.png` | no |
| 6 | Nit | With five or six tile types at 768 px and up, the last card of the third row is stretched with an empty block under its name (`src/components/home/CollectionTiles.astro:24`). Today there are two tiles | Build with 5 types; open home at 1366 px | Even rows | Photo 306 px beside 489 px (1366), 204 beside 327 (768) | box sizes, screenshots | no |

Result: 0 Blocker, 1 Major, 2 Minor, 3 Nit

## Moved specs

Sound. The fixture build swaps the two data files through a Vite plugin that exists only in
`e2e/l2-1-build.mjs`; `src/` and `npm run build` have no switch for it.

- `l8-1-pages`: the jewellery tile follows D-139 and brief point 10. The expected tiles now come from
  `products.json`, and each tile's photo must load.
- `r1-pages-look` R1P-LOOK-2: follows from the same rule. It now checks every tile's link and page.
- `r1-verfix-ui` VFB-1 removed: `tests/unit/promo-and-tiles.test.ts` holds the exact words (`toBe`) and
  no emoji; the fixture spec holds the words on the built page.
- `l2-1-device`: the two tests that needed today's empty list and today's products now run on an empty
  fixture build, which is also searched for any festival file.
- `playwright.config.mjs` unchanged: `*-device*` is already in the iPhone and desktop lists.

## Empty list (today), real build

No `festival/` folder, no festival mark in any page or script, no "revenue target", CSP check passes
(42 pages). Rosewood appears only as the token declaration that was there before. Compared with the
release before this change (360 px, cold cache): occasion, product and bag pages are about 1 kB
lighter; home is 47 kB heavier with one more request (the added jewellery tile, assumed); `/shop/`
loaded 2 more images (probably because the offer bar no longer pushes them down; not verified).

## Core check

Slow 3G, Android 360: card ₹180 (was ₹199), 2 pieces, subtotal ₹360, delivery free, total ₹360, pay
screen ₹360, one fake-sheet row `TK-2412-D19A` `To Pay` 360, `Match?` YES, `NEW`, one email, then
`CLAIMED PAID`. Desktop, 25 pieces, 5 s delay, double-click on Place order: subtotal ₹4,500, 20% off
₹900, total and pay screen ₹3,600, one row `TK-2412-1AF9`, `Match?` YES, then `CLAIMED PAID`. The email
flags ("PIN not verified", "Fast submit") come from the automated run.

## Suite results

All on slot 21, one worker, 24 Dec.

| Run | Result |
| --- | --- |
| Whole browser suite, `android-small` | 343 passed, 30 skipped, 0 failed (36.1 min) |
| The four changed specs, `iphone` and `desktop` | 76 passed, 2 skipped, 0 failed (7.1 min) |
| `npm test`, unit (vitest) | 1,863 passed, 20 skipped, 0 failed |
| `npm test`, node tests | 88 passed, 12 todo, 0 failed |

L2-1-DEV-1 and DEV-2 are inside the passed counts: they are expected failures and failed as expected.
`check:pii` and `check:scope` pass; `check:pii` lists two report-only lines in `.env.example` and
`.env.production` that were there before.

One hook block while moving the specs: a shell script that edited the test files named the product data
file and was refused. The edits were made with the Edit and Write tools instead, which the hook message
names; no product file changed.

## Later (not done here)

- `tests/unit/promo-and-tiles.test.ts` "is hidden with today's products" still depends on the catalogue.
- The offer bar's words need "full-price pieces" when the new checkout lands (already in the handoff).
