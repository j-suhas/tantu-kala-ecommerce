# Plan: CI-E2E — browser tests inside the CI time limit
Brief: `work/CI-E2E/brief.md`   Agent: tk-qa   Model: default

## Step 1 — one server set per worker
Files: `playwright.config.mjs`, `scripts/uat/uat.mjs`, `e2e/` helpers (edit)
Change: in CI, start one site and fake per worker slot and give each worker its own base address and fake address through a fixture. Read `os.cpus()` for the worker count, at most 4.
Verify: two workers place orders at the same time and each sees only its own (a test).

## Step 2 — the CI project list
Files: `playwright.config.mjs`
Verify: `CI=1 npx playwright test --list`, then a full timed run, twice, 0 failed.

## Step 3 — the points added to the brief on 23 Dec
Files: `scripts/uat/uat.mjs`, `scripts/uat/fake-apps-script.mjs`, `tests/uat/`, the specs that write screenshots
Change: phone testing serves the built site; stale requests drop before the price fetch and leave a line on stderr; each slot has its own Vite cache; screenshots go to an ignored folder.
Verify: `npm run test:uat`; a request for a file outside the site is refused with `--phone`; `git status` is clean after a full run.

Approved: lead, 23 Dec 2026
