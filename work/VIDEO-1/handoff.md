# VIDEO-1 handoff

**Built:** `src/lib/video-links.ts`, `scripts/video-link.mjs`, `tests/unit/video-links.test.ts`, `work/VIDEO-1/LINKS.md`. New files only; no shared type changed.

**Branch:** this commit sits on `worktree-agent-a63fed50be1008cb4`, on top of the unmerged PB-1 branch (`af9b14e`). Cherry-pick this commit alone onto `release/launch`, then run the tests there.

**Checks (on that base):** build OK; vitest 3427 passed, 1 todo; test:uat 88 passed, 12 todo; seo, deps, pii, urls, csp, content, ui, scope exit 0. `dist/`: 158 files both times; with astro-island uid and buildId masked, only `build.json` differs, in `builtAt`.

**Must be decided:** the goal "the order shows which video" is not met. `collectSignals` in `src/scripts/checkout.ts` sends `source/medium/campaign`, not `content`. The old-order Sheet row has no source column, so DEFAULTS row 31 "Sheet source column" is not true today. Until the checkout sends `source.utmContent`, put the video in `--campaign`.

**Not checked:** brutal-test testers and tk-qa; Playwright; `astro check`; the real Sheet, its email and the live Apps Script; a tap on a link from a phone app; CI (its `npm test` runs before the build, so the built-page test skips there).

**Later:** send `utm_content` with the order; run the built-page test in `check:seo`; move `LINKS.md` into `ADD-CONTENT.md` (brief, step 4).

**Lesson for the lead:** capturing a value and delivering it are two things. Check a tracking goal at the far end (the email or Sheet row), not where the page stores it.
