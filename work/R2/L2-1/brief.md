# Task brief: L2-1, campaign config, festival page, countdown, cart warning

- Requirement IDs: CMP-1, CMP-2, CMP-3 (also LLD-01 R-2, LLD-02 campaign blocks)
- Decisions: D-110 (R2 = seasons), D-120 (Rakhi is only the default season; changing it is one data-file change), D-132 (R2 prepares landing pages; links go on videos later; V2 shop opens after R3), D-104 (live script untouched)
- Role: frontend + data (tk-frontend, tk-data)   Release: R2   Risk: medium (date logic, cart text)   Size: M
- Branch: `task/L2-1-campaigns` (cut from the R2 release branch)
- Depends on: F-4 (merged in R1)

## Why

Customers arrive from a video or post for one festival. They need a page for that festival, a clear cutoff, and a warning if the cart may miss it. One config file must drive all of it, so a new festival is data, not code.

## What to produce

1. `src/config/campaigns.mjs` (does not exist today): `{ id, name, occasion (a slug from taxonomy.mjs), start, cutoff, end, bannerText, capacityUnits?, revenueTarget? }`, checked by a build-time validator (start <= cutoff <= end, known occasion, unique ids). An empty list is valid and renders nothing (CMP-1).
2. `/occasions/<occasion>/` becomes the festival page while its campaign is active: Rosewood band (`CampaignHero`), `CutoffCallout`, then the existing occasion pieces. Off-season it shows everyday pieces and the next festival date (LLD-01 R-2). Rosewood styling only inside campaign blocks (CMP-2).
3. `AnnouncementBar` in `StoreLayout` shows the active campaign banner; none when inactive.
4. Countdown script `src/scripts/countdown.ts` (visitor's clock, loads on visible, disappears after cutoff, text still readable with JavaScript off). It supersedes the existing `src/scripts/cutoff-banner.ts`.
5. Cart warning on `/cart/`: if the visitor's clock is past the cutoff, or the estimated delivery (existing `delivery.ts`) is after the festival end, show a plain warning. It does not block the order and never changes a total (hard rule 5).
6. Unit tests for the validator and the "is active / is past cutoff" function (pure function in `src/lib/`, takes `now` as an argument).
7. `capacityUnits` and `revenueTarget` are accepted by the config but NOT enforced or shown in R2 (needs the backend, `campaign.remaining`, R3). Say so in the handoff.

## Files

- Create: `src/config/campaigns.mjs`, `src/lib/campaign.ts` (+ test), `src/components/campaign/{CampaignHero,CutoffCallout}.astro`, `src/scripts/countdown.ts`, `e2e/l2-1-campaign.spec.mjs`, `work/R2/L2-1/{plan.md,handoff.md}`
- Change: `src/pages/occasions/[occasion].astro`, `src/layouts/StoreLayout.astro` (AnnouncementBar), `src/pages/cart.astro`
- Not to touch: `src/lib/types.ts` (a new type goes back to the architect as its own task), `products.json`, `apps-script/*`, `package.json`, `public/_headers`, `.claude/`, `.github/`

## Done means

- [ ] `npm run build`, `npm test`, `check:urls`, `check:seo`, `check:content`, `check-pii`, `check-deps` pass; the spec passes on `android-small` and `iphone`.
- [ ] With an empty campaign list the built site has no banner, no band, no countdown (diff against R1 output for those pages).
- [ ] With one test campaign (a fixture, not shipped): banner and festival page show; with the clock set before cutoff the countdown shows days and hours; after cutoff it is gone; the cart warning appears for an item whose estimate lands after `end`.
- [ ] An invalid config (cutoff before start, unknown occasion) fails the build with a clear message.
- [ ] No horizontal scroll 320 to 768; tap targets >= 44 px; reduced motion respected; the countdown has an accessible text label.
- [ ] Zero JS on pages without a campaign block.

## Needs from the owner

- Real campaign dates and banner text for any shipped campaign: none exist and none are invented. R2 ships with an empty list or a clearly labelled fixture only. Rosewood band copy is unapproved: use the approved mockup text, else `[OWNER]` markers (D-114).
- Whether the cutoff countdown shows at all while no one can order (D-132: shop opens after R3). Assumption: build it, show it only when a campaign is in the list.

## Estimate

Tokens (estimate, not measured): about 250k. Effort: medium. Reason: date logic needs care, but the pattern is set by the LLDs and the mockup.
