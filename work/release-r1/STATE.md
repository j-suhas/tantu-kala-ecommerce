# Lead checkpoint — release/r1 (17 Dec 2026)

## Checkpoint 21 Dec 13:10: R1-VERFIX done, VER-1 result FAIL only for banned words
- R1-VERFIX parts A and B merged and pushed (CSP hashes + check:csp, one status spelling, content check in build, UI minors, heading wrap, I-have-paid second-tap fix, old specs on the restyled cart). Whole browser suite android-small + desktop: 432 passed, 3 failed (2 = VER1-LOOK-1, 1 desktop flake that passes alone).
- Open: VER1-LOOK-1 (banned words) waits for the owner to approve `work/CONTENT-2/drafts.md` (#66); apply to `src/data/products.json` only after "approve". Then rerun suites, `work/VER-1/verify.md` to PASS, copy to `work/release-r1/verify.md`, review (tk-reviewer, tk-security for the order-flow edit in checkout.ts), then the Draft release PR (#54).
- Small items left: cart summary text "over 500" comes from `src/config/site.mjs` label (owner-only? no, tk-data scope); Apps Script minors B1 to B4 deferred to R3; iPhone font double fetch and 3G weight to R2.


Read this first after a compaction, a usage-limit stop or a new session.

## NOW (20 Dec 13:30, lead updates this block at every step; the older text below is history)

- Plan: `SPRINT-PLAN.md` (approved 20 Dec, D-132). One release at a time; R1 now. Roadmap: R1, R2, R3 (all of it), launch step, R4 after launch.
- Done today: #52 UAT.md, #68 badge fix, #67 polish merged into `release/r1` (tip 7c6cf65+). #66 descriptions: drafts in `work/CONTENT-2/drafts.md`, waiting for the owner to approve text. R2 briefs in `work/R2/` and tickets #69 to #73 (Backlog, Sprint 2 milestone).
- VER-1 testers all done and merged (reports in `work/VER-1/tests/`): journey 0B/0M, device 0B/0M/8m, look 0B/1M(banned words, waits for owner, #66)/4m, breaker 0B/3M(C1 production CSP blocks the shop filter island; S1 status spelling; C1c same cause)/4m, data 0B/0M/1m. Breaker minors B1 to B4 are in Code.gs: deferred to R3 (one owner push).
- Running: R1-VERFIX Part A (tk-data medium) then Part B (tk-frontend medium) from `work/R1-VERFIX/brief.md`. Then: write `work/VER-1/verify.md` and `work/release-r1/verify.md` (Result PASS only when no Major is open: the banned-words Major needs the owner approval of #66 and the apply step).
- Then: R1-VERFIX if needed, apply approved #66 text, REL-1 (#54) Draft release PR, owner tests and merges R1 into `v2`.
- Worker hook rules: plain `npm ci` in the agent worktree; no `cd &&`, no redirects/heredocs, no compound sed; lead copies files the hook reserves (UAT.md, verify.md). Harness agents get their own worktree and the lead must not create one. A blocked agent that has no changes loses its worktree.
- Chained commands with `worktree remove -f` after `git push` trip the force-push guard: run them as separate commands.
- Usage 13:10: 5-hour 23% (resets 15:50), weekly 12% (resets Sat 26 Dec 18:30). Stops: weekly 75% before Thu, 85% from Fri; 5-hour 70%. Lead context 70%: compact soon, state is here.
- After an offline gap: read this block, `git status` in each worktree, resume a dead agent with SendMessage, then continue.

## The owner's steps (from the kick-off message)

1. Log decisions and test backend: **done** (D-92…D-100; Script ID in OWNER-INPUTS §3).
2. Create `release/r1`, fold 8 branches: **done and pushed** (`merges.md`).
3. Shakedown SD-1: tk-qa plan and all 5 testers done. Judging (`work/SD-1/verify.md`) not started.
4. FIX-1 (now "order intake and checkout fixes", Part B = D-102): built on local branch
   `task/FIX-1-order-intake` (tip: see `git log`), five SD-1 tester commits cherry-picked in. Not
   pushed (the public repo would show the live holes before the owner updates the live script).
   Reviews round 1 done: tk-security approve (Minors fixed: quantity cap 1000, one-line warning,
   storage read, saved tidy bag); tk-reviewer "changes requested" (tests for ACs, qty cap): fixed,
   10 new tests in `e2e/fix1-checkout.spec.mjs`, all fail on old code, pass on new. Unit 57, fake
   backend 17, e2e 56+10, build OK. Next: 5-tester pass (slots 1 to 5, 3 at a time), `verify.md`,
   round-2 review, `review.md`, PR `--base release/r1`, squash into release/r1, log in merges.md.
5. Continue R1 backlog.
6. Release pass, `UAT.md`, release PR, then tell the owner.
Ask at most 3 questions, most blocking first. Report briefly.

## Next, in order

- Testers running for FIX-1 (17 Dec): breaker (slot 1), data (slot 2), journey (slot 3). Then device
  (slot 4) and look (slot 5, cart page only; photos are known). tk-qa judges into `work/FIX-1/verify.md`.
  Reports land on local branches `task/FIX-1-t-<angle>`; cherry-pick them onto the task branch.
- After FIX-1 merges into release/r1: add backlog row S-14 (PII scanner gaps, tests marked `it.fails`),
  and `pr-watch.md` is written (work/release-r1/pr-watch.md).

1. After the usage reset: `tk-security` and `tk-reviewer` on FIX-1, then testers on it (FIX-1 needs
   the 5-tester pass), `verify.md`, `review.md`, PR with `--base release/r1`.
2. tk-qa judges SD-1. Cherry-pick tester tests; mark deferred ones `test.fail` / `it.fails`.
3. `work/release-r1/pr-watch.md` (Sourcery comments on #22–#31, #35: PK-1 SVG notes are minor,
   INSTALL.md still says tantu-kala-bot, F-6S brief notes wait for F-6S).

## Owner answers (17 Dec, in chat)

- Photos: real captures of the products, AI used only for background and lighting (D-101). Still
  open: rule wording in `PRODUCT.md`, and what to do about the marks left in the pictures.
- Smaller checkout bugs: fix in R1 (D-102). Done on the FIX-1 branch. Not fixed (R2): order not
  recorded still shows the pay screen.

## Waiting on the owner

- AI marks on product photos (SD-1 look, Blocker). Checked by the lead: `pastel-flower-rakhi-blue`
  has "AI-generated content" printed on it; a four-point sparkle is visible on at least 12 of 26.
  Same files on `origin/main`. PRODUCT.md: real photos only.
- Live v1 checkout bugs: fix the small ones in R1, or leave for R2.
- Paste the new `Code.gs` into the test script, then into the live one. The repo is public and
  `release/r1` already describes the formula hole (FIX-1 brief).

## Where things are

- Worktree `.claude/worktrees/r1-verify` (checked out: `release/r1`; `npm ci` done). The main
  checkout stays on `v2`; the owner's dev server runs there on port 4321 (leave it).
- `release/r1` commits after d5ee23f are local; push with `git push origin release/r1`.
- Browser tests: `TK_UAT_SLOT=<1-9> npm run test:e2e` (never slot 0).
- Test sheet runs need the main checkout (the dev env file is only there).

## SD-1 reports (local branches, not pushed)

| Tester | Commit | Findings | Tokens |
| --- | --- | --- | --- |
| data | 55cb218 | 1 Blocker, 4 Major, 3 Minor | ~167k |
| journey | 8d75005 | 3 Blocker, 3 Major, 2 Minor | ~166k |
| breaker | a9923f5 | 3 Blocker, 4 Major, 1 Minor | ~148k |
| look | 5a73661 | 1 Blocker, 3 Major, 1 Minor, 1 Nit | ~117k |
| device | 3308a66 | 1 Blocker, 6 Major, 1 Minor | ~191k |

tk-qa plan ~97k. Reports are `work/SD-1/tests/<angle>.md` on each branch. The FIX-1 change covers
the SD-1 findings on formula cells and bad item lines.

Device findings (tester's, not reproduced by the lead): offline at submit still says "Order placed";
quantity 3 becomes 13; Remove unreachable at 150% text; bad field shows no visible error; reload
after "I've paid" asks to pay again; pasted phone numbers cut short or wrong; screen reader gets no
confirmation. Also `ARCHITECTURE.md` and `METRICS.md` still say `Awaiting quote` (for tk-docs).

## Hook and kit problems seen (for the owner report)

1. guard-bash blocks plain reads when the text has `>` / `=>` / `2>&1` near `package.json`,
   `scripts/ci/`, `.claude/`: "Blocked by Tantu Kala guardrails: shell commands may not change
   protected files; use Edit/Write inside your scope or hand back to the lead." (tk-qa, data, look).
   It blocked the look tester's wildcard draw (`pick.mjs`), so they had no wildcard rounds.
2. guard-files blocks scratchpad writes for workers: "... is outside the repository. Propose the
   change in your handoff note instead." (journey, breaker).
3. "Blocked by Tantu Kala guardrails: reading or writing .env files is forbidden." also fires when a
   command only names such a file (breaker, lead).
4. `.gitignore` `uat/` had hidden the UAT tools from git (fixed, 82ce278).
5. Testers can't write `work/release-<name>/tests/`; workers can't branch from `release/*`; tk-qa
   "owns the harness" but can't write `scripts/uat/`.
6. No agreed marking for known-failing tests; vitest failures stop `npm test` before the
   fake-backend tests.
7. `verify` lists checks that can't run (`npm run check`, Prettier).

## Checkpoint 17 Dec (late): FIX-1 built, tested, reviewed. STOPPED at 95% of the 5-hour limit.
- `task/FIX-1-order-intake` tip a39f3ca (local only, not pushed; 22 commits ahead of release/r1). `work/FIX-1/verify.md` Result: PASS, `work/FIX-1/review.md` Verdict: approve (tk-reviewer and tk-security, two rounds each). Final suite: Vitest 57, node:test 39, build ok, check:pii and check:scope ok, Playwright 4 projects 311 passed (E4/E4b expectations edited after, both pass).
- Five testers on FIX-1: 0 Blocker, 9 Major, 34 Minor, 9 Nit; all 9 Majors fixed with tests. Tester branches `task/FIX-1-t-{data,breaker,journey,look,device}` are local; screenshots stay there.
- NOT done yet: PR `task/FIX-1-order-intake` -> `release/r1` (needs the branch pushed), pr-watch, merge, merges.md entry, backlog row S-14 (PII scanner gaps), board update.
- WHY NOT PUSHED: the branch and tester reports describe how the live order script can be attacked (formula in a cell; a real product's slug sent with another name and price). Suhas decides: update the live script first, or accept publishing now. The brief is already public on `release/r1` (d5ee23f).
- Batched Apps Script request for Suhas (paste into the TEST script `1MbcMV3D...` per OWNER-INPUTS §3): replace Code.gs with `apps-script/Code.gs` from the FIX-1 branch; Deploy > Manage deployments > pencil > Version: New version > Deploy (URL unchanged). Deploy the site first (name in /pricing.json); then check: (1) name सुहास जयभाये accepted; (2) address `=1+1` stays text in the cell; (3) old cart with sold-out item or quantity 1.5 gives MISMATCH and "CHECK THE ITEMS" in the email; (4) the same order sent twice gives one row. Optionally `npm run uat:sheet` from the main checkout (<= 10 `UAT-` orders). Production script: same paste, his action only.
- Open owner questions: photo marks (leave / re-export / disclose), publish before or after the live script update, PRODUCT.md wording for "AI backgrounds, real product" (propose only on his yes).
- Next after his answer: push FIX-1, `gh pr create --base release/r1 --head task/FIX-1-order-intake` (body from verify.md), pr-watch, squash merge, then continue R1 backlog (F-2, RT-1, F-3, F-4, L1-1, L1-2, L1-4, L7-1, SEO, L8-1, C-1; DZ-2a/2b per D-89..D-91), release pass, UAT.md, release PR to v2; tell him which old PRs to close afterwards (#22, #23, #24, #28, #29, #30, #31, #35 plus any FIX-1 PR).
- Token use so far (rough): SD-1 testers ~915k; FIX-1 review round 1 ~182k; FIX-1 five testers ~830k; round 2 reviews ~240k. Weekly limit 36%.
- Lessons: a tester pass finds more each round (SD-1 then FIX-1 found different Majors), so budget two passes per risky task; run the 4-project suite, not only the 360 px phone (WebKit found a Major); use `min()` for rem widths; a fix that moves a check across the client/server line needs "who can pre-send the key" asked.

## 18 Dec update (owner answered)
- Owner: FIX-1 explained and approved ("go ahead"); photo marks to be removed; he will paste Code.gs into the TEST script and tell me.
- FIX-1 pushed, PR https://github.com/j-suhas/tantu-kala-ecommerce/pull/40 (base release/r1), bound in the app. The body had one wrong sentence about check-pii; corrected in a PR comment (the hook blocks `gh api` edits: "changing GitHub settings through the API is owner-only"; `gh pr edit` fails on token scopes). Next: pr-watch at session start, then squash-merge, merges.md entry, backlog S-14 row.
- Code.gs copy for the owner: `<main checkout>\uat\test-script\Code.gs` (git-ignored; FIX-1 tip a39f3ca, 661 lines, sha256 starts 82aa8f8635dde961). Test script SITE_URL is "empty or unset" (OWNER-INPUTS §3): if unset, orders are checked against the LIVE site's price list, so normal local orders may read MISMATCH; empty means no price check.
- After he says "done": run `npm run uat:sheet` from the main checkout (<= 10 `UAT-` orders), then the four hand checks. The main checkout is on `task/FIX-1-order-intake`; r1-verify is on `release/r1` again (it had been moved to v2).
- Photos: remove the four-point sparkle (bottom-right corner, same size on about 14 of 26 photos) by patching it with neighbouring background on COPIES, regenerate the .webp twins, show before/after for his approval; the "AI-generated content" text (pastel-flower-rakhi-blue, bottom left) and the orange arrow (evil-eye-flower-rakhi-blue) need his original or a re-export. Do not touch the product pixels. Suggest a one-line honest note about AI backgrounds (his call); not checked whether any rule on labelling AI images applies.

## Night of 18 Dec (see NIGHT-PLAN.md and NIGHT-LOG.md; the hourly tick is cron job aa2b87fd, session-only)
- Owner said: pasted the new Code.gs into the TEST script ("deployed"); cleanup of photo marks approved, no re-export; keep working overnight, plan usage across the resets.
- DONE: FIX-1 merged into release/r1 (929e94c, pushed). Backlog row S-14 added. merges.md updated.
- DONE, review pending: **PH-1** photos. Branch `task/PH-1-photo-marks` (c58e29c, pushed): 16 photos (14 jpg+webp pairs with the sparkle, plus crescent-evil-eye and rosebud faint ones), the AI text and the arrow removed. `work/PH-1/verify.md` Result PASS. Needs review.md (tk-reviewer) then merge into release/r1. Two photos left alone on purpose (shankh-blossom-rakhi-purple-peach, pastel-rainbow-rakhi-set: sparkle suspected, not confirmed).
- DONE, verify and review pending: **DZ-2a** design patterns sheet. Branch `task/DZ-2a-patterns-sheet` (74d1dff, local only, checked out in agent worktree `.claude/worktrees/agent-a36bccd72a1b937e3`). Files: `docs/design/mockups/patterns.html`, DESIGN-SYSTEM.md (D-89/D-90), `work/DZ-2a/{measure.mjs,measure.md,design-gates.md,shot.mjs}`. measure: zero failures at 320/360/412 px. design-gates: Floor clean, two Reflex waivers. `[OWNER: ...]` gaps on the sheet: logo file, error colour (borrowed Rosewood, festival-only), sold-out wording, stock max for the stepper, missing-photo state, button/error wording, whether the contact email and handle are live. Primary buttons are Umber because brand terracotta gives 4.05:1 with 16 px text.
- NOT DONE: test-Sheet checks of the new Code.gs (needs `npm run uat:sheet` from the main checkout, which holds the dev env file, plus a browser; the hook blocks naming that env file, so use the npm script only); F-2 and RT-1 briefs and plans; five-tester passes (PH-1, DZ-2a, release pass).
- Hook blocks seen tonight (quoted): (1) a worker agent running `git fetch origin && git switch -c task/... origin/release/r1`: "Blocked by Tantu Kala guardrails: worker agents stay on their own task branch; the lead combines release branches." Fix used: the lead creates the task branch first (`git branch task/<id> release/r1`), the worker runs `git switch task/<id>`. (2) A worker's `cd <worktree path under .claude/> && git switch ... 2>&1`: "Blocked by Tantu Kala guardrails: shell commands may not change protected files; use Edit/Write inside your scope or hand back to the lead." The guard rule matches any `>` (even in `2>&1`) together with a path containing `.claude/`: a false positive; workers must not `cd` or redirect. (3) My own Write into a worktree I had wrongly nested inside r1-verify: "...is owner-only. Propose the change in your handoff note instead." My mistake; removed that worktree. Lead file edits are only allowed inside r1-verify, so PH-1 was done by switching r1-verify to the task branch and back.
- Lesson for the lead: spawn prompts for workers must (a) pre-create the branch, (b) forbid `cd`, `2>&1` and absolute `.claude/` paths, (c) say which base the worktree starts from (agent worktrees start on an old commit, `ea1debd`, not on release/r1). Design tasks: plan must require measure.mjs plus one screenshot per risky piece.
- r1-verify is on `release/r1`. The main checkout is on `task/FIX-1-order-intake` (clean). Do not leave r1-verify on a task branch when a worker needs that branch.

## Checkpoint 00:27 (night of 18 Dec)
- PH-1: DONE and merged into release/r1 (3be31f8, tests ec4330d). Open for the owner: PRODUCT.md line 40 wording vs D-101; whether the site says AI made the backgrounds; two photos left alone (shankh-blossom-rakhi-purple-peach, pastel-rainbow-rakhi-set); crescent-evil-eye has a faint soft patch at 3x zoom.
- DZ-2a: review = changes requested (work/DZ-2a has no review.md yet; the reviewer's text is in the lead's chat only). Findings: Major 1 Rosewood used for every error state (reserved for festival moments only; lead ruled: use Umber border + "!" icon + bold words, keep one [OWNER] note); Minor 2 menu aria-label vs visible text; 3 real product used for the "Sold out" card; 4 header tight at 320 px with real fonts; 5 198 vs 194 text pairs; 6 Terracotta row in DESIGN-SYSTEM still says white-on-terracotta; Nits 7-9. Fix round sent to agent a36bccd72a1b937e3 (resumed). After it hands back: save the reviewer's text as work/DZ-2a/review.md with the fix answers (Verdict stays "changes requested" until a re-check), commit on the DZ-2a branch.
- F-2: brief and plan committed on release/r1 (1f94174). Branch `task/F-2-content-validation` created from it. Agent tk-data started 00:27. Stop line: built, tests pass, committed.
- Next: when the 5-hour window resets (00:40), run RT-1 brief and plan, test-Sheet checks (needs the main checkout's dev env file via `npm run uat:sheet`), then verify passes only if usage allows. MORNING mode from 06:00.

## Checkpoint 00:40 (night of 18 Dec)
- DONE and merged into release/r1: FIX-1, PH-1, DZ-2a (see merges.md). Test-Sheet checks: 5 of 5 pass (test-sheet-checks.md). Owner may now paste the same Code.gs into the LIVE script.
- F-2: built on `task/F-2-content-validation` (1e2d747, worktree `.claude/worktrees/agent-a5cd15fc7daa46b13` still holds the branch). Review by tk-reviewer running. After it returns: save text as `work/F-2/review.md`; remove that worktree (`git worktree remove`), switch r1-verify to the branch, run `npx vitest run`, write `work/F-2/verify.md` (lead ran tests; no tester pass, same ruling as PH-1), commit, merge into release/r1 only if review is approve.
- Builder note from F-2: `scripts/validate-content.mjs` imports a .ts file directly (needs Node 22.18 or newer); CI's Node version must be checked before C-1 wires `--strict` into the build. Default mode exits 0 on today's data (26 legacy warnings, 36 audit warnings); `--strict` exits 1 and says "run task C-1".
- RT-1: tk-data started 00:41 on `task/RT-1-url-builders` (cut from the F-2 branch; merge F-2 first). Live sitemap seed saved in the branch (`work/RT-1/live-sitemap-2026-12-18.txt`, 31 paths; local products match the live ones, 26 and 26). The `_redirects` versus trailing-slash precedence spike is NOT done: wrangler is not installed and installing it is a new dependency; list it in the release UAT as "test on the preview deploy".
- Leftover agent worktrees from FIX-1 and SD-1 testers exist under `.claude/worktrees/agent-*`; clean up in the morning with the owner's OK (they hold local test branches).

## Checkpoint (F-2 review, still night of 18 Dec)
- F-2 review (tk-reviewer): changes requested. Major 1: image-exists check let `".."`, empty names and wrong-case names pass, non-string items crashed the script. Minor 2 legacy-tag detection too loose; 3 `includes` allows self-include, cycles, non-arrays; 4 "only listing" ignored `occasion:any`; 5 no Node version guard (script imports a .ts file, needs Node 22.18+; no `engines`, no `.nvmrc`; draft CI uses node-version 22); 6 collection errors could break default mode before C-1; Nit 7 reserved slugs, placeholder labels need owner approval. Lead sent the whole list to the builder (fix round 1, agent a5cd15fc7daa46b13). Not yet in the review file: when it returns, write `work/F-2/review.md` with these findings and their fixes (verdict stays "changes requested" until the lead re-reads the fix and runs the tests), then `work/F-2/rulings.md` (legacy = no type:/occasion: tag, not "no tags field", because all 26 real products have free tags; overlap = shared over union; the brief forgot self-include and cycles).
- To settle before C-1 wires `--strict` into the build: add `"engines": {"node": ">=22.18"}` to package.json and a `.nvmrc` (owner or lead decision; package.json is outside agent scope) and confirm the Cloudflare build's Node version. Also: no campaign validator yet (NFR-6 names campaigns): a follow-up for L1-4.
- S-14 (PII scanner gaps): brief and plan committed on `task/S-14-pii-gaps`; not started. Spawn tk-qa when a slot is free. RT-1 builder running.

## Latest checkpoint

Read `work/release-r1/CHECKPOINT-1700.md` first (11:40, Friday 18 Dec): rules in force (D-121), what runs, next steps. `CHECKPOINT-1005.md` has the day's decisions D-104 to D-116; `-0920.md`, `-0140.md` and `-0055.md` hold earlier state and the hook-block list.

## Checkpoint 21 Dec, release PR open

Draft release PR #79 (release/r1 into v2) is open. verify.md PASS, R1-VERFIX review approve with notes, UAT.md ready. Descriptions applied after owner approval (D-133 now keeps content work as owner-only tickets #74, #75, #76). Follow-ups for R2: #77 hardening, #78 test isolation. Next: owner tests and merges; then cut R2 from v2 at Sprint 2 planning (27 Dec). Daily tick and scrum tasks continue.

## Checkpoint 23 Dec, review of PR #79 answered

Nine review points fixed, pushed, reviewed (approve) and verified (PASS): `work/R1-PARITY/`. Left as it was until Suhas answers IN-43 to IN-45: promo bar, discount display, struck Rs 79, Gifts & combos tile. R2 plan draft: `work/R2/SPRINT-2-PLAN.md`; nothing in R2 starts before R1 is merged and the plan is approved. Next: owner tests with `UAT.md`.
