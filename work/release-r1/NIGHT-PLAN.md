# Night plan, version 2 (18 Dec 2026, after the first night)

Version 1 is in git history. This version changes the rules because the first night used its limit badly.
It stays adaptive for two weeks (D-108): after each night or long run the lead adds one row to
`NIGHT-LOG.md` and, when something new is learned, one line to "What we learned" below. Review on 1 Jan
with the owner and keep, change or drop each rule.

## MODE NOW: DEFAULT (owner, 18 Dec late evening, D-126 to D-130). This replaces SLOW mode and the burst allowances below.

The owner saw that burst and night mode use the weekly limit far faster than the hourly one. So:
- Default way of working: at most two agents at once (one above 50% of the 5-hour window), light work first, testers only for the task that blocks the next merge, two at a time.
- Limits are shared with his other projects: no new agent at 5-hour 70% or more, or weekly 80% or more. If unsure, wait. Read both windows at every start and tick.
- All-out night mode (many agents, empty the queue) only when he says he is going to sleep, and only when he says so.
- He moves tickets to Ready on the board; the lead picks only from Ready, one after another (D-128). Nothing Ready and nothing pending: start nothing. The lead ranks the backlog in the pick list on ticket #64.
- Commits and PR titles use conventional commit types with a scope (D-127); release PR descriptions group the changes by type.
- The daily scrum digest also checks ticket health (D-129).
- The tick runs every two hours: usage row, then the Ready column; it starts the top Ready ticket only if the limits allow.

## SLOW mode (ended by D-126; kept for history) (owner asked, 18 Dec about 12:45 local, D-122)

Exception D-123 (18 Dec about 16:10, owner by voice): the rest of that window may be used on pending work. Slow mode applies again after the window reset (about 16:30).

D-124 (18 Dec about 16:25): slow mode stays until the owner says go (when he feels sleepy); the full-power night rules then apply to all open work. No new work is started without a time and token estimate he has seen.

D-125 (18 Dec about 16:30): after the running testers are merged, the lead may pick the next pending item (cart restyle, then the badge fix) at slow pace: one agent at a time, none above 50% of the 5-hour window, testers one at a time. The many-agent start still waits for the owner's go.

The owner said work is using the limit too fast and asked to slow down until he sleeps again. Until he says he is going to sleep or is free:
- No new agent starts. One agent that is already running may finish. No testers.
- Lead work stays small: merges, small fixes, ticket upkeep, short messages. No long reads.
- The hourly tick only reads usage, logs a row and reports; it starts nothing.
- When he says he is going to sleep, the normal night rules below apply again (three lanes, queue always stocked).

## Mode now (owner working elsewhere, from 18 Dec about 10:45 local, D-121)

The owner said he works in other chats and needs the limit for himself. Until he says otherwise:
- No new agent starts when the 5-hour window is at 70% or more; none at weekly 85% or more.
- At most two agents run at once (one when the window is above 50%). The 10 to 15 agent allowance of the 09:00 to 11:20 burst is over.
- Lighter work first: briefs, plans, merges, board upkeep, single-task builders. Testers only for the task that blocks the next merge, two at a time, not five.
- The lead's own work counts too: short messages, no long reads, one usage reading per tick.
- The queue still has to hold three ready jobs, so a quiet window loses nothing but time.
- Weekly goal stays: reach about 90% at the Saturday reset only if the owner's share allows it; his needs come first.

## What the first night showed (read from `NIGHT-LOG.md`, not guessed)

| Fact | Measured |
| --- | --- |
| Window 1 (14% to 62% of the 5-hour limit) | weekly rose 39% to 45% |
| Window 2 (0% to 48%) | weekly rose 46% to 52% |
| Cost of limit points | about 6 weekly points per 48 window points, so one full 5-hour window is about 12 weekly points |
| Work done | 10 task branches built, tested and merged between 00:00 and 01:40 |
| Idle time | from 01:40 to 09:00 the window rose only 41% to 48%, with no agent running |

Why it went idle. The weekly caps were never the limit (weekly ended at 52, my cap was 62). Three things were:

1. **The queue ran dry.** After 01:40 every queued job waited on an owner answer (fonts, tagging, design inputs). The hourly tick said "if blocked, end with one line", so it did exactly that, five times.
2. **I chose caps the owner never asked for:** no tester passes, two agents at a time, MORNING mode from 06:00 by clock.
3. **No lane for work that needs no answer.** Planning, audits, backlog hygiene and test preparation were never queued, so there was nothing to start.

## The rule that matters most

**The queue is the constraint, not the cap.** A tick never ends with "blocked" while budget is free. If no
build job can start, the tick must refill the queue from the lanes below before it ends.

## Three lanes, always stocked

| Lane | What | Needs an owner answer? |
| --- | --- | --- |
| A Build | tasks in the approved release scope with an approved brief and plan | only when a brief says so |
| B Verify | tester passes, reviews, regression runs, release pass, UAT preparation, security reads | no |
| C Prepare | briefs and plans for the next tasks, read-only audits (PRs, dependencies, docs against decisions), backlog and board upkeep, wording drafts for owner approval | no |

When an owner answer is missing, a task may still be built on its task branch with a **visible placeholder**
(`[OWNER]`) where the fact goes. Never fill the fact, never merge it into the release before he answers.
Before any tick ends, at least three jobs across the lanes must be written down as the next queue.

## Budget rules

Inputs from `get_usage`: F = 5-hour %, T = time to its reset, W = weekly %, H = hours to the weekly reset.

- **Weekly pace.** Aim for W about 90 at the weekly reset (the last 10 points are the buffer for the
  owner's own work). Target spend per hour = (90 - W) / H weekly points, which is about 8 times that in
  window points. If two ticks in a row spend less than half the target and the queue is empty, the lead
  has failed to stock the queue: refill it before anything else.
- **Window rule.** Spend the 5-hour window. When T is under 60 minutes and F is under 50, start the heaviest
  queued job (its cost mostly falls into the refilled window). Never wait with free budget and queued work.
- **Agents at once.** Up to 3 build or prepare agents, or 5 when all are testers. The old limit of 2 (D-72)
  stays lifted only while the owner says so; the lead lowers it at any time if a window fills early.
- **Hard stops.** No new agent at F 85 or more, or when W is within 3 points of 90. At W 95 or more stop
  everything and write a checkpoint.
- **Owner is working elsewhere.** When he says so, stop starting agents at F 70, so my share of the window
  stays under 70%. He will say when. Silence means the whole window is mine.
- **No clock mode.** MORNING mode is gone. "Owner awake" starts when he writes, and everything above then
  applies the same way. The questions to him stay at most three per session, most blocking first, asked
  as soon as they block, not at the end.

## Order of work inside a window

1. Read the latest `NIGHT-LOG.md` rows and `STATE.md`; call `get_usage`; compute the pace.
2. Merge finished work, run the release tree checks (cheap, lead).
3. Start lane A jobs; fill the remaining slots from B, then C.
4. Write the log row: F, W, jobs running, jobs queued, idle cause if any.
5. Checkpoint file only when context is high (compact-checkpoint), not on every tick.

## Restarting by itself

- A repeating timer (hourly) puts a "night tick" prompt into this session when it is idle. The stored
  prompt is rewritten to follow the rules above (no "end with one line when blocked").
- The app is asked to keep the computer awake; it ends after a long idle. If Claude is closed or the
  computer sleeps, nothing runs until it is open again.

## What we learned (add a line per lesson, with the date)

- 18 Dec: an empty queue wastes more budget than any cap. Stock three lanes, not one.
- 18 Dec: when one job waits on the owner, the next job must not. Build with `[OWNER]` placeholders on
  a branch instead of idling.
- 18 Dec: weekly budget measured at about 12 points per full 5-hour window. Re-measure each night.

## The morning report

`MORNING-REPORT.md` and the same in chat: done and where, what each check found, what it cost (window and
weekly readings), hook blocks quoted, at most three questions. When the owner is already awake, the report
is a short chat message, not a new file.
