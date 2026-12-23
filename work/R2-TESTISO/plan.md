# Plan: R2-TESTISO — late test orders never land in the next test
Brief: `work/R2-TESTISO/brief.md` (#78)   Agent: tk-qa   Model: default

## Step 1 — failing test for a late order
Files: `tests/uat/fake-backend.test.mjs` (edit)
Change: start the fake, set the delay to 300 ms, send an order, reset while it waits, wait 600 ms, read `/api/state`. Expect 0 orders and 0 emails. Add the same case for an order waiting in the queue and one waiting in the price fetch.
Verify: `node --test tests/uat/fake-backend.test.mjs` → the new cases fail on the old code. Paste the output.

## Step 2 — generations in the fake
Files: `scripts/uat/fake-apps-script.mjs` (edit)
Change: keep a `generation` number that every reset raises (both `/__reset` and the exported `reset()`). Each `/exec` request reads it on arrival and checks it again right before `doPost` runs. A stale request answers `{"ok":false,"error":"reset"}` and writes nothing: no row, no email, no request entry, no log.
Check first which of the spec files that call `/__delay` rely on the delay surviving a reset. If none do, a reset also sets the delay to 0.
Verify: `node --test "tests/uat/*.test.mjs"` → all pass.

## Step 3 — the full browser run
Files: `e2e/*.spec.mjs` only where a spec reads `orders[0]` and still fails; find the order by its ref instead.
Verify: `npx playwright test --project=android-small --project=desktop` twice in a row → 0 failed. Report the run time of each project: CI-E2E needs it.

## Done when
- Every step verified, `npm test` and `npm run build` pass, no test weakened, skipped or deleted, brief items 1 to 4 met.
- Work committed on the task branch, `work/R2-TESTISO/handoff.md` written. Do not push and do not open the PR.

Approved: lead, 23 Dec 2026
