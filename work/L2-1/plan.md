# Plan: L2-1, festivals as data
Brief: `work/L2-1/brief.md`   Agents: tk-data (A), tk-frontend (B)   Model: default

## Step 1 (A): campaign logic, tests first
Files: `src/lib/campaign.ts`, `tests/unit/campaign.test.ts`
Verify: `npx vitest run tests/unit/campaign.test.ts` fails before the code and passes after.

## Step 2 (A): config and build check
Files: `src/config/campaigns.mjs`, `scripts/validate-content.mjs`, its unit test
Verify: each invalid fixture fails with its message; the empty list passes; `npm run build` exits 0.

## Step 3 (A): can anyone get the offer?
Files: `src/lib/campaign.ts` or `src/lib/pricing.ts` (new function only; `computeTotals` and `priceInfo` are not touched)
Verify: unit test with today's catalog (no) and one full-price fixture (yes). Commit, handoff, stop.

## Step 4 (B): festival page and countdown
Files: `src/components/campaign/{CampaignHero,CutoffCallout}.astro`, `src/scripts/countdown.ts`, `src/pages/occasions/[occasion].astro`
Verify: browser test with a fixture campaign and a fixed clock for the five moments in the brief.

## Step 5 (B): header lines and bag warning
Files: `src/components/{Header,CutoffBanner}.astro`, `src/scripts/cutoff-banner.ts` (removed), `src/pages/cart.astro`
Verify: empty list gives no banner in `dist/`; warning appears for a late fixture estimate and the total is unchanged.

## Step 6 (B): cards and home tiles
Files: `src/components/ProductCard.astro`, its callers that pass `pill`, `src/components/home/CollectionTiles.astro`
Verify: no "% off" pill in `dist/` cards; tiles match the data; screenshots at 360 and 1280 px compared with the mockup.

## Done when
- Build, `npm test` and every `check:*` pass; browser spec passes on android-small, iphone and desktop; `work/L2-1/gates.md` and `handoff.md` written. Commit, do not push.

Approved: lead, 23 Dec 2026
