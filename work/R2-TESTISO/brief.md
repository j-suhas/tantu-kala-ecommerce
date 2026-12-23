# Task brief: R2-TESTISO, stop late test orders landing in the next test (#78)

- Requirement: Definition of Done, a full browser run must give a result we can trust
- Role: qa   Release: R2   Risk: low (tests and test harness only)   Size: S
- Branch: `task/R2-TESTISO-late-orders` · PR base: `release/launch`
- Depends on: R1 merged. First task of R2, because every later task relies on the full run.

## Why

On 21 Dec, six desktop order and money tests failed when android-small and desktop ran in one command, and passed alone (`work/VER-1/verify.md`).

## What is known (measured 23 Dec by the lead)

A reset of the fake sheet does not stop an order already on its way. In `scripts/uat/fake-apps-script.mjs`, `/exec` waits for `delayMs`, then writes to whatever `state` is current. A small script sent an order with a 1.5 s delay, reset the sheet, and read it: 0 orders right after the reset, 1 order once the late one landed.

Seven spec files change the delay. Not proven: that this caused those six failures. The builder reproduces one before claiming it.

## What to produce

1. A reset starts a new generation. An `/exec` request that arrived before the reset (waiting in the delay, in the queue, or in the price fetch) must not write to the new sheet or outbox.
2. A reset also sets the delay back to 0, unless a spec relies on the delay surviving a reset (check the seven files first).
3. A Node test in `tests/uat/` for the case above. It fails before the fix.
4. If failures remain, specs that read `orders[0]` find the order by its reference instead.

## Files

- Change: `scripts/uat/fake-apps-script.mjs`, `tests/uat/fake-backend.test.mjs`; `e2e/*.spec.mjs` only for item 4
- Not to touch: `src/`, `apps-script/`, `playwright.config.mjs` retries (stay 0), `package.json`

## Done means

- [ ] The new Node test fails on the old code and passes on the new code (both outputs pasted).
- [ ] android-small plus desktop in one command, one worker: 0 failed, twice in a row.
- [ ] No existing test weakened, skipped or deleted.

## Needs from the owner

Nothing.
