# Rulings: PB-2

1. Ruling: built on this branch alone, without the files of OPS-MENU. Why: a hook refuses a merge into a task branch, and the lead said to drop what a hook refuses. `Publish.gs` has its own small frame for windows and faults (`publishTask_`), with other names than `Owner.gs`, so both load together. Cost if wrong: about 40 lines that say the same twice.
2. Ruling: the property names are `DEPLOY_HOOK_TEST` and `DEPLOY_HOOK_PRODUCTION`, picked by `ENV`. A script that also holds the other one refuses, in both directions. Why: R-46 asks it for the test project; the other way round is the same mix-up. Cost: one condition.
3. Ruling: only `https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/...` is called. Why: Cloudflare's page on deploy hooks gives that form (read 24 Dec). Cost: one pattern when Cloudflare changes it.
4. Ruling: when the reply names a branch of the other site (`main` for the test, another one for live), it is not called started. Why: the site she looks at would never change. That live is `main` is from CLAUDE.md. Cost: one condition. **Lead: please confirm.**
5. Ruling: the two offer lists stay JSON text in one cell. Why: the export and the build read it so, and all examples can be pasted. Cost: she types quotes; a small tab for offers would be friendlier. **Lead: please confirm.**
6. Ruling: a name in Settings that no setting reads stops Publish, also a revenue target; only `couriers` may stand there. Why: R-48 and the shared cases refuse unknown names. Cost: she deletes a row.
7. Ruling: an approved review that would not appear on the site (no consent, no product, a phone in it) stops Publish and is named. Why: the export drops it silently and she would wait for it. The step "empty the cell approved" always works. Cost: one bad review holds back a price until that click.
8. Ruling: three minutes between two publishes, by the time in the Publish log. One that was surely not sent does not count. Why: "not in a few minutes". Cost: one number.
9. Ruling: Publish asks once more and shows old and new values. Why: it decides what customers pay. Cost: one click.
10. Ruling: Restore changes the Settings tab only; Publish is a second step. LLD-07 says "and publishes". Why: she sees the values first, and there is one way to the site with one set of faults. Cost: one more click. **Lead: please confirm.**
11. Ruling: Restore offers the last nine that may have been on the site, not only the last. Why: after a bad publish the last one is the bad one. Cost: one number.
12. Ruling: the snapshot holds settings, not reviews. Why: reviews are words of customers, and the log should not keep a second copy. Cost: a review taken away by mistake is approved again by hand.
13. Ruling: no automatic look three minutes later and no email (LLD-07 section 5, 3). Why: the brief asks for a menu item, and a timer needs more permissions here. Cost: she has to choose Is it live? herself.
14. Ruling: Is it live? also compares the settings in `/pricing.json` with the snapshot. Why: the build reads the tab, not the snapshot; the version alone would say "live" for a price nobody published. Cost: one more fetch.
15. Ruling: ten minutes after a publish that did not arrive, its build "probably failed". Why: LLD-07 expects 2 to 4 minutes, not measured. Cost: one number.
16. Ruling: the tab Publish log is made by the first Publish, not by "make missing tabs". Why: `Sheet.gs` is not mine to change. "Empty all tabs" leaves it alone. Cost: one line in `TABS_`.

Confirmed by the lead, 25 Dec: 1 to 16. Since then 1 and 16 are out of date: the branch holds OPS-MENU, and `Sheet.gs` has the tab.

## Round 2

17. Ruling: before the first publish `site.export` answers `SERVER`, `retryable: true`. Why: the build then takes the committed settings and no reviews, with today's build code and contract. Cost: the build says "the order script was busy", and asks three times.
18. Ruling: when there was a publish and its row is gone, changed or not allowed, the answer is not retryable, so the build stops. Why: otherwise the live site would go back to the first prices in silence. A property `LAST_PUBLISHED` remembers the version and a hash for this (true since fix round 1, see 24). Cost: no build of the site works until she chooses Publish, also none for a code change.
19. Ruling: a build gets the last publish that is not `Not sent`; `Started` and `Not known` count. Why: the build asks seconds after the call, before the result is written. Cost: one that never arrived goes out with the next build. She did say Yes to it.
20. Ruling: when `Not sent` cannot be written, the window tells her to type it. Why: otherwise a later build takes a publish that she was told did not happen. Cost: a rare long window.
21. Ruling: reviews still have no snapshot (ruling 12). A build takes the approved ones of that moment, before the first publish none. Why: a review she takes back should not come back from a log. Cost: a tick set by mistake goes out with the next code change.
22. Ruling: one window frame. `publishTask_` runs inside `ownerTask_` and uses its fault words and `ask_`. It adds the Log row and its own first sentence, because "Nothing was changed" says nothing about the site. `Owner.gs` is unchanged. Cost: none seen.
23. (Only for the three minutes and the words of Is it live? since 24.) Ruling: a time in the Publish log that is still to come counts as none. Why: typed by hand, it would be the newest for ever. Cost: one condition.

## Fix round 1 (security review)

24. Ruling: `LAST_PUBLISHED` holds the last ten publishes as version and hash of the settings, the last one first. The build, Is it live? and Publish itself take the row through one function, `lastPublish_`, by version and hash, never by time. Why: R-48; ten, because several publishes in a row can end as `Not sent`. Cost: when a row that says `Not sent` was changed too, the build stops as well; the step is the same, Publish.
25. Ruling: the time is not in the hash. Why: it decides nothing any more, and a changed time should not stop the site. Cost: windows can name a wrong time.
26. Ruling: rows in the log without the property (a copy of the Sheet, or a deleted property) stop the build. Why: nobody can prove them. Cost: one Publish.
27. Ruling: on `main` a JSON answer counts as "nothing from the Sheet" only with the source `fallback`, `defaults` or `sample`; a missing or unknown source stops. This is stricter than the order. Why: a page that is not ours should not open the way for old prices. Cost: a new source name must be added there, and only matters while the Sheet is away.
28. Ruling: the address of the public site for that look is the committed `PUBLIC_SITE_URL`, not a variable of Cloudflare, as for the other addresses of `main`. Cost: none seen.
29. Ruling: `tests/unit/live-build-fallback.test.ts` skips the tests for `main` until the patch is applied, then they run by themselves. Why: the branch would be red without it. Cost: the lead must look that nothing in that file is skipped after applying.

Confirmed by the lead, 25 Dec: 24 to 29. The switch of 29 is gone, the patches are applied.

## Fix round 2 (code review)

30. Ruling: before the first publish Is it live? says only "Nothing was published yet, choose Publish", whatever the site answers; only made-up data comes first. Why: every other text named a fault that was none. Cost: a missing `BUILD_TOKEN` at Cloudflare is noticed after the first publish, not before.
31. Ruling: in the first ten minutes a build that ended less than two minutes after the publish counts as an earlier one. Why: it was running already and asked the Sheet too early; "did not answer, publish again" would be wrong once more. Cost: in a real fault she reads "Not yet" first; after ten minutes the exact text comes.
32. Ruling: one waiting time, ten minutes, in all windows and the README, and "Not yet" names the clock time. Why: at five minutes nobody can say more than "Not yet". Cost: she may wait longer than needed until the real time is measured (step 10).
