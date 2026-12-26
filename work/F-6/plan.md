# Plan: F-6, order script foundation

Brief: `work/F-6/brief.md`   Agent: tk-apps-script   Model: Opus
Write each test first and see it fail. Commit after each step.

## Step 1: harness

A helper in `tests/` that loads all `apps-script/*.gs` with stand-ins for Sheet, cache, lock, properties, fetch and clock. `scripts/uat/fake-apps-script.mjs` is outside the role's scope: write the exact patch in the handoff, and the lead has it applied.
Verify: today's `Code.gs` tests pass through the new loader.

## Step 2: pricing engine in `.gs`

Verify: all cases of `tests/fixtures/pricing-cases.json`.

## Step 3: envelope, field checks, cleaning, tokens

Verify: `envelope.json`, `legacy.json` and every `breaksLimit` example; R-10, R-17, R-27, R-41.

## Step 4: counters and Log

Verify: a table-driven test over LLD-06 §2a and §2b; R-14, R-15, R-19.

## Step 5: price list

Verify: the rules of LLD-06 §3; R-02, R-11.

## Step 6: cells, tabs, references, migrate and reset

Verify: R-31, R-32, R-44, and the scopes (R-42).

## Step 7: `order.create`, `event.log`, `campaign.remaining`, `site.export`

Verify: all their examples; R-12, R-16.

## Step 8: the v1 path beside it, README, handoff

Verify: both positions of `V1_ENABLED` (R-59), `npm test`, build, every `check:*`.

## Done when

The acceptance list holds. `handoff.md` has the setup, patches for files outside the scope and the steps for the test Sheet; `rulings.md` is there. Committed, not pushed.

Approved: lead, 23 Dec 2026
