# CI-E2E rulings

| # | Choice | Why |
| --- | --- | --- |
| 1 | Each CI worker takes slot `TK_UAT_SLOT + TEST_PARALLEL_INDEX`, worked out in `playwright.config.mjs`. No spec changed for this. | Playwright sets the index in a worker before the config loads there, so `baseURL` and `FAKE` follow by themselves, F-5's specs included. |
| 2 | 4 workers at most (`min(4, os.cpus())`). `--workers` above that in CI is an error. | GitHub's runner for a public repository has 4 vCPUs. An extra worker would have no server of its own. |
| 3 | CI keeps the development server, one per slot, each with its own Vite cache (`scripts/uat/astro.slot.config.mjs`). | The approved plan. It is also what the specs have always run against, so the known expected failures still mean the same. |
| 4 | CI list: all specs on `android-small`; engine-dependent specs on `iphone`; width and mouse ones on `desktop`; `cart-r-device-layout` on `android`. | Reasons are written next to `CI_SPECS`. That last spec skips on every other project, so leaving `android` out would have stopped it running at all. |
| 5 | New spec `e2e/00-slots.spec.mjs` proves two workers do not see each other's orders. | The name sorts first, so both halves start while two workers are free and can wait for each other. |
| 6 | A slot outside 0 to 49 is an error (lead, 23 Dec). The cap moved from 9 to 49. | Cutting 10 down to 9 shared another run's ports and test sheet without a word. |
| 7 | `uat:phone` builds into `uat/site/` (git-ignored), not `dist/`. | A `dist/` with a home-network order address in it could be deployed by hand, and orders would vanish. |
| 8 | `uat:phone` refuses to start unless the built files point at the local fake and at no real order script. `--phone --backend sheet` is now refused. | A build is a production build, so it would take the live order address from `.env.production`, where the development server took the test one. |
| 9 | Phone testing no longer reloads on a code change: run the command again. | It serves built files. |
| 10 | Proof screenshots go to `test-results/shots/`. Playwright clears that folder at the start of a run. | Tracked files in `work/CART-R` and `work/FIX-1` changed on every run. |
| 11 | Commits are signed `Claude Sonnet 5.6`, not the `Opus 5.6` in the brief. | The harness names this agent's model as Sonnet 5.6. |
