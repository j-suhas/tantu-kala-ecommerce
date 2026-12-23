# R2 plan, draft for Suhas (23 Dec 2026)

**Goal:** the shop is ready for the next festival. One settings change moves the store to a new season, a shared link shows the right photo and price, and each video can have its own link.

**Status:** proposed. Building starts after R1 is merged into `v2` and Suhas approves this plan. Task size and token numbers are estimates.

## Order of work

At most two agents at once. Tasks in the same wave do not change the same files, except where noted.

| Wave | Task | What you get | Size | Waits for |
| --- | --- | --- | --- | --- |
| 1 | #78 R2-TESTISO | The full browser test gives a result we can trust in one run | S | R1 merged |
| 1 | #69 L7-1 | Link previews with photo, name and price; sitemap; search data; remembers where a visitor came from | M | R1 merged |
| 2 | #77 R2-HARDEN | Tests that stop the R1 fixes from being undone | S | #78 |
| 2 | #70 L2-1 | Festival page, cutoff countdown and cart warning, all from one settings file | M | #69 (shared layout) |
| 3 | #71 SEASON-1 | One value changes the home page and shop order to the new season | M | #70 |
| 3 | #72 VIDEO-1 | A link for each video that opens the right page | S | #69, #70 |
| 4 | #73 L1-4 | Collection pages that fill themselves from product tags | S | #71 (both change the home tiles) |
| 5 | Full verification, review, your test checklist, release PR | | M | all above |

Wave 1 and 2 aim at Sprint 2 (27 Dec to 2 Jan), waves 3 to 5 at Sprint 3 (3 to 9 Jan).

The five task briefs together estimate about 1.0 million tokens (L7-1 300k, L2-1 250k, SEASON-1 220k, L1-4 130k, VIDEO-1 100k). #77, #78 and the final verification are extra.

## Corrections to the briefs before work starts

- Cards are now one component, `src/components/ProductCard.astro`, fed by `src/lib/catalog.ts` (R1-PARITY). SEASON-1 already names the right path; an earlier version of this plan said otherwise.
- L7-1 asked for a new sitemap file. The site already builds one, so the brief now says to check and extend that one (corrected 23 Dec).
- #77 and #78 now have briefs in `work/R2/`. For #78 a likely cause was reproduced: an order still on its way survives a reset of the test sheet.
- The promo bar and the campaign banner must not show together. L2-1 settles this after Q1.
- Search data must say the same as the page. The page says "Made to order"; L7-1 needs a matching availability value, checked against Google's current documentation.
- `check:seo` and the new parity spec `e2e/r1-parity.spec.mjs` run on every R2 task.

## Not in R2

- Product text, photos, product lists and combo sets: owner tickets #74, #75 and #76 (D-133).
- The first non-Rakhi products. The code accepts them; choosing them is yours.
- Checkout, order recording and request forms: R3.

## What only you can answer

1. Q1 to Q3 of the PR #79 review. They change the promo bar, the card price and the home tiles, which waves 2 to 4 touch.
2. For #73: which two or three collections, and their names. Without an answer, the task ships with [OWNER] markers.
3. For #71: may people still order a piece out of its season? The brief assumes yes, with a note on the page.

## Risks

- A late R1 merge moves every date.
- Several tasks change the home page, so they run one after another.
- Real WhatsApp and Instagram previews can only be checked on a public preview link, by you.
