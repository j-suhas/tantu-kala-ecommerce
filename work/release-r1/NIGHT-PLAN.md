# Night plan: working while the owner sleeps (18 Dec 2026)

The owner asked for a usage strategy so work continues across the limit resets without hitting the end
of a limit too early. This file is the strategy. `NIGHT-LOG.md` records each check and what was done.
`STATE.md` stays the place to resume from after a stop.

## What limits us (Pro plan, read with the usage tool, not guessed)

| Limit | At the start of the night | Why it matters |
| --- | --- | --- |
| 5-hour window | 14% used, resets 19:10 UTC (00:40 local) | Refills for free: spend it if the reset is close. |
| Weekly | 39% used, resets 19 Dec 13:00 UTC (18:30 local) | Does not refill tonight. Every night token comes out of the owner's day. |

Rough rate seen so far (an estimate to re-measure each window): one full 5-hour window costs about 20
weekly points. So three full windows would use up the whole week. That is the main danger, more than
any single window.

## The reserve

The owner's own work (UAT, questions, reviews) also needs the weekly limit, and D-72 says to spend
tokens where they buy quality. So the night may spend about 30 weekly points, no more:

- Night work stops for agents when weekly reaches 62% (an agent can add up to about 5 points).
- Lead-only light work continues up to 70%.
- At 70% or more, stop everything and leave a checkpoint.

## The governor (read before every agent launch and after every finished chunk)

Inputs: F = 5-hour % used, T = time to its reset, W = weekly % used. First matching row wins.

| Mode | When | What may run |
| --- | --- | --- |
| STOP | W > 70, or F >= 90 | Nothing. Write the checkpoint. The hourly tick restarts work after the reset. |
| MORNING | local time 06:00 until the owner writes | Lead-only light work. No agents. Leave the 5-hour window under 50% for him. |
| LIGHT | W 63 to 70, or F 75 to 89 | Lead only: merges, docs, small edits, scripts, STATE. No agents. |
| ONE | F 50 to 74, and W <= 62 | One agent at a time. Lead work in between. |
| TWO | F < 50, and W <= 62 | Up to two agents (three if all are testers). |
| USE-IT | T <= 60 min and F < 50 | Start the heaviest queued job now: its cost mostly falls into the refilled window. |

Rules that always apply: never wait with budget and queued work; heavy work when much limit remains and
the reset is close; light work when little limit remains and the reset is far; one task per agent, own
worktree, its own branch; the hooks decide, never route around them; an agent that is blocked reports
back instead of retrying.

## The windows (local time, the owner's)

1. Window 1 (until 00:40): use it. Merge FIX-1, write briefs, run the photo clean-up, start the first
   builder (USE-IT).
2. Window 2 (about 00:45 to 05:45): the main build window. Up to two builders. Test-Sheet checks.
3. Window 3 (from about 05:45): light. Finish and document. Nothing that burns the owner's morning.

## The queue (in order; skip what a brief or a limit does not allow)

1. FIX-1: pr-watch (nothing to fix: AI reviewer refused a PR this size), merge into `release/r1`, log.
2. PH-1: take the four-point sparkle off about 14 product photos (owner approved, 18 Dec). Copies in
   a task branch, never the product pixels, webp twins regenerated, checks, before-and-after sheet.
3. Test-Sheet checks of the new `Code.gs` (the owner pasted it into the test script): name in Devanagari,
   `=1+1` stays text, quantity 1.5 gives MISMATCH, same order twice gives one row.
4. DZ-2a: shared design-patterns sheet (brief is ready; DZ-1 is folded in). Agent: tk-design.
5. F-2: content validation (data). Agent: tk-data. Brief and plan by the lead first.
6. RT-1: URL builders and redirects (data). Agent: tk-data, after F-2 (same lead files).
7. Everything built tonight stops at "built, unit tests and build pass, committed on its task branch".
   The five-tester pass for each is not run tonight (about one window each). It runs in the release pass
   or when the weekly budget allows. No PR is opened without `verify.md` PASS and `review.md` approve.

## Restarting by itself

- A repeating timer (hourly, at :17) puts a "night tick" prompt into this session whenever it is idle.
  After a limit stop, the first tick after the reset restarts the work. A tick during a limit does
  nothing harmful.
- The app is asked to keep the computer awake. That ends after the session has been idle for a while, so
  the owner can also switch on "Keep awake for this session" in the session's title bar.
- If Claude is closed or the computer sleeps, nothing runs until it is open again.

## The morning report

`MORNING-REPORT.md` in this folder, and the same in the chat: what is done and where (branches, PRs,
file paths), what each check found, what the night cost (5-hour and weekly readings per window), what
the hooks blocked (quoted), and at most three questions for the owner.
