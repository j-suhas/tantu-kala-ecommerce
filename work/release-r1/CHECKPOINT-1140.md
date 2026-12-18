# Checkpoint 11:40, Friday 18 Dec 2026 (supersedes CHECKPOINT-1005 for the running state)

## Rules in force now
- D-121: the owner works in other chats. Lead's share of the 5-hour window stays under 70%: no new agent at 70%, at most two agents at once (one above 50%), light work first. Weekly target (about 90% at Saturday 19 Dec 18:30 local) only if his use allows.
- D-110 R1 = preview storefront without checkout; D-112 two testers (device, look) per page or UI task, full team once at the release pass; D-117 two scrum schedules (daily 08:44, Sunday 09:16, read only); D-118 sprints Sunday to Saturday (Sprint 1 closes Sat 26 Dec); D-119 owner answers 8:00 to 21:00; D-120 Rakhi is only the default season until he picks one (other products' data is not uploaded yet).
- Hooks: task branches are never merged into (rebase or cherry-pick only); testers' branches are brought in by cherry-pick; read-only roles cannot commit; commands with redirects are blocked.

## State of `release/r1` (pushed)
Merged and verified: FIX-1 (earlier), PREACT-1, C-1b, ADR-007, DOCS-sync, DZ-2b-lite, WIRE-1 (CI and Dependabot drafts in `work/WIRE-1/`), L1-1a (catalog and filter functions), F-3 (tokens, self-hosted fonts, CSP, fix round 1: six Majors fixed). After the F-3 merge: build 32 pages, 355 unit tests, 39 UAT pass, seo-lint 0 errors, no Google font host in dist, check-pii OK.

## Running (11:40)
- tk-test-device (a939a13d31a784d5a) and tk-test-look (a3d1db849f50ac39d) on F-4, branch `task/F-4-lead` (= release/r1 + F-4 cherry-picked + header token 64 px). Reports go to `work/F-4/tests/device.md` and `look.md` on `task/F-4-t-device` and `task/F-4-t-look`. When they finish: cherry-pick their commits onto `task/F-4-lead` (the lead switches r1-verify to it first, then back), fix the Majors (resume the F-4 builder adcbf4a5834707b85 or fix directly), then merge `task/F-4-lead` into release/r1 with `--no-ff`, run build, vitest, test:uat, check-pii.

## Next, in order (briefs and plans approved, in `work/<id>/`)
1. DZ-2c redraw of shop listing, about, contact, 404 mockups (tk-design); L1-2 product page (tk-frontend, needs F-4 merged). Two agents at a time.
2. L1-1b shop pages and filter island (needs L1-1a done, F-4, DZ-2c), L8-1 home, about, contact, 404 pages (needs F-4, DZ-2c), CART-R cart restyle (needs F-4).
3. UAT-1, VER-1 (full tester team), REL-1 (release PR to `v2`, merge commit, needs verify.md PASS and UAT.md).
Branch cutting: each task branch from release/r1 when it starts (`git switch -c task/<id>-<slug> release/r1`), the builder gets `git switch task/<id>-<slug>`.

## Open owner items (tickets on the board)
OWN-CI #57 (add the CI and Dependabot files under `.github/`, steps in the ticket), OWN-NODE #55 (Cloudflare build on Node 26), OWN-ALERTS #56, OWN-PHOTOS #58 (jewellery and decor photos, else those home tiles are hidden), `[OWNER]` markers (D-114). The stale PRODUCT.md "Current goal" is proposed in `work/DOCS-sync/goal-proposal.md`.

## Known limits
F-3 ruling F3-R9: the rupee sign in Fraunces comes from the system font (U+20B9 removed from latin-ext range). `e2e/fix1-device.spec.mjs` DEV-3 is an expected failure caused by page bodies, fixed by the page tasks. The offline "Order placed" gap is R3 (D-30, D-64). Agent worktrees under `.claude/worktrees/agent-*` are not cleaned (owner OK needed).

## Update 11:57
- F-4 merged into release/r1 (tip 23cba77, pushed) after fix round 1: build 32 pages, 355 unit tests, 39 UAT pass, F-3 and F-4 tester specs pass, check-pii OK. F-3 and F-4 tickets closed. Carried Minors are in `work/F-4/verify.md` (negative cart badge goes to CART-R; breadcrumb on a real page is re-tested by the page tasks).
- Running (two agents, the cap while the owner works elsewhere): tk-design a150d5b9f8d66bbe5 on `task/DZ-2c-redraw` (mockups), tk-frontend a43c8cbe221d8c09b on `task/L1-2-product-page` (product page). Window 17% at 11:55, weekly 68%.
- Handling a finished builder branch: cherry-pick tester commits onto a lead branch `task/<id>-lead` cut from release/r1 (branches that agents hold checked out cannot be switched to; merging into task branches is blocked by hook), fix Majors there, write verify.md and review.md, merge with --no-ff.
- Next after those two: L1-1b (needs DZ-2c merged), L8-1 (needs DZ-2c), CART-R; then UAT-1, VER-1, REL-1.

## Update 12:15
- Merged into release/r1 (pushed, tip after fb3c515): DZ-2c (mockups, verify PASS, review approve). Tickets 41, 42, 43, 44, 45, 46, 47, 65 closed; new tickets: 65 DZ-2c (closed), 66 CONTENT-2 (reword six product descriptions with banned words; backlog).
- Running (two agents): tk-frontend a43c8cbe221d8c09b on `task/L1-2-product-page` (product page), tk-frontend ab676d801b54aee7f on `task/L1-1b-shop-pages` (shop pages and filter island). Window 32%, weekly 70% at 12:12.
- Rulings: the built header, menu and footer are the reference for all pages (not the mockups). Carried findings are appended to the L1-1b and L8-1 briefs.
- When a builder hands back: create `task/<id>-lead` from release/r1, cherry-pick the builder commits (the builder branch is checked out in the agent worktree), then 2 testers (device, look; slots 5 and 6) on the lead branch, cherry-pick their commits, fix Majors, write verify.md and review.md, merge --no-ff, run build, vitest, test:uat, check-pii, push, close the ticket with a state comment.
- Next to start when a slot frees: L8-1 (home, about, contact, 404; branch task/L8-1-home-pages, cut from release/r1; needs F-4 and DZ-2c: ready), then CART-R (task/CART-R-cart-restyle; the badge count fix for a damaged cart in src/lib/cart.ts goes there), then UAT-1, VER-1, REL-1. CONTENT-2 needs tk-content then tk-brand then owner approval (cheap, lane C).
- Context of this session was 86% at 12:12 (auto-compact at 92%).

## Update 12:30
- L1-2 (product page) is BUILT on `task/L1-2-product-page` (commits 1e158ac, 2a21a3b), not merged and not tested by testers yet. Open: seo-lint has 61 errors only because `/shop/rakhis/` and `/occasions/raksha-bandhan/` do not exist until L1-1b is merged (expected); `test:uat` `fix1-data.test.mjs:109` failed in the builder's worktree with and without its changes (check on release/r1: it passed 39/0 at 11:55); the spec is at `work/L1-2/l1-2-product.spec.mjs` (hook blocked `e2e/`) and must be moved into `e2e/` by the lead with the catalog path inside it fixed; the builder left a preview server on port 4401; ProductCard is shared and changed by L1-2 and L1-1b (merge conflict risk: merge L1-1b then L1-2, resolve by keeping both changes).
- Plan: test L1-2 together with L1-1b on one lead branch (`task/L1-2-lead` cut from release/r1, cherry-pick L1-1b then L1-2 builder commits), 2 testers (device, look) once for both, then merge.
- Running (two agents): L1-1b (ab676d801b54aee7f, `task/L1-1b-shop-pages`) and L8-1 (af2f5b6adeab8a5a6, `task/L8-1-home-pages`; told not to edit ProductCard and friends). Ticket 49 (L1-2) set to In review.
- After these: CART-R, UAT-1, VER-1, REL-1; CONTENT-2 (ticket 66).

## Update 12:40
- L8-1 (home, about, contact, 404) BUILT on `task/L8-1-home-pages` (34d2189), not merged: spec passes 15/15 on android-small and iphone, `check:seo` has 2 errors (links to /shop/ until L1-1b), overflow 0 at 320 to 768 and 200% text. Its spec is in `work/L8-1/l8-1-pages.spec.mjs` with `work/L8-1/playwright.l8-1.config.mjs` (hook blocks e2e/ for builders): move the spec into e2e/ and drop the config. Jewellery and decor tiles are hidden (no photos); handoff lists gaps.
- The "failing UAT test" both builders mention (`fix1-data` quote handling "Pastel' colours please") is a known todo: on release/r1 `npm run test:uat` gives pass 39, fail 0, todo 2 (checked 12:38). Not a regression.
- Leftover preview servers started by builders (ports 4401 and 4363): not mine, left alone; the owner can stop them (Task Manager or restart).
- PLAN: when L1-1b hands back, cut `task/R1-pages-lead` from release/r1, cherry-pick the three builders' commits in the order L1-1b, L1-2, L8-1 (ProductCard conflict between L1-1b and L1-2: keep both changes), move the two specs into e2e/ (fix the catalog path inside L1-2's), run build, vitest, test:uat, check:seo (the /shop/ errors must be gone), check:urls, check:pii, then ONE pass of two testers (device, look; slots 5 and 6) on the combined branch (ruling: combined pass for three page tasks to save tokens), cherry-pick their commits, fix Majors, write verify.md and review.md per task, merge --no-ff, close tickets 48, 49, 50.
- Then CART-R (ticket 51), UAT-1 (52), VER-1 (53), REL-1 (54).

## Update 13:15 (SLOW mode, D-122)
- L1-1b (shop pages and filter island) finished by the resumed builder (commits 1fd6161, 094f73c, 8829bc1 on task/L1-1b-shop-pages). Island gzip about 10.5 KB total (FilterBar 3.5, Preact 4.5, hooks 1.2, client 0.7, preload 0.6), under the 15 KB limit; Preact is about 0.5 KB over the 4 KB assumption.
- COMBINED LEAD BRANCH `task/R1-pages-lead` (checked out in r1-verify) = release/r1 + L1-2 + L1-1b + L8-1, ProductCard conflict resolved by hand (one component, two looks: `summary` = shop list item, `product` = sheet card; scoped styles for the sheet card). Three specs moved into e2e/ (builders' configs dropped). Results on that branch: build 40 pages, 355 unit tests, test:uat 39 pass 0 fail 2 todo, check:seo 0 errors 1 warning, check:urls OK 31 URLs, check:pii OK, check:deps OK, check:content OK; Playwright android-small: 65 specs (L1-2, L1-1b, L8-1, core-order, F-3, F-4) 64 pass at first run, the one failure was the home alt-text test (product-card photos are decorative on purpose after L1-2), test updated, L8-1 spec 15/15; iphone: L1-2, L1-1b, L8-1, core-order 49 pass 1 skip (Tab in WebKit).
- NOT DONE (waiting for SLOW mode to end): ONE shared pass of two testers (device slot 5, look slot 6) on task/R1-pages-lead; then fix Majors, write verify.md and review.md for tickets 48, 49, 50, merge --no-ff into release/r1, close tickets, push. Do not merge before testers.
- Open items to put in handoffs: Home/Car/Office decor chips hidden (no pieces, unapproved labels); card shows the price paid with list price struck through (D-09 open); availability follows data not the mockup's "Made to order"; custom piece links go to /contact; empty occasion pages are indexed (noindex broke check:seo); 3 hook blocks on e2e/ for builders (moved by the lead); leftover preview servers on ports 4401 and 4363 and maybe others from builders (owner can stop).
- Then: CART-R (51), UAT-1 (52), VER-1 (53), REL-1 (54).
