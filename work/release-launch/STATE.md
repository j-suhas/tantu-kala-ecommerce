# Launch sprint state (updated 23 Dec 2026, evening)
Release branch: release/launch   Wave: 1

## Done (merged)
- LS-0 set-up, D-134 to D-142 logged, LS-GAP
- DES-R3 part A (#83): festival, cart and checkout, order placed mockups
- SEC-TM: `THREATS.md`, 58 rows, 5 closed today (R-13, R-31, R-52, R-55, R-56), rest assigned to tasks

## In progress
- DES-R3 part B (tk-design): custom, bulk, status, pay link, policies, review, combo and shared states, branch `task/DES-R3-b-requests`
- R2-TESTISO (tk-qa): fix committed, full browser runs under way. The old code already fails some fix1-*, sd1-*, cart-r and r1-pages specs, so "0 failed" in its plan means "no new failure", branch `task/R2-TESTISO-late-orders`
- F-5 (tk-data, Opus): built, branch `task/F-5-pricing-engine` @ 24e98d9; lead re-ran build and 484 unit tests, and recalculated the 75 payable and quote fixture cases with separate code (the 10 refusal cases were not recalculated). Data tester: 0 Blocker, 0 Major, 2 Minor. Breaker: 0 Blocker, 4 Major, none reachable on the site today. Fix round 1 running with the builder; built pages are identical to release/launch except the bag's rounding code. Then journey, device, look, tk-qa, tk-security and review

## Next (briefs and approved plans are in `work/<ID>/`)
- DEP-1, CTR-1 (after F-5 and SEC-TM), CONTENT-FW, L7-1 (after DEP-1), CI-E2E (after R2-TESTISO)
- Then wave 2: R2-HARDEN, L2-1, F-6, API-1

## Blocked
- none

## Needs Suhas
- Before anyone orders on a Cloudflare preview: nothing found in the repo stops a preview build from sending orders to the PRODUCTION script (R-43). Set `PUBLIC_ORDER_WEBHOOK_URL` for preview builds to the test script in Cloudflare. PB-1 adds a build check. Until then, browse previews but do not place orders there

- After the release PR is merged: close task PRs that GitHub still shows as open, because the lead merges locally (so far 83)

## Test Apps Script
- not pushed yet this sprint

## Carry into later briefs
- F-6: `Code.gs` must use the F-5 whole-number rounding and run `tests/fixtures/pricing-cases.json`; remove the "changes no price" unit test, which compares with the old rounding. Until F-6 is live, new products should use a discount of 5, 10, 12, 15, 20, 25, 30, 33, 35, 40, 50, 60, 75, 80 or 90%: at others, such as 18% or 45%, site and Sheet can disagree
- L3-1: "Add ₹X more for free delivery" must stay true after the automatic offer (₹500 of full-price goods says ₹199, but ₹199 more triggers 20% off and lands on ₹560). ₹700 in the bag needs ₹48 more, not ₹39 (mockup corrected); treat `empty-cart` as the empty bag; hide the offer on quotes
- PB-1: the settings validator covers the PB-1 rows of the table in `work/F-5/tests/breaker.md` ("Who should refuse each odd input")
- LAUNCH-CHK: the new order script goes live before or together with the new site, never after (F-5 finding B3)

## Known
- CodeQL has scanned only `main` so far (one run, 0 alerts). It has not looked at `v2` or `release/launch`.
- The CI browser job is cancelled at 20 minutes on every PR until CI-E2E is merged.
- All priced pieces carry a 10% sale. Under D-64 (K-3) the automatic 20% offer never applies to them, so the promo bar would promise something no bag can get. L2-1 shows the bar only when at least one piece can get the offer.

## Added to the Now list by the gap review (LS-GAP)
- CTR-1: API contracts were in LLD-05 but no task owned them; F-6 and API-1 both need them
- OPS-MENU: owner menu actions and scheduled jobs (OPS-3, OPS-8, LLD-06 §6 and §7) had no task
- CI-E2E: the CI browser job is cancelled at 20 minutes on every PR
- DEP-1: Dependabot #80 and #81 (Suhas's request)
- Folded into existing tasks: CHK-12, CHK-13, T14 switch (L3-1); PG-4, T12 (L8-2, ROB-1); NFR-5, SEO-11 (L6-3); SEO-5, SEO-6 (SEO-B); D-139 promo bar, card signal and home tiles (L2-1); ₹79 strike (L3-1)

## Hook blocks (stopped, not worked around)
- Lead: reading the test Apps Script push script was blocked; only its exact run command is allowed
- Lead: a search that named an env file was blocked
- tk-design: temporary scripts in `test-results/` are outside its write scope. Briefs now give `work/<ID>/` for these
