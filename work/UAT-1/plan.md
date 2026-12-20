# Plan: UAT-1

Approved: lead, 20 Dec 2026 (sprint plan approved by Suhas, D-132).

1. Read `package.json` scripts, `docs/v2` UAT notes, the page list in `dist/` or `src/pages`, and `work/release-r1/CHECKPOINT-*.md` (newest). Verify: list the commands and pages in progress.md.
2. Draft `work/release-r1/UAT.md`: setup, one section per page with tap-and-look steps and a pass/fail box, a "not in this release on purpose" list, notes area.
3. Run each listed command that is safe (`npm run build` only; do not start long servers) or mark it "not run, from package.json". Verify: prose-lint 0 errors.
4. Commit `docs(release-r1): add the owner UAT checklist`, append to `work/UAT-1/progress.md`, hand back five lines plus a "Lesson for the lead".
