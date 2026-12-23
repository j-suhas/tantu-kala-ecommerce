---
name: write-task-brief
description: Turn a Tantu Kala v2 backlog item into a Ready task brief and GitHub issue — requirement IDs, quoted decisions, context notes, files, dependencies, testable acceptance criteria. Use when the lead plans the next tasks.
---

1. Read the requirement rows in `docs/v2/product/REQUIREMENTS.md`, the context notes (§1a) and the
   decision register in `docs/v2/DECISIONS-LOG.md`.
2. Fill `docs/v2/templates/TASK-BRIEF.md`:
   - Quote the full decision entries word for word, with dates. Don't paraphrase.
   - List exact files to create/edit and files not to touch (check the ownership map in
     `docs/v2/process/AGENT-WORKFLOW.md` §2 and work in progress for overlaps). Every file must be
     inside the assigned agent's write scope — if not, split the task by role (the hooks will
     block it anyway).
   - Point to the LLD section that designs this work (`docs/v2/architecture/lld/`, file + §).
   - **Carry the context so the agent doesn't have to read whole docs** (token budget, D-72): quote
     the requirement rows and acceptance criteria word for word, and list at most 3 doc sections
     under "Read only". Note in the brief if the task is on the Opus list (AGENT-WORKFLOW §1).
   - Acceptance criteria must be testable by the QA agent; include stakeholder concerns (e.g. CX-4 cases).
   - Label every assumption.
3. Definition of Ready check (AGENT-WORKFLOW §5). If anything fails, the task stays in _Backlog_
   with the blocking question listed.
4. Create/update the GitHub issue (title `[<ID>] <summary>`, labels: role, release, risk) and
   put it in _Ready_ on the project board.
5. **Kit v3 gates:** this brief is the task's spec (gate G1). Start with `brainstorm` first when the
   task touches money, customer data, security or the brand and the goal isn't settled. Then write
   `work/<task-id>/plan.md` with `write-plan` — worker agents can't edit code until the plan has an
   `Approved:` line.
6. **Kit v4:** inside the owner-approved release scope the **lead** approves briefs and plans
   (`Approved: lead <date>`); Suhas is asked only for the CLAUDE.md stop list (money rules, brand,
   scope, new dependency, invented facts). Every brief states: `PR base: release/<name>`, the risk
   level (sets the test team size), and what Suhas will be able to try in the UAT checklist.
7. **Kit v4.1 focus:** the ticket must be on the `## Now` list of `docs/truth/NOW.md` (or be a
   proposed change to it that Suhas approves first). Add `Size: <S|M|L> ≈ <agent runs or tokens>` and
   `Stop at: 1.5× that`. State in one line how the ticket moves the NOW goal.
