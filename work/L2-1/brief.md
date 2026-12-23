# Task brief: L2-1, festivals as data, and one honest discount signal

Rewritten by the lead on 23 Dec from `work/R2/L2-1/brief.md`. This version wins.

- Requirement IDs: CMP-1, CMP-2, CMP-3
- Role: tk-data (part A), then tk-frontend (part B)   Release: launch   Risk: medium (dates, prices on cards)   Size: M
- Branches: `task/L2-1-a-data`, then `task/L2-1-b-pages` · PR base: `release/launch`
- Depends on: F-5 (settings), L7-1 (layout files)
- Mockups: `docs/design/mockups/festival-landing.html`, `homepage.html`, `patterns.html`

## Decisions quoted

> D-120: Rakhi is only the default season; changing it is one data-file change.
> D-139: promo bar kept; one discount signal per card; home tiles follow the mockup, with Gifts & combos hidden until combo data exists.
> D-141: festivals ship as data-driven frameworks, hide when empty, are tested with fixtures.
> D-64 K-3: order offers apply only to full-price items.

DEFAULTS row 17: the promo bar shows only when at least one piece can get the offer. Row 21: ordering stays open after the cutoff.

## Part A: data and logic (tk-data)

1. `src/config/campaigns.mjs`: a list using the existing `Campaign` type in `src/lib/types.ts`. It ships empty. Comments tell a non-technical person how to add one.
2. `src/lib/campaign.ts`: pure functions that take `now`: which campaign is active for an occasion, before or after the cutoff, time left in days and hours, and whether an estimated delivery lands after the end. Times are India time.
3. A build check in `scripts/validate-content.mjs`: start before cutoff before end, known occasion, unique ids, no two active campaigns for one occasion at once, banner at most 80 characters. **`revenueTarget` in this file is an error** (R-21: it would be public).
4. A pure function that says whether any visible, orderable, full-price piece can get the automatic offer.

## Part B: pages (tk-frontend)

5. `/occasions/<occasion>/` as in the festival mockup, all five states. No active campaign: the page as it is today, with no Rosewood.
6. The announcement line in the header shows the active campaign's banner. The old hard-coded Raksha Bandhan line goes. The promo bar shows only when part A's function says yes.
7. Countdown in one small external script: hidden from script-off visitors, who see the cutoff date. It replaces `src/scripts/cutoff-banner.ts`. No script is loaded on pages without a campaign.
8. Bag page: a plain warning when the order may miss the festival. It never blocks and never changes a total.
9. Cards: the struck old price stays and the "10% off" pill goes, everywhere cards appear.
10. Home tiles: chosen from data. A type's tile shows when a visible product of that type has a photo. Gifts & combos shows only when a product has `includes`.

## Threats

- R-21: no revenue target in the repository or the built site. Test: the build check rejects it, and `dist/` does not contain the word.
- Banner and campaign text is escaped by Astro. No `set:html`. Test with `<b>` in a fixture banner.

## Acceptance criteria

- [ ] Empty list: no banner, band, countdown script or Rosewood in `dist/`.
- [ ] With a fixture campaign, tested at: a minute before start, before the cutoff, under 24 hours, a minute after the cutoff, after the end.
- [ ] A visitor whose phone is set to another time zone sees the same cutoff moment.
- [ ] Each invalid entry fails the build with a message that says what to write instead.
- [ ] With today's products the promo bar is hidden; with one full-price fixture piece it shows.
- [ ] No sideways scroll at 320 to 1280 px, targets at least 44 px, reduced motion respected, `design-gates` and mockup parity recorded.
- [ ] `src/data/products.json` is unchanged.
