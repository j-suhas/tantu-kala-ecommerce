# Verify: VER-1 release R1 (21 Dec 2026)

Branch `release/r1`. Testers (kit v4): journey, device, look, breaker, data; reports in `work/VER-1/tests/`.
Fix task: R1-VERFIX (`work/R1-VERFIX/`), parts A and B merged on 21 Dec.

## Findings and what happened

| # | Sev | Finding | State |
| --- | --- | --- | --- |
| 1 | Major | Production CSP blocked Astro's inline loader, so the shop filter island never started on the built site (8 pages). The dev server has no CSP, so no earlier test saw it. | Fixed: the build hashes inline scripts into `dist/_headers`; `check:csp` fails if one is not covered; `e2e/ver1-breaker-csp.spec.mjs` 4 of 4 pass on a production build served with those headers. |
| 2 | Major (latent) | Status `sold-out` and `hidden` (as ARCHITECTURE 3.1 spells them) were read as available. | Fixed: one spelling, hidden is not a product, an unknown status is sold out and fails `check:content`. 2 red unit tests now pass. |
| 3 | Major | Banned words (exquisite, curated) on 3 product pages, and "nestled" in two more descriptions. | Fixed on 21 Dec after the owner approved the five rewrites in `work/CONTENT-2/drafts.md` (commit d2daab4). `VER1-LOOK-1` passes on android-small and desktop; `check:content` and prose-lint show 0 errors. |
| 4 | Regression found by the lead's full run | A quick second tap on "I've completed the payment" followed a footer link (the thank-you view is shorter), left the page and lost the claim, so the sheet row stayed NEW. Found by the older spec J15 after the F-4 footer merge. | Fixed: the second tap is swallowed for 700 ms. J15 passes. |
| 5 | Test debt | Older specs still used the pre-restyle cart markup (`.card`, `a[href="/cart"]`); the cart itself was fine. | Fixed: specs use the restyled markup. |
| 6 | Minor | Promo bar "over" vs the rule "or more"; gift emoji; header and footer 12 px from the edge on desktop; sold-out page "Price soon" with no source; Escape does not close the menu; 17 px WhatsApp link; two product pages scroll sideways at 320 px with 200% text; cart spelling. | Fixed (R1-VERFIX part B plus the heading wrap). The cart summary still says "over ₹500": the text lives in `src/config/site.mjs`. |
| 7 | Minor | Apps Script: payable accepted as text, line breaks in shipping, subtotal and note can forge lines in the owner email, subtotal and coupon never checked (B1 to B4). | Deferred to R3 so the owner pushes `Code.gs` once. Tests are marked todo. |
| 8 | Minor | iPhone engine fetches both fonts twice (199 KB); `/shop/` is 1.45 MB; cart layout shift 0.58 on Slow 3G; Add buttons dead with JavaScript off. | Deferred to R2. The 3G numbers were measured on the dev server; remeasure on a production build. |
| 9 | Minor/Nit | Crossed-out ₹79 next to FREE shipping and the line "usually within a few hours" have no recorded owner decision; product name "Triple Shankh Blossom Rakhi - Pink " has a hyphen and trailing space; one OG image still shows the tip of the AI sparkle; mixed colour/color in descriptions. | Owner-only tickets #74, #75, #76 (D-133); none blocks the merge into `v2`. |

Money: totals 162, 562, 879, 440, 3,060 and 3,924 agree on screen, in the UPI link, in the POST and in the sheet row (`Match? YES`) on Android, iPhone and desktop.

## Checks run on the merged branch (lead, 21 Dec)

- `npm run build`: 40 pages. `npx vitest run`: 387 passed. `npm run test:uat`: 48 pass, 0 fail, 10 todo.
- `check:seo` 0 errors (1 old title-length warning), `check:urls` 31 OK, `check:pii`, `check:deps`, `check:content`, `check:csp` (40 pages), `check:scope`: all OK.
- Browser specs, android-small: see the line "Browser suite" below.
- iPhone engine: the known limits the testers listed remain (three tests that need Tab to focus a link, the double font fetch). The other iPhone specs failed only when two projects ran in parallel against one fake sheet and pass one at a time (last iPhone run before the final fixes: 33 passed, 3 skipped).

Browser suite, final (21 Dec, after the owner-approved text): (a) android-small and desktop together in one command, one worker: 429 passed, 147 skipped, 6 failed. All 6 were desktop order and money tests that read the fake sheet's last row and found another order (879 instead of 162). Rerun alone they pass (8 of 8). (b) Desktop project alone, whole `e2e/`, one worker: 168 passed, 123 skipped, 0 failed. android-small had 0 failed in (a). Reading: the failures come from fake-sheet state left over between projects in one invocation (a test-isolation problem), not from the shop code; this is my reading and I did not find the exact leak. It happened in the first run too (one desktop test). Follow-up: ticket R2-TESTISO. `retries` is 0 on purpose.

## Update 23 Dec: review fixes (R1-PARITY)

The nine points of the 22 Dec review are fixed. Full results: `work/R1-PARITY/verify.md`. Code review: `work/R1-PARITY/review.md` (approve). All four device projects ran in full; the only failures left are the four known iPhone ones listed there. Built against mockup: `work/release-r1/MOCKUP-PARITY.md`.

Result: PASS

Reason: every Major is fixed and has a test; the last one (banned words) was fixed with the owner-approved text and `VER1-LOOK-1` passes. Open Minors are deferred or owner-only, listed above. Reviews: `work/R1-VERFIX/review.md` (approve with minor notes, tk-reviewer and tk-security). Caveat: the cross-project fake-sheet leak above is unexplained.
