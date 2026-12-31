# Plan: SHOP-FIX

Approved: lead, 31 Dec 2026, inside the night work Suhas asked for (fix every functional issue; D-144).

1. Fresh check of every page and control (brief, last section). Write `work/SHOP-FIX/findings.md`: number, level, steps, seen, expected, proof,
   and a second list "for the drawings". Commit.
2. For each fault (known and new): a failing test first, then the smallest repair. One commit for each group.
3. Checks: `npm test`, `npm run test:uat`, all `check:*`, the shop, page, header and request browser specs on android-small, iphone and desktop.
4. `work/SHOP-FIX/handoff.md`: what changed, what was found and not repaired and why, screenshots looked at. Commit, do not push.
