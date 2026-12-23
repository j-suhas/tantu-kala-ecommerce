---
name: work-queue
description: 'Use when choosing what to do next. Tantu Kala version (kit v4.1): only tickets on the Now list in docs/truth/NOW.md are worked, at most 2 at a time, each with a size estimate and a 1.5x stop; everything else becomes a later ticket. Idle beats side work.'
---

# Work queue — focus first (lead)

Lesson from 17–21 Dec: a rule to "always keep three lanes stocked" filled free budget with photo
edits, catalog content and logs while the release PR waited. The goal decides the work, not the
free budget.

1. **Read `docs/truth/NOW.md`.** Work only tickets under `## Now` (the hook enforces task branches).
   No `Approved:` line yet → propose the focus to Suhas and wait; don't start task work.
2. **Pick the next Now ticket** in the listed order. At most **2 in progress**. A ticket needs a
   brief with a size estimate (agent runs or tokens) before it starts.
3. **Anything else that comes up** (a nice fix, a doc tidy, content, an idea) → a backlog ticket
   labelled `later` (content: `owner:content`, D-133). Mention it in the end-of-session report.
   Don't ask Suhas about it and don't start it.
4. **Missing fact on a Now ticket?** Build with a visible `[OWNER: question]` placeholder on the
   task branch and ask once (`owner-inputs`); never merge the placeholder into a release.
5. **Over budget:** at 1.5× a ticket's estimate, stop, write what's left and why, and ask Suhas.
6. **Nothing on the Now list can move?** Stop and report (state, blocker, what would unblock it).
   Preparing the *next* Now ticket's brief and plan is fine; anything outside the Now list is not.
