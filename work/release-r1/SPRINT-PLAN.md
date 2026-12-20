# Sprint plan (lead, drafted 20 Dec with the scrum adviser; D-131)

Approved: PENDING (the owner approves; the daily tick starts nothing until this line says "Approved: <date> by Suhas")

## Rules
- The lead decides from the scrum adviser's input and the rulebook; the owner approves this plan and each sprint plan. Tickets are created by the lead and run on the board (Backlog, In progress, In review, Done, Blocked). The owner no longer moves tickets to Ready.
- Limits: no new agent at 5-hour 70% or weekly 80% (D-130). Agents may use about 35 weekly points this week (weekly from 9% to about 45% by Sat 26 Dec 18:30), so the owner keeps the rest.
- Max 2 agents at once, one while the 5-hour window is above 50%. All agents are Sonnet 5.5; effort per task below.
- Resume rule: every agent commits after each step, appends a line to `work/<id>/progress.md`, writes one STARTED and one DONE/BLOCKED comment on its ticket. The lead keeps the first block of `STATE.md` and one pinned comment on #64 current (next 3 actions, running agents, usage, reset times). After any offline gap: read #64, `git status` in each worktree, resume the same agent with SendMessage.

## Sprint 1 rest (Sun 20 to Sat 26 Dec): R1 release PR ready for the owner
| Order | Ticket | Agent, effort | Est. tokens | Weekly pts |
| --- | --- | --- | --- | --- |
| 1 | #52 UAT checklist | tk-qa, low | 50k | 0.5 |
| 1 | #68 cart badge fix (tdd) | tk-data, medium | 60k | 0.5 |
| 2 | #67 polish | tk-frontend, medium | 120k | 1 |
| 2 | #66 six descriptions, then brand review | tk-content low, tk-brand low | 100k | 1 |
| 3 | R2 briefs (5 tickets, write only) | tk-architect, low | 200k | 1.5 |
| 4 | #53 VER-1 full pass (Mon to Tue) | tk-qa medium; five testers medium, two at a time | 750k | 8 to 12 |
| 5 | R1-VERFIX (create when VER-1 reports) | tk-frontend or tk-data, medium | 300k | 2 to 4 |
| 6 | #54 REL-1 open Draft release PR | lead | 30k | 0.5 |
Total about 15 to 22 points. Stretch if budget is left on Thu or Fri: R2 wave-1 builds (L2-1, L7-1, L1-4) at medium.
Owner answers needed before #54 (by Wed): the four `[OWNER]` home markers, the delivery line, "usually within a few hours", the struck-through delivery price.

## Later (re-planned each Sunday)
- S2 (27 Dec to 2 Jan): owner tests and merges R1; cut release/r2; R2 wave 1 (campaign page, structured data, collections, policy page with the AI-background wording).
- S3 (3 to 9 Jan): finish R2 (seasons, video page, SEO, content), VER-2, UAT-2, REL-2.
- S4 onward: R3 (pricing, Apps Script router, checkout; high effort, full gates, owner pushes the test script), then R4. Sized loosely; re-plan at S3 end.

## Ceremonies (once a day at most)
- Daily digest 08:44 (existing): usage, moved, stale, ticket health. On Sundays it also does the weekly review and proposes the next sprint (the separate Sunday task is retired).
- Daily tick about 10:17 (session-only): usage row, resume stale work, continue the plan.
