# Checkpoint 09:20, Friday 18 Dec 2026 (the owner is awake and around)

Read this first after a compaction. It replaces `CHECKPOINT-0140.md` as the starting point.

## What the owner said (18 Dec, after the morning report) and what it changed

- Read the night log: the limits were not used well; he wants the night rules redesigned and kept adaptive for two weeks (D-108). The cause I will report: the queue ran dry because many tasks waited on his answers, plus my own caps (weekly cap 62, no tester passes, two agents at once, MORNING at 06:00).
- Asked why SEO-C ran on the old site while V2 is not built. My honest answer: it was in the R1 backlog, unblocked, and I chose it to use idle budget without asking him; it is generic (carries over to V2 pages) and it exposed a real bug in four CI scripts, but it was not what he would have prioritised.
- Decisions: live script not updated and the shop is off (D-104); fonts Fraunces and Karla approved, downloads allowed (D-105); tagging is the lead's call (D-106); AI-background wording goes in the policies, not on images (D-107); night rules and limits (D-108); GitHub board and tickets (D-109).
- Limits: the whole current 5-hour window may be used (resets about 11:20 local); weekly budget should be used before the weekly reset on Saturday 19 Dec evening (18:30 local); when he says he works elsewhere, my share of the 5-hour window stays under 70%. For two hours from 09:00 the two-agent limit is lifted.
- He wants: analysis of all PRs (ours and bots) and a plan to bring everything into one major PR; V2 brainstorm by agents; gaps in plan and backlog named; sprint-style planning; the GitHub Projects board used with tickets that agents comment on; no new heavy documents; a conversation before building ("do not just get started"); questions asked early, not at the end; V2 work started for real by about 11:00 once the plan is agreed.
- He asked: why no PR yet (answer: PR #40 for FIX-1 was opened and merged; the other tasks were merged locally by the lead into `release/r1`, which the kit allows; the single release PR into `v2` waits for the release test pass and `UAT.md`; nothing external blocks it; with the board he wants, task PRs should be opened so tickets and PRs link).

## Running now (read-only analysts, started 09:15, results arrive as notifications)

PR audit of ours (tk-architect), dependency and bot PRs (tk-security), V2 sequencing and gaps (tk-architect), design readiness (tk-design), strategy and scope (tk-analyst), backlog audit and board design (tk-docs). They read `.claude/worktrees/v2-read` (detached snapshot of `release/r1` at c11dae3); remove it when they are done (`git worktree remove --force ../v2-read`, in its own command).

## Facts found while preparing

- Open PRs: #22, #23, #24, #28, #29, #30, #31, #35 into `v2` (all folded into `release/r1`); Dependabot PRs #9, #17, #36, #38 into `main`; #40 merged.
- `gh` is logged in as the CommitKitten bot (scopes `project`, `repo`; no `read:org`), so `gh project` commands fail ("missing required scopes"). Issues #25 to #27 exist; labels `role:*`, `release:R1`, `risk:low`. No project board exists yet. The owner's own account (keyring) has no `project` scope. Needs the owner: either create an empty Project in the GitHub web page and add the bot as a collaborator, or let the board live under the bot account linked to the repo. The repo is public: tickets must hold no customer data, no secrets and no description of an open security hole.

## Next steps

1. Collect the six analyst answers; compare; no building yet.
2. Start the two authorised R1 leftovers when plans are written: fonts download (F-3 part a) and C-1 part 2 (apply tags; D-106). Both need a brief and a plan by the lead first.
3. Talk the plan through with the owner (questions early): what "V2 work" means against R1 (R1 is the first V2 release), consolidation into one release PR, sprint 1 scope, board owner.
4. Rewrite `NIGHT-PLAN.md` (governor v2) from the night log findings; keep a learning log for two weeks.
5. Draft AI-background wording for the policy pages (L8-2) and reword `docs/truth/PRODUCT.md` line 40 (D-107).
