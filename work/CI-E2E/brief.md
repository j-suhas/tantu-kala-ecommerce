# Task brief: CI-E2E, browser tests inside the CI time limit

- Role: tk-qa   Release: launch   Risk: low (test tooling)   Size: S
- Branch: `task/CI-E2E-fit` · PR base: `release/launch` · Depends on: R2-TESTISO

## Why
The `e2e` job in `.github/workflows/ci.yml` stops at 20 minutes and was cancelled on all three runs on 23 Dec. A check that never finishes protects nothing. The workflow file is owner-only, so the fix is in our own config. The job runs `npm run test:e2e` after `npx playwright install --with-deps chromium webkit`.

## Acceptance criteria
- [ ] With `CI` set, workers run at the same time and each worker has its own site and fake sheet (slots), so no test sees another's orders.
- [ ] With `CI` set, the project list is what a pull request needs: every spec on `android-small`, and on `iphone` and `desktop` the specs that depend on the browser. Which specs, and why, is written in the config.
- [ ] Without `CI`, nothing changes: all projects, one worker.
- [ ] Measured time on this computer with `CI=1` and the worker count used in CI, pasted. The first PR shows the real CI time; aim for under 15 minutes.
- [ ] No test skipped, weakened or deleted. The full project list still runs in the release pass.

## Added 23 Dec: phone testing on Wi-Fi (THREATS R-60)

`npm run uat:phone` opens the development server to the whole network, and that server can read image files by path. With `--phone`, build once and serve `dist/` instead, using the same ports and the same local fake. A test asks for an image path outside the site and is refused. If this does not fit the task, hand it back; do not drop it silently.

## Added 23 Dec, from R2-TESTISO

- `scripts/uat/fake-apps-script.mjs`: also drop a stale request as the first line of `exec`, before it fetches prices, and print one line to stderr when a request is dropped.
- Two `astro dev` servers in one folder share `node_modules/.vite`, and one run lost 16 tests to module-load errors (likely cause, not proven). Give each slot its own cache folder, or run shards on separate machines.
- Some specs overwrite tracked screenshots in `work/CART-R` and `work/FIX-1` on every run. Write them somewhere ignored.
- This task has to show one full run with 0 unexpected failures in CI.
- Sourcery on PR 86: a stale request that throws, or a failed save during a reset, is not logged. Print both to stderr. If a late order still shows up in the next test, tag each test's requests before they are sent.
