---
name: scrum-digest
description: Use for the scheduled daily digest and the weekly sprint review (scrum-master agent, read only). Gathers facts from the board, tickets, merges and logs, checks ticket health, and posts one short digest; proposes, never changes. Sprints run to the weekly usage reset.
---

# Scrum digest (tk-scrum, read only; the lead posts the result)

## Daily (e.g. morning, before the owner starts)
1. Read: board columns and moves since yesterday, merged PRs and commits, open PRs and their
   checks, the lead's session log, open owner questions.
2. Write ≤ 15 lines: done yesterday · in progress (with owner) · blocked and on whom · owner
   questions waiting (most blocking first) · budget used yesterday (if logged) · one risk.
3. **Drift check (kit v4.1):** list work done or started since the last digest that is NOT on the
   `## Now` list of `docs/truth/NOW.md`, with the tokens or agent runs it took. Any line here is a
   red flag for Suhas.
4. **Ticket health** for every ticket that moved or sits in Ready/Backlog: has a goal, acceptance
   criteria, size, priority, release; flag the ones that don't (don't fix them).

## Weekly (sprint review, the day after the weekly reset)
1. Planned vs done; carry-overs and why; what blocked longest.
2. Cost per finished task (tokens or limit points, if logged) and the most expensive job.
3. Three proposals for next sprint (process, not features), each with its evidence.
4. Post as one comment on the sprint ticket; nothing else is changed.

Rules: facts only, with links; label estimates; no new documents (the board is the record).
Scheduled runs only fire while the app is open and the computer is awake; say so if a run was missed.
