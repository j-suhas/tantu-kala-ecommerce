# Sprint plan (lead with the scrum adviser, restructured 20 Dec; D-131, D-132)

Approved: 20 Dec by Suhas ("Approve, start R1"). Tick may continue the next unfinished item.

## Rules
- One release at a time. A release branch merges into `v2`; the next is cut from `v2`. No parallel release branches.
- The lead decides from the scrum adviser's input and the rulebook; the owner approves this plan and each sprint plan. Tickets are created and run by the lead on the board.
- Weekly limit, this week: target about 60%, hard stop 75% before Thu 24 Dec, 85% from Fri 25 Dec. 5-hour stop 70%. Max 2 agents at once (one above 50% of the window). Sonnet 5.5 at low, medium or high effort per task.
- Resume rule: every agent commits after each step, adds a line to `work/<id>/progress.md` and writes a STARTED and a DONE or BLOCKED comment on its ticket. The lead keeps the first block of `STATE.md` and one pinned comment on #64 current.

## The path to launch (target: within a month of 20 Dec; see the estimate below)
1. **R1 preview storefront (v2.0.0), Sprint 1, to Sat 26 Dec.** Tickets: #52 UAT checklist (tk-qa low), #68 cart badge (tk-data medium), #67 polish (tk-frontend medium), #66 six descriptions (tk-content low, tk-brand low), #53 full verification (tk-qa medium; five testers medium, two at a time), R1-VERFIX (medium), #54 Draft release PR. About 15 to 22 weekly points. The owner tests locally and merges R1 into `v2`.
   The home markers and delivery claims are not blockers for the `v2` merge; they go in the final launch step.
2. **R2 seasons (v2.1.0), cut from `v2`.** Campaign page and season switch by data, a landing link per video (UTM), social previews, sitemap, structured data, search landing pages, policy page with the AI-background wording, first non-Rakhi line. About 50 to 70 points, two sprints.
3. **R3 checkout, requests and owner operations (v2.2.0), cut from `v2`.** All of it: pricing engine, Apps Script router, build data pull and publish menu, new cart and checkout, order recording, UPI pay screen, over-limit quote, policy pages, custom-order and bulk forms, off-site order logging and pay links, order-status page, receipts and labels, dashboard. High effort and full gates on money and Apps Script work; the owner pushes the test script once per batch. About 150 to 175 points, three sprints plus full verification.
4. **Launch step.** The owner supplies legal seller details, costing, address, discounts, offers and product facts; final UAT; PR `v2` into `main`; the owner deploys.
5. **R4 growth (v2.3.0), after launch.** Combos and personalisation (L1-3), reviews, loyalty, feeds, search guides, capacity.

## Sprint calendar (Sun to Sat; estimates, low confidence)
| Sprint | Dates | Release work | Planned weekly points |
| --- | --- | --- | --- |
| S1 | 20 to 26 Dec | R1 finish and verify; briefs and tickets for R2 and R3 (planning only); R2 builds only if the owner merges R1 by Thu | about 30 to 50 (to about 60%) |
| S2 | 27 Dec to 2 Jan | R1 merged; cut release/r2; R2 wave 1 | about 55 |
| S3 | 3 to 9 Jan | finish R2, verify, owner UAT, merge | about 55 |
| S4 to S6 | 10 to 30 Jan | R3 | about 55 each |
| S7 | 31 Jan to 6 Feb | R3 verification and fixes, launch step | about 55 |
Honest estimate: launch about 6 Feb, roughly two weeks past the month target of 20 Jan. Recalibrate after the R1 verification gives a real cost. Levers: a higher weekly ceiling in S2 to S6, quick owner UAT, two testers instead of five on small tasks, and an early R1 merge.

## Ceremonies (at most once a day)
- Daily digest 08:44: usage, moved, stale, ticket health; on Sundays also the weekly review and the next sprint proposal (the separate Sunday task is retired once the owner approves).
- Daily tick about 10:17 (session-only): usage row, resume stale work, continue this plan.

## Amendment 21 Dec (D-133): owner-only content

The owner set the lead's focus: the store code works very well and the design has no flaws. Product text, descriptions, images, product lists and combo sets are not the team's work, not even second priority. They become tickets labelled `owner:content` and `role:owner`, and nobody works them until the owner says "go" on the ticket.

- R2 "first non-Rakhi line" is split. Team part: the code and layout that let a new line appear from one JSON entry plus images (collections, filters, empty states, tests). Owner part: the products, photos and wording of that line, as an owner ticket.
- The six-description ticket #66 is closed (five rewrites approved and applied on 21 Dec). The rest of the wording choices are #74, #75 and #76.
- Scrum daily and weekly tasks were told the same rule.
