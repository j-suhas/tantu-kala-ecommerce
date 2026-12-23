# Checkpoint 10:05, Friday 18 Dec 2026 (owner awake; replaces CHECKPOINT-0920 as the starting point)

## Owner decisions today (all in `docs/v2/DECISIONS-LOG.md`)
D-104 shop off, live script untouched; D-105 fonts; D-106 tagging is the lead's call; D-107 AI-background wording in policies; D-108 night rules; D-109 board; D-110 R1 preview storefront without checkout, R2 seasons, R3 checkout and requests, R4 growth; D-111 Preact approved; D-112 2 testers per page task, full team once at the release pass (money, data, security tasks keep the full team); D-113 close old PRs and bot PRs #9 #36 #38 (done), release PR merge commit; D-114 defaults (3 collections, wordmark, "Made to order") as `[OWNER]` markers; D-115 Node 26 LTS (`.nvmrc`, `engines`); D-116 scrum-master agent.
The owner said: use the whole 5-hour window (resets 11:20 local), up to 10 to 15 agents allowed in this hour; weekly limit to be used before Saturday 18:30; questions early, not at the end; no heavy new documents; the release PR may be opened any time but the hook needs `verify.md` PASS and `UAT.md` first, so it opens when the pages are built.

## Done today
- 8 old PRs closed with fold-commit notes; Dependabot #9, #36, #38 closed (#17 left). Old tickets #25 to #27 closed.
- Board "Tantu Kala v2" (user project, node id PVT_kwHOAst1Qs4BoPpp, owner j-suhas, readable and writable by the bot through `gh api graphql`; `gh project` fails on a missing scope): tickets #41 to #64 created with Status, Priority, Size, Release; milestone "Sprint 1: R1 preview storefront (18 to 24 Dec)". Helper scripts are in the scratchpad (`board-setup2.mjs`, `tickets.json`). A built-in project workflow may auto-add new issues (one add failed with "already exists").
- Merged into `release/r1` (pushed, tip 614ac06): DOCS-sync (backlog 0.7, owner inputs 0.4, PRODUCT.md line 40, goal-proposal), ADR-007 (preact 10.29.8 and @astrojs/preact 3.5.4, exact pins), C-1b (26 products tagged: rakhis 26, jewellery 6, gifts-combos 3, raksha-bandhan 26; shippingClass unset). Checks after merge: Vitest 318, test:uat 39 pass 2 todo, build 32 pages, content check passes, check-pii OK, check-deps OK.
- Font files (four woff2, 174,200 bytes) and licences committed on `task/F-3-tokens-fonts`.
- Night plan v2 written (`NIGHT-PLAN.md`). Karla marked approved in DESIGN.md and DESIGN-SYSTEM.md.

## Running now
- F-3 builder (tk-frontend, agent a22d681bb954633d9) on `task/F-3-tokens-fonts`. It cannot edit `public/_headers` (lead and tk-architect only): the lead removes the Google font hosts from the CSP after it hands back.
- Look tester for DZ-2b-lite (tk-test-look, a4992510de275591b), report to `work/DZ-2b-lite/tests/look.md`; also must rule on 14 px labels vs the 16 px brief line.
- Scrum-master agent (general-purpose, read-only, a8581e2bccb27f628): returns an analysis and two schedule prompts; the lead then creates the scheduled runs (low priority).

## Next steps for the lead (in order)
1. When F-3 hands back: apply the CSP edit, run the checks, 2 testers (tk-test-device, tk-test-look, slots 5 and 6) on `task/F-3-tokens-fonts`, fix, merge, board comment.
2. DZ-2b-lite: after the look report, merge into release/r1; add its handoff points (no jewellery or decor photos exist; hero button position; patterns sheet errors list) to ticket #43.
3. PREACT-1: lead installs exactly `preact@10.29.8` and `@astrojs/preact@3.5.4` with `npm install --save-exact`, sets tsconfig JSX, adds the integration to `scripts/ci/check-deps.mjs`, `astro.config.mjs`; run the ADR's test plan. (Hooks may block the lead; if so, ask the owner to run one command.)
4. Write F-4, L1-1, L1-2, L8-1, CART-R briefs and plans; builders start in the order the board shows (F-4 first; L1-1 and L1-2 together after F-4 and PREACT-1).
5. Tell the owner: video question context; what the OWN-* tickets are; Dependabot file text (for `.github/dependabot.yml`: version PRs limit 0 on the old line, ignore Tailwind majors and `@astrojs/tailwind`) and the CI workflow draft (WIRE-1).
6. Replace the hourly cron prompt (id aa2b87fd, session-only) with a v2 prompt that follows `NIGHT-PLAN.md` v2 (refill the queue, no "blocked, end" rule, no MORNING mode).
7. Release pass (VER-1: full team, 2 wildcard rounds), `UAT.md`, then `gh pr create --base v2 --head release/r1` with the UAT as body.

## Known hook limits
Read-only shells: tk-reviewer, tk-security, tk-docs, tk-seo, tk-analyst (cannot switch branch or commit; tk-docs cannot write BACKLOG, OWNER-INPUTS or `work/`). Commands with `2>&1`, `2>/dev/null`, `>` redirects or env-file names are blocked for workers; commit messages containing an email-shaped trailer were blocked for tk-architect (the lead's commits work). Workers cannot write `public/_headers` (lead, tk-architect only). A fresh agent worktree has no `node_modules` (run `npm ci`).

## Update 10:45
- Merged since: PREACT-1 (release/r1 tip 8de3552 after the briefs commit). F-3 testers, L1-1a, WIRE-1 and F-4 are running (agent ids are in the transcript; their branches are `task/F-3-t-device`, `task/F-3-t-look` (tester branches), `task/L1-1a-catalog-filters`, `task/WIRE-1-ci-draft`, `task/F-4-header-footer`).
- Branch layout: `task/F-3-lead` = builder commit + CSP edit (this is what merges); `task/F-4-header-footer` sits on top of it, so merge F-3 first, then F-4.
- Briefs and plans (all with Approved lines) exist for DZ-2c, L1-2, L1-1b, L8-1, CART-R in `work/<id>/`. Branches for them are cut when each starts (from release/r1 after F-3, F-4 and L1-1a merge).
- Order after the 11:20 reset: DZ-2c design agent and L1-2 builder first (L1-2 needs F-4 merged), then L1-1b (needs L1-1a, F-4, DZ-2c) and L8-1 (needs F-4, DZ-2c), then CART-R, then UAT-1 and VER-1.
- Owner asks open: scrum schedules (daily 08:30, Sunday 09:00), sprint Sunday to Saturday, hours he answers.
