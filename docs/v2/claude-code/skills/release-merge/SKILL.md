---
name: release-merge
description: 'Lead only. Use to run a release branch (release/<name>): create it from v2, fold old PRs in, merge each tested task PR into it, detect and resolve conflicts (simple ones yourself, logic ones back to the owning agent), re-test after every merge, then run the release test pass and open one release PR to v2 with Suhas''s UAT checklist.'
---

# Release merge (kit v4) — lead

Why a release branch: many agents build in parallel; finished, tested tasks need one place to
come together so Suhas tests and approves **one** PR, while each task stays one commit that can
be reverted alone, and `v2` only ever receives work Suhas tested. Agents never merge PRs; the
lead combines branches locally and pushes `release/*` only (hooks: `main`/`v2` stay owner-only).

## 1. Start a release

```bash
git switch v2 && git pull
git switch -c release/<name>          # e.g. release/r1
git push -u origin release/<name>
```

Create `work/release-<name>/merges.md` (merge log) and `pr-watch.md`. Tell every brief:
"PR base: `release/<name>`".

**Folding in old PRs:** for each open PR to fold in, merge its branch into the release like a
task (step 2), note "folds PR #n" in the log, and only after the release PR merges tell Suhas
which old PRs to close (agents can't close or delete them).

## 2. Merge one task (after its PR has verify PASS + review approve and pr-watch is clear)

1. **Prevent:** only run tasks in parallel when their file lists don't overlap (`git diff --stat`).
2. **Update:** in the builder's worktree, `git fetch origin && git rebase origin/release/<name>`,
   re-run `npm run build` and `npm test`. Conflicts during the rebase → step 3.
3. **Resolve conflicts:**
   - Yourself: formatting, import order, lockfile, append-only registers (DECISIONS-LOG,
     BACKLOG, CHANGELOG): keep both sides, renumber IDs if they collide (decision-check).
   - Back to the owning agent: anything inside logic, money, validation, Apps Script, or where
     intent is unclear. Give them both versions and the two briefs. Never guess intent.
   - Log every conflict: files, who resolved, how.
4. **Merge** one commit per task: `git switch release/<name> && git merge --squash task/<id>-<slug>
   && git commit -m "feat(<id>): <summary> (#<pr>)" && git push`.
5. **Re-test the combined result** before the next merge: build, `npm test`, Playwright suite,
   core check. Red → revert that task's commit (`git revert`), log it, send it back.
6. Append to `merges.md`: task, PR, commit, conflicts, test result. Update the board.

## 3. Release test pass

When the release scope is complete: tk-qa plans, the lead runs every tester on the **whole
release** (3 at a time), including a smoke run on the test Google Sheet; fix rounds as usual (max
3). tk-qa writes `work/release-<name>/verify.md` with `Result: PASS`. Before it: batch any Apps
Script changes into one "Suhas: push the test Apps Script" request with exact steps.

## 3b. Design check before the release PR (kit v4.1)

- `npm run check:ui` (ui-ux-suite, no AI) on the release branch; new findings since the last
  release are fixed or listed as known.
- If Suhas has installed **unslop**: run `/unslop` in audit-only mode on the built preview pages.
  Do not let it edit. Put its findings in **one** ticket (`later`, `role:design`) for Suhas to pick
  from; the approved design system wins over its suggestions.

## 3c. Mockup parity before the release PR (kit v4.1, from the PR #79 review)

The approved mockups in `docs/design/mockups/` are the spec for every page they cover. Before the
release PR, tk-design (or tk-qa) compares each built page with its mockup at 390 px and 1280 px,
side by side (screenshots in `work/release-<name>/design-diff/`), and writes one table:
`page | element | mockup | built | verdict (match / approved change: D-xx / drift)`.

- **Drift** is anything on the page that is not in the mockup and has no logged decision: a new
  bar or banner, extra buttons or pills on cards, changed footer columns, a removed gallery strip
  or info row, different wording on a button. Each drift item is fixed, or goes to Suhas as one
  question in the release PR ("keep or drop?"). It never ships silently.
- **Decision wording:** grep the built HTML for strings a decision forbids or requires (D-114:
  "Made to order", no day count on product pages). A hit is a Major.
- **Layout:** check that breadcrumbs, headings and grids share one content column at 1280 px.
- **Scope:** list every page or flow in the build that the release scope moved out (e.g. a
  checkout restyle in a "no checkout" release). Out-of-scope work is a question for Suhas, not a
  silent extra.

## 4. UAT checklist and release PR

Write `work/release-<name>/UAT.md` from `docs/v2/templates/UAT.md`: how to start
(`npm run uat`, and `npm run uat:sheet`), then one short numbered list per screen/flow of what to
try and what Suhas should see, plain language, no code. Include known Minors and "read, not
tested" items (docs-only work). Commit, push, then:

```bash
gh pr create --base v2 --head release/<name> --title "[release <name>] <summary>" --body-file work/release-<name>/UAT.md
```

The gate blocks this until verify PASS and UAT.md exist. Then `pr-watch` on the release PR. Suhas
tests locally and clicks Approve + Merge. After merge: tell him which old PRs to close and which
branches to delete.
