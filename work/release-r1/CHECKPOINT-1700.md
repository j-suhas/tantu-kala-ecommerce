# Checkpoint 18 Dec 16:55 (supersedes CHECKPOINT-1140 for running state)

## Where R1 stands
- Merged into release/r1 (tip is the merge of task/R1-pages-lead, pushed): F-3, F-4, DZ-2c, L1-1a, L1-1b, L1-2, L8-1 and earlier foundations. Tickets closed: F-3, F-4, DZ-2c, L1-1b, L1-2, L8-1. Build 40 pages; 355 unit tests; UAT 39 pass; seo-lint 0 errors; URL registry 31 OK; pii, deps, content OK; browser specs pass on android-small, iphone, desktop (see work/R1-pages/verify.md).
- Carried Minors: ticket 67 (R1-POLISH). Ticket 66 (CONTENT-2: reword six product descriptions with banned words) waits for tk-content, tk-brand and owner approval.

## Left in R1
1. CART-R (ticket 51): cart page restyle, display only, money must not change. Branch task/CART-R-cart-restyle cut from release/r1; brief and plan in work/CART-R/ (Approved). Builder alone, then one tester pair on the money page.
2. Small task: negative or fractional cart badge count (src/lib/cart.ts), not in CART-R (its brief forbids src/lib).
3. UAT-1 (52): work/release-r1/UAT.md checklist for the owner. VER-1 (53): full tester team with two wildcard rounds, work/release-r1/verify.md PASS. REL-1 (54): release PR release/r1 into v2 (merge commit; hook needs verify PASS and UAT.md), then ccd_pr get_status / bind_pr.
4. Before release: the four [OWNER] markers on home (SHOW_OWNER_MARKERS in src/pages/index.astro) go or the owner supplies the facts; owner confirms the delivery line "about 5 to 9 days across India" (site.mjs); 91 work/ files may be pruned (ask).

## Rules in force (owner, by voice, 18 Dec)
- D-124/D-125: slow mode until the owner says go (he will when sleepy: then all open work at full power, many agents). Meanwhile the lead may pick the next pending item: one agent at a time, none above 50% of the 5-hour window, testers one at a time. The cart restyle builder is allowed.
- D-121: owner works elsewhere: my share of the 5-hour window under 70%, at most two agents, one above 50%.
- Hourly tick (cron b706750f, session-only): read usage, one NIGHT-LOG row, push to release/r1 only; starts nothing.

## Handling a builder or tester hand-back (what worked)
- Cherry-pick builder commits onto a lead branch cut from release/r1 (task branches are never merged into). Duplicate file names from two testers conflict (add/add): keep both under different names. After `git cherry-pick --continue` check `git status` for a leftover sequence (`git cherry-pick --quit`) before switching branches.
- Builders cannot write e2e/ (hook); the lead moves specs there. Testers can.
- Stop only idle preview servers from finished agents (check parent and start time); testers' servers end with them. At 16:45 there were none left.

## Owner items on the board
OWN-CI #57 (add .github/workflows/ci.yml on v2, replace dependabot.yml, open one small PR, require checks `checks` and `e2e (android-small)`), OWN-NODE #55, OWN-ALERTS #56, OWN-PHOTOS #58 (jewellery and decor photos; tiles are hidden without them).

## Usage readings
16:45: 5-hour window 10% (resets 21:30), weekly 79% (resets Sat 19 Dec 18:30 local). Lead context was 72% at 16:50.
