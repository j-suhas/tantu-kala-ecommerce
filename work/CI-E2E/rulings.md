# CI-E2E rulings

| # | Choice | Why |
| --- | --- | --- |
| 1 | Each CI worker takes slot `TK_UAT_SLOT + TEST_PARALLEL_INDEX`, worked out in `playwright.config.mjs`. No spec changed for this. | Playwright sets the index in a worker before the config loads there, so `baseURL` and `FAKE` follow by themselves, F-5's specs included. |
| 2 | 4 workers at most (`min(4, os.cpus())`). `--workers` above that in CI is an error. | GitHub's runner for a public repository has 4 vCPUs. An extra worker would have no server of its own. |
| 3 | In CI each slot builds the site and serves the built files, not `astro dev`. This departs from the plan. Without CI nothing changes. | Run 1 on development servers took 22.4 min here. `F3-DEV-1` failed on iPhone there, and on the built site WebKit downloads each font once (2 server hits, about 97 KB, against 198,992 bytes seen on the dev server). It is also what ships. A build that does not point at its own fake, or points at the real order script, is not served. |
| 4 | CI list: all specs on `android-small`; engine-dependent specs on `iphone`; width and mouse ones on `desktop`; `cart-r-device-layout` on `android`. | Reasons are written next to `CI_SPECS`. That last spec skips on every other project, so leaving `android` out would have stopped it running at all. |
| 5 | New spec `e2e/00-slots.spec.mjs` proves two workers do not see each other's orders. | The name sorts first, so both halves start while two workers are free and can wait for each other. |
| 6 | A slot outside 0 to 49 is an error (lead, 23 Dec). The cap moved from 9 to 49. | Cutting 10 down to 9 shared another run's ports and test sheet without a word. |
| 7 | `uat:phone` builds into `uat/site/` (git-ignored), not `dist/`. | A `dist/` with a home-network order address in it could be deployed by hand, and orders would vanish. |
| 8 | `uat:phone` refuses to start unless the built files point at the local fake and at no real order script. `--phone --backend sheet` is now refused. | A build is a production build, so it would take the live order address from `.env.production`, where the development server took the test one. |
| 9 | Phone testing no longer reloads on a code change: run the command again. | It serves built files. |
| 10 | Proof screenshots go to `test-results/shots/`. Playwright clears that folder at the start of a run. | Tracked files in `work/CART-R` and `work/FIX-1` changed on every run. |
| 11 | Commits are signed `Claude Sonnet 5.6`, not the `Opus 5.6` in the brief. | The harness names this agent's model as Sonnet 5.6. |
| 12 | CI's per-test hang guard is 90 s (45 s without CI). No assertion or `expect` timeout changed. | CSP `C1b` passes alone in 29.6 s and timed out at 45 s with four workers on this laptop. |
| 13 | Per-slot Vite cache (`scripts/uat/astro.slot.config.mjs`) stays for local runs on slot 1 and up. | CI no longer needs it, but two local slots in one folder still share the cache without it. |
| 14 | The check before serving a build lives in `scripts/uat/built-site.mjs`; `uat.mjs` serves only through it. | So a test fails if the real-script refusal is removed. |
| 15 | A spec that uses the cart, storage or a form runs on `iphone`, or is listed in `NOT_ON_IPHONE` with a reason. | Name patterns missed four such specs. |
| 16 | The CSP spec builds to `uat/csp-<port>/` with a dead local order address. | Review row 6: a test must never be able to reach the real order script, and `dist/` must not hold a test address. |
| 17 | Rebased onto `release/launch` instead of the merge the lead asked for. | A hook refuses merge commits on task branches. |
