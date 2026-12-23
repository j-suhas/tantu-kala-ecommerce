# Handoff: CI-E2E, browser tests inside the CI time limit

Branch `task/CI-E2E-fit`. Test tooling only. Not pushed, no PR, no `verify.md`.
No change to `.github/` is needed: GitHub sets `CI`, and the job already runs `npm run test:e2e`.

## What changed

- CI (`CI` set): up to 4 workers, each with its own built site and fake sheet on its own slot.
- CI list: every spec on `android-small`, engine-dependent ones on `iphone`, width and mouse ones on
  `desktop`, `cart-r-device-layout` on `android`. 646 tests; the full list has 1224.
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
| 3 | fix round 1, 646 tests | 15.1 min | 517 | 2 | 127 | 0 | two other agents building (lead); CPU 10 % before, 100 % during. An upper bound |

"Expected" includes the known `test.fail` bugs.

Run 1's four: `ver1-breaker-csp` C1b timed out under load; `f3-device` DEV-1, 2 and 3 on `iphone`.

Runs 2 and 3 have the same two:

```
[iphone] f3-device.spec.mjs:22 F3-DEV-2 keyboard focus ring ... on every footer link   Received: 0 links reached by Tab
[iphone] f3-device.spec.mjs:48 F3-DEV-3 after the skip link ...                        a.skip-link "inactive"
```

Both are WebKit on Windows not tabbing to links. All three `f3-device` iPhone tests also fail here with
`CI` unset and one worker. DEV-2 and DEV-3 passed on GitHub's Linux WebKit on 23 Dec (run 51337980211).
DEV-1 failed there too, and passes on the built site: the dev server makes WebKit report 198,992 font
bytes, the built site 2 server hits (about 97 KB, budget 100 KB).

290 of 292 distinct tests run on at least one CI project. The other two skip for their own reasons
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

Final code (after fix round 1):

```
npm test            Test Files 26 passed (26), Tests 425 passed; node: tests 82, pass 72, fail 0, todo 10
npm run build       exit 0, 40 page(s)
check: content, csp, seo, urls, pii, deps, scope, ui    all exit 0
```

## Fix round 1 (review.md)

| # | Done | Seen failing without it |
| --- | --- | --- |
| 1 | `l1-2-product`, `l7-1-seo` on `iphone`; also `r1-parity` and `fix1-look`, which use the cart and had no iPhone run. All pass there. | the storage and form guard test |
| 2 | Config comment says a new spec gets `android-small` only; the guard test insists on a decision. | same test |
| 3 | `android-small` has no `testMatch`; name patterns also match `.ts` and `.test.` files. | "android-small runs everything" |
| 4 | `scripts/uat/built-site.mjs` holds the check before serving, with tests; junction case; served cart code checked for its own fake. | real-script refusal, containment, wiring (phone test and `00-slots`), each broken and restored |
| 5 | `phone-server.test.mjs` picks only a slot whose two ports are silent. | check removed: the busy slot was picked |
| 6 | The CSP spec builds into `uat/csp-<port>/` with `http://127.0.0.1:9/exec`, runs the same refusal, and removes the folder. Nothing else in `e2e/` or `tests/` builds the site; a guard test covers new ones. | override removed: "the build points at the real order script" |

The branch was rebased onto `release/launch` at 67b0534, not merged: a hook refuses merge commits on
task branches (GIT-STRATEGY §3).

**The branch now holds a merge commit I did not make:** dcf240f, `release/launch` (with CTR-1) merged
in this worktree at 22:31:06, between my last two commits. I left it. It brings contract types and
tests, no specs or harness files. After it: `npm test` (27 files, 733 passed, 2 skipped; node 72 pass,
10 todo), build and all `check:*` exit 0. The timed browser run was not repeated.

**Commit 489d8de is broken on its own**; d6a5156 fixes it. The network drop killed a test but not the
shell running my deliberate breaks, and I committed while `uat.mjs` still had `fakePort + 1`. History
is left as it is; a squash merge would hide it.

F-5: `f5-data` and `f5-journey` match the iPhone patterns. `f5-breaker-wild` matches too but skips itself
outside `android` and `android-small`. `f5-shop.mjs` is a helper, not a spec, so there is nothing to list.
With its four files copied in, the guard tests passed (5 of 5).

## Order risks on WebKit

`fix1-breaker`, `fix1-checkout` and `ver1-breaker` skip themselves outside `android-small`. Specs that
run the same risk on `iphone` (all pass in run 3, none is a `test.fail`):

| Risk | Covered on iPhone by |
| --- | --- |
| Pay amount = sheet amount, several items | `ver1-data` core (claims twice), `ver1-journey-core` |
| Changed price or sold-out piece in an old bag | `sd1-breaker`, `sd1-journey` J2, `cart-r-device` stale cart, `fix1-breaker-wild` W2 |
| Double tap records one order | `cart-r-device`, `fix1-data` |
| Odd quantities typed in the cart, including empty and over 1000 | `ver1-journey-qty`, `fix1-device` DEV-W2 |
| Formula-like and long text stored as typed | `fix1-data` |
| Devanagari name, pasted phones, bad field focus, large text | `fix1-device` DEV-W1, DEV-4, DEV-6, DEV-13, DEV-2 |
| Nothing private kept after an order | `ver1-breaker-wild` W1b (network drop path only) |

**Not covered on WebKit:**

- "I've paid" in an older tab marking the newer order (`fix1-breaker` E1).
- A second tab with the same bag recording it again.
- A half-written "last order" in storage breaking `/cart/` (E3).
- A tampered bag: infinite quantity, a zero rupee order, edits after the cart drew, header badge values.
- Odd values typed in the product page quantity box (only the normal stepper runs there).
- Stored order reference shown as text, not markup.
- The header cart link's screen-reader count (`fix1-checkout` AC14).

## Not verified

- A run on GitHub: the time there, and DEV-2 and DEV-3 on Linux with the built site. The first PR shows both.
- A real phone on Wi-Fi. `uat:phone` ran on 127.0.0.1 only.
- The full local list on this code. `npm run uat` and `uat:sheet` by hand.
- F-5's specs in a browser against this config (not merged). `FAKE` and `baseURL` keep their names.
- The browser tests on the merged head.
- No tester has attacked this change.
- Prettier warns on the harness files; it warned on the old ones too and CI does not run it.

## For the lead

- THREATS R-60 can be marked closed after review (`work/release-launch/` is outside my scope).
- CI no longer exercises `astro dev`. A break that only shows in development would surface locally.
- Hooks refused some of my commands:
  - "reading or writing .env files is forbidden": a search of `src/` for `import.meta` settings. Not
    retried by another route.
  - Same message: a command editing test files, because a comment in it named the production env file.
    I made those edits with the file editor and dropped the name.
  - "task branches are rebased, never merged into": the merge you asked for (I rebased), a read-only
    conflict check with `git merge-tree` (dropped), and a command writing this handoff because the text
    quoted that name (written with the file editor).

## Later (not done)

- Give `fix1-breaker` and `ver1-breaker` an iPhone run by narrowing their own skip, to close the list above.
- With `--phone`, anyone on the Wi-Fi can still open the fake sheet's page and clear it (test data only).
- One CI run on 23 Dec (51340359797) spent all 20 minutes in `playwright install`. A step time limit
  in `ci.yml` would make that fail fast.

## Lesson for the lead

Concept: before making slow tests run in parallel, check what they are slow on. Serving the built site
took the same 614 tests from 22.4 to 13.4 minutes and removed a font failure the dev server invented.
Check: in a CI log, read which step used the time and how far the tests got, not only "cancelled".
Mistakes made: I kept the dev server because the plan said so and paid a full timed run to learn that.

From fix round 1. Concept: proving a guard by breaking the code leaves the tree wrong until it is
restored. Check: `git diff` is empty before every commit, and a broken guard makes its test fail, not
hang. Mistakes made: I ran the breaks in a long background script, then committed without knowing
whether it was still alive.
