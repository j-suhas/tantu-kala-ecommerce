# Lead checkpoint — release/r1 (17 Dec 2026)

Read this first after a compaction, a usage-limit stop or a new session.

## The owner's steps (from the kick-off message)

1. Log decisions + test backend: **done** (D-92…D-100; Script ID in OWNER-INPUTS §3).
2. Create `release/r1`, fold 8 branches: **done and pushed** (`merges.md`).
3. Shakedown brutal test SD-1: **running**. Report: what worked, hook messages word for word, token use.
4. FIX-1 (Devanagari names + README + safe sheet cells): brief and draft plan in `work/FIX-1/`,
   plan **not yet approved**. One batched "push the test Apps Script" request with exact steps.
5. Continue R1 backlog; stop only for the CLAUDE.md list.
6. Release pass, `work/release-r1/UAT.md`, release PR, then tell the owner.
Ask at most 3 questions, most blocking first. Report briefly.

## Where things are

- Work in the worktree `.claude/worktrees/r1-verify` (checked out: `release/r1`; `npm ci` done).
  The main checkout stays on `v2`; a dev server of the owner's runs there on port 4321 (leave it).
- Commits after the last push are local; push with `git push origin release/r1`.
- Browser tests: `TK_UAT_SLOT=<1-9> npm run test:e2e` (never slot 0).
- Test sheet runs need the main checkout (the dev env file is only there).

## SD-1 status

- Test lead plan done (~97k tokens). Data tester done: branch `task/SD-1-t-data` (55cb218), report
  `work/SD-1/tests/data.md`; ~167k tokens, 72 tool calls, 12.5 min. 1 Blocker (v1 pay screen with no
  recorded order), 4 Major (sold-out in old cart; `Match? YES` with bad item lines, incl. qty 1.5 from
  the product page; no pay-link token type; `sold-out`/`hidden`/`made-to-order` sold as available),
  3 Minor.
- Journey done: `task/SD-1-t-journey` (8d75005), `journey.md`; ~166k tokens, 13 min. 3 Blocker
  (pay screen with nothing recorded; second tab: ₹225 shown, ₹411 charged; old cart orders a
  sold-out item at the stored price), 3 Major (product-page qty 1→3 adds 13; reload after "I've paid"
  asks to pay again; sold-out/hidden → available), 2 Minor.
- All checkout findings are live v1 behaviour; R1 scope says checkout logic unchanged. **Owner
  decision needed:** fix the small client ones in R1 or leave for R2.
- Running: breaker (slot 1), device (slot 4), look (slot 5). Then tk-qa judges →
  `work/SD-1/verify.md`. Usage: 5-hour limit 69% used at 17 Dec ~03:10, resets ~1h later.

## Hook and kit problems seen (for the owner report)

1. guard-bash blocks plain reads when the text has `>` / `=>` / `2>&1` near `package.json`,
   `scripts/ci/`, `.claude/`: "Blocked by Tantu Kala guardrails: shell commands may not change
   protected files; use Edit/Write inside your scope or hand back to the lead." (tk-qa and data tester).
2. `.gitignore` `uat/` had hidden the UAT tools from git (fixed, 82ce278).
3. Testers can't write `work/release-<name>/tests/` (policy.mjs: release folders are lead-only).
4. Workers can't branch from `release/*`, which brutal-test setup assumes for a release pass.
5. `tk-qa` "owns the harness" but has no write access to `scripts/uat/`.
6. No agreed place or marking for known-failing tests; vitest failures stop `npm test` before the
   fake-backend tests.
7. `verify` lists checks that can't run (`npm run check`, Prettier).
