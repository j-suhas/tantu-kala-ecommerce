# Handoff: L8-2

- Branch / PR: `task/L8-2-policies`, not pushed, no PR (as briefed)
- Status: done, with owner and lead items below

## Done
- `/shipping-returns/` rebuilt, new `/privacy/` and `/terms/`, one layout (`src/components/policy/PolicyPage.astro`).
- `SellerDetails` on the three pages and `/contact/`, `DeliveryTerms` fed by `SITE.shipping`.
- Privacy and Terms in the footer; both are in the sitemap; titles and descriptions set.

## Not done / known gaps
- Fix round 1 (lead's wording, one `[page, field, marker]` test, `Base.astro` deleted) is in; screenshots are retaken by the lead.
- URL registry lines and the spec's move to `e2e/` were done by the lead.

## Parity with `docs/design/mockups/policies.html`
| Mockup | Built | Note |
| --- | --- | --- |
| One column, 65ch, links to three pages on top, current one filled | same | |
| "Last updated" with marker | same | from `legal.mjs` |
| h2 per topic, no script, no accordion | same | |
| Delivery and gift wrap from settings | free delivery today, no wrap sentence | settings have no wrap, charge is 0 |
| Tracking: status page | WhatsApp | no status page yet |
| Damaged parcel marker | own heading, the live 48-hour promise, by WhatsApp | brief, fix round 1 |
| Privacy: requests, reviews, status-page phone match | left out, technical details and device storage added | only what exists |
| Privacy: backup marker | "up to 8 weeks" | brief, R-57 |
| Delivery times | owner marker | D-114 |
| Terms: marker plus embox sentence | marker only | ruling 1 |
| Terms: AI backgrounds | added | D-107 |
| Seller box with place line, WhatsApp button | same | contact page omits the place line it already has |
| Header, footer | the site's shared ones | footer gains Privacy and Terms |

## design-gates
- Floor: ui-lint 0 errors, 0 warnings at 320/360/412 px on the four pages; no sideways scroll at 320 and 360 px with 200% text; links in main and footer at least 44 px; tokens only; no motion; no invented facts (see open items for claims inherited from the brief).
- Reflex: none added.
- Finish: prose width 65ch; more space above headings than below; empty state is the owner marker. WhatsApp/Instagram in-app browser not checked.
- Critique (1-5): purpose 5, hierarchy 4, specificity 4, restraint 4, mobile 4, truth 4. Weakest: truth, because of the backup and delivery-time sentences below. Fix: owner confirms them or they change.

## Verified by (real output, after fix round 1)
- `npm run build`: 42 pages, check-csp OK
- `npx vitest run`: see the lead's report for this round
- `npm run test:uat`: 82 tests, 72 pass, 0 fail, 10 todo
- `check:content csp seo urls pii deps scope ui`: exit 0
- `e2e/l8-2-policies`, `TK_UAT_SLOT=7`, android-small: see the lead's report
- Earlier round: ui-lint 0 errors on the four pages, prose-lint 0 errors on the three policy pages

## Not verified
- A filled `legal.mjs` rendered on a real page (tested on the functions only).
- Markers switched off, on a built page (same).
- Phones in hand, in-app browsers, screen reader.

## Open questions (lead / Suhas)
1. Privacy promises deletion on request and 8-week weekly backups. I found no backup or delete code in `apps-script/`. ROB-1 must ship first, or the sentences change.
2. `SITE.upi.payeeName` is a personal name; CX-10 and D-46 say customers see embox. Confirm before `confirmPayee: true`.
3. Delivery times show as an owner marker until given (D-114, IN-35).
4. "A quote holds for 10 days": D-07 says this for bulk; the mockup applies it to custom too.
5. For IN-05: privacy now lists the technical details sent with an order. Have the professional check it.

## Follow-ups for the backlog (not fixed)
- later: announcement bar has "OFF" and an em dash (design-gates Reflex).
- later: the cart strikes through a ₹79 delivery price (`strikethroughFrom`) that is not charged (design-gates Floor 10).
- later: CI or setup note: a new worktree needs `npm ci` before Playwright can start.

## Lesson for the lead
- Concept: a privacy or terms page is a list of claims about code. Check each against what the code does, not against the mockup.
- What to check: privacy against `checkout.ts`, `site.ts` and `Code.gs`; each delivery sentence against `shippingFor`.
- Mistakes: my first test regex (`order by`) also matched "order by hand"; a fixture email tripped `check:pii`; `page.addStyleTag` hangs with JavaScript off (use `page.evaluate`); an unstyled inline link slipped in and the screenshot and tap test caught it.

## Observation
kind: check-caught
skill/agent: tk-frontend, mockup parity
what happened: the approved mockup's privacy text left out data the site sends today, and listed features that do not exist.
what should change: policy mockups get a fact check against the code before approval.
evidence: `collectSignals()` in `src/scripts/checkout.ts`.
