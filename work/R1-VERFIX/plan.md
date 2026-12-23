# Plan: R1-VERFIX

Approved: lead, 20 Dec 2026 (sprint plan approved by Suhas, D-132).

Part A (one agent, tk-data medium): steps 1 to 3 of the brief, one commit per step (`fix(csp): ...`, `fix(data): ...`, `fix(build): ...`), tests first where the spec is not already written. Verify after each step: the named failing spec turns green and `npm test` stays green.
Part B (one agent, tk-frontend medium): the UI list, one commit per item. Verify: `npm run build`, `npm test`, `npm run test:uat`, and the touched spec.
Both: log each step in `work/R1-VERFIX/progress.md`; hand back five lines and a "Lesson for the lead". Then the lead re-runs the whole suite on the merged release branch, writes `work/VER-1/verify.md` and `work/release-r1/verify.md`.
