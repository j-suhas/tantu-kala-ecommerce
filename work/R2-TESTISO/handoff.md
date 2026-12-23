# Handoff: R2-TESTISO, late test orders never land in the next test

Branch `task/R2-TESTISO-late-orders`. Test harness only. Not pushed, no PR.

## What changed

- `scripts/uat/fake-apps-script.mjs`: a reset (`/__reset`, the dashboard button and `reset()`) starts a new
  generation and sets the delay to 0. An `/exec` request that arrived before it (uploading, delayed, queued or
  fetching prices) answers `{"ok":false,"error":"reset"}` and writes no row, email, request entry or log.
- `scripts/uat/fake-apps-script.mjs`, `scripts/uat/uat.mjs`: each `TK_UAT_SLOT` has its own data folder
  (`uat/local-N/`; slot 0 stays `uat/local/`), so parallel fakes cannot overwrite each other's `state.json`.
- `tests/uat/fake-backend.test.mjs`: 8 new tests. No spec in `e2e/` edited; reading `orders[0]` was not the problem.
- No spec relied on the delay surviving a reset. Six spec files call `/__delay` (the brief says seven).

## Proof

- Node tests: fix reverted, 25 tests, 17 pass, 8 fail. Fix restored, 25 pass.
- One command, one worker, `--project=android-small --project=desktop` on `cart-r-device.spec` and
  `ver1-journey-wild2.spec`, `-g "money:|wild2:"`:
  - old code: 13 passed, 3 failed, all desktop. `money: one item` and `money: double tap` saw 0 orders (the 5 s
    delay that `wild2` leaves behind). `wild2` saw `Expected: 162 Received: 234` (another test's late order was
    the first row).
  - fixed code: 16 passed, 0 failed.

## Full runs on the fixed code (two shards, slots 1 and 2, at the same time)

"Passed" leaves out the expected failures (`test.fail`).

| Run | Shard | Project | Passed | Expected fail | Unexpected | Skipped | Time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1/2 | android-small | 260 | 15 | 0 | 24 | 1407 s |
| 1 | 2/2 | desktop | 170 | 6 | 0 | 123 | 975 s |
| 2 | 1/2 | android-small | 244 | 15 | 16 | 24 | 2122 s |
| 2 | 2/2 | desktop | 170 | 6 | 0 | 123 | 655 s |

The 16 in run 2: the two spec files that held them, rerun alone on the fixed code, gave 32 passed, 0 failed.
So run 2 has no new failure after the rerun, but it was not clean in one pass.

For CI-E2E: shard 1/2 is exactly `android-small` and 2/2 exactly `desktop` (299 tests each). Run time was
11 to 35 minutes per shard on this laptop, shared with other agents.

## Remaining failures

Nothing new after the rerun. No outdated test found.

Timing or harness:

- Run 2, 15 timeouts in `l1-1b-shop.spec.mjs` (lines 46 to 218): the slot 1 dev server could not serve a module,
  `Failed to fetch dynamically imported module: .../node_modules/.vite/deps/...`. Passed alone.
- Run 2, `ver1-breaker.spec.mjs:108` SHOP QUERY: same message in its page errors. Passed alone.
- Likely cause (inferred, not proven): two `astro dev` servers in one worktree share `node_modules/.vite`.
- Old code only, `r1-pages-device.spec.mjs:75` R1D-MONEY (android-small): 0 orders after 5 s in the baseline.
  It passed alone on the old code and in both fixed runs. Cause not found.

Real product bugs already known (marked `test.fail`, counted as passed; `x` in the list output):

| Test | Projects | Bug |
| --- | --- | --- |
| `cart-r-device-a11y:120` DEV-4 | both | focus lost to the page body after the last Remove |
| `cart-r-device-a11y:186` DEV-2 | both | JavaScript off: `/cart/` is a title over nothing |
| `fix1-data:114` phone `0091 ...` | android-small | form refuses it |
| `fix1-data:114` phone `+91 (0) ...` | android-small | form refuses it |
| `fix1-data:114` phone in Devanagari digits | android-small | form refuses it |
| `fix1-journey:145` J7 | android-small | Minor, `work/FIX-1/tests/journey.md` |
| `fix1-journey:158` J8 | android-small | Minor, same file |
| `fix1-journey:211` J11 | android-small | Minor, same file |
| `fix1-journey:247` J13b | android-small | Minor, same file |
| `fix1-journey:266` J14b | android-small | Minor, same file |
| `sd1-breaker:29` network drops | both | pay screen for an order never recorded (D-30, D-64; R2) |
| `sd1-breaker:29` backend says `ok:false` | both | same |
| `sd1-data-order:92` | both | same |
| `sd1-journey:40` J1 | both | same |
| `sd1-device:39` D1 offline | android-small | same |

Note on the baseline: most of its `x` lines are these expected failures. Its unexpected failures were six
(R1D-MONEY and five desktop `cart-r-device` money tests), all passing on the fixed code. The baseline was
stopped after all of `android-small` and 30 `desktop` tests, on the lead's instruction.

## Other checks

`npm test`: Vitest 388 passed; fake backend 66 tests, 56 pass, 10 todo, 0 fail. `npm run build`: exit 0, 40 pages,
0 content errors, 7 audit warnings. `npm run check:scope`: OK. Prettier warns on the three changed files; it
did before this task too.

## Not verified

- The whole suite as one command on the fixed code. The shards give `desktop` its own fresh fake, so only the
  16-test command above proves the android-then-desktop order.
- `android` and `iphone` projects; `npm run uat:reset` and `uat:phone` by hand.
- `work/R2-TESTISO/verify.md` is not written; no other tester has attacked this change.

## Later (not done)

- Two slots in one worktree need separate Vite cache folders before anything shards on one machine. Separate CI
  runners do not share it.
- Specs rewrite tracked screenshots in `work/CART-R/tests/shots/` and `work/FIX-1/tests/shots/` on every run.
  I restored the five files.
- `npm ci` reports 30 vulnerabilities (4 critical). Not looked into.

## Lesson for the lead

Concept: a test is isolated only when nothing it started or set can outlive it. Here that was two things: a
request still on its way, and a delay setting left on.
Check: read the summary (expected against unexpected), not the `x` lines; `x` also marks known bugs. A sharded
run is a different proof from one ordered run, because each shard starts clean.
Mistakes made: I checked that the slots' `state.json` files could not collide but not the Vite cache, so run 2
lost 16 tests to it. My baseline run also rewrote tracked screenshots.
