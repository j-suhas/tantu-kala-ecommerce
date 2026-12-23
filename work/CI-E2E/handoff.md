# Handoff: CI-E2E, browser tests inside the CI time limit

Branch `task/CI-E2E-fit`. Test tooling only. Not pushed, no PR, no `verify.md` or `review.md`.
No change to `.github/` is needed: GitHub sets `CI`, and the job already runs `npm run test:e2e`.

## What changed

- CI (`CI` set): up to 4 workers, each with its own built site and fake sheet on its own slot.
- CI list: every spec on `android-small`, engine-dependent ones on `iphone`, width and mouse ones on
  `desktop`, `cart-r-device-layout` on `android`. 614 tests; the full list has 1204.
- Full list for the release pass, unchanged: `npm run test:e2e` with `CI` unset (4 projects, 1 worker).
- `uat:phone` serves only built files (R-60), with the local fake. `--phone --backend sheet` is refused.
- A slot outside 0 to 49 is an error. Stale requests drop before the price fetch and print to stderr.
- Proof screenshots go to `test-results/shots/`.

One departure from the plan: CI serves the built site, not `astro dev` (rulings 3).

## Timed runs on this laptop, `CI=1`, 4 workers

| Run | Site | Time | Expected | Unexpected | Skipped | Flaky | Load |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | dev server, 45 s guard | 22.4 min | 485 | 4 | 125 | 0 | shared with other agents; CPU 42 % before, 87 to 100 % during |
| 2 | built site, 90 s guard | 13.4 min | 487 | 2 | 125 | 0 | CPU 14 % before, 100 % during; test processes seen matched my run |

"Expected" includes the known `test.fail` bugs.

Run 1's four: `ver1-breaker-csp` C1b timed out under load; `f3-device` DEV-1, 2 and 3 on `iphone`.

Run 2's two:

```
[iphone] f3-device.spec.mjs:22 F3-DEV-2 keyboard focus ring ... on every footer link   Received: 0 links reached by Tab
[iphone] f3-device.spec.mjs:48 F3-DEV-3 after the skip link ...                        a.skip-link "inactive"
```

Both are WebKit on Windows not tabbing to links. All three `f3-device` iPhone tests also fail here with
`CI` unset and one worker. DEV-2 and DEV-3 passed on GitHub's Linux WebKit on 23 Dec (run 51337980211).
DEV-1 failed there too, and passes on the built site: the dev server makes WebKit report 198,992 font
bytes, the built site 2 server hits (about 97 KB, budget 100 KB).

285 of 287 distinct tests run on at least one CI project. The other two skip for their own reasons
(`DEV_PERF` measurement, one `fixme`).

## Proof

Two workers never see each other's orders (`e2e/00-slots.spec.mjs`, `--repeat-each=3`):

```
Running 6 tests using 4 workers ... 6 passed (39.4s)
per-worker slot reverted (const index = 0):  + "TK-SLOT-B", ... 2 failed
```

Phone server, fake stderr lines and slot errors (each test seen failing without its fix):

```
✔ R-60: the file server answers only for files inside the site folder
✔ R-60: uat:phone serves the built site and refuses an image path outside it
✔ uat.mjs refuses --phone with the Google Sheet backend
  with the dev server put back for --phone: AssertionError: this is the development server
fake stderr tests before the fix: tests 28, fail 3.  Slot tests before the fix: fail 3.
```

Final code:

```
npm test            Test Files 24 passed (24); node: tests 78, pass 68, fail 0, todo 10
npm run build       exit 0, 40 page(s)
check: content, csp, seo, urls, pii, deps, scope, ui    all exit 0
core-order + 00-slots, CI unset (dev server, slot 1)    3 passed
```

## Not verified

- A run on GitHub: the time there, and DEV-2 and DEV-3 on Linux with the built site. The first PR shows both.
- A real phone on Wi-Fi. `uat:phone` ran on 127.0.0.1 only.
- The full local list on this code. `npm run uat` and `uat:sheet` by hand.
- F-5's specs against this config (not merged). `FAKE` and `baseURL` keep their names.
- No tester has attacked this change.
- Prettier warns on the harness files; it warned on the old ones too and CI does not run it.

## For the lead

- THREATS R-60 can be marked closed after review (`work/release-launch/` is outside my scope).
- CI no longer exercises `astro dev`. A break that only shows in development would surface locally.
- A hook blocked one command of mine: "reading or writing .env files is forbidden". It was a search of
  `src/` for `import.meta` settings, not a file read. I did not retry it by another route.

## Later (not done)

- With `--phone`, anyone on the Wi-Fi can still open the fake sheet's page and clear it (test data only).
- One CI run on 23 Dec (51340359797) spent all 20 minutes in `playwright install`. A step time limit
  in `ci.yml` would make that fail fast.

## Lesson for the lead

Concept: before making slow tests run in parallel, check what they are slow on. Serving the built site
took the same 614 tests from 22.4 to 13.4 minutes and removed a font failure the dev server invented.
Check: in a CI log, read which step used the time and how far the tests got, not only "cancelled".
Mistakes made: I kept the dev server because the plan said so and paid a full timed run to learn that.
