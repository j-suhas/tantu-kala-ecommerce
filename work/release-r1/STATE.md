# Lead checkpoint — release/r1 (17 Dec 2026)

Read this first after a compaction, a usage-limit stop or a new session.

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
