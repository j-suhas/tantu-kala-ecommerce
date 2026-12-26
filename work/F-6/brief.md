# Task brief: F-6, the new order script (foundation)

- Source: LAUNCH-SPRINT wave 2; LLD-06 (v0.2), LLD-05 §2 to §4a; NFR-4; D-25, D-29, D-30, D-66
- Role: tk-apps-script on Opus   Release: R2   Risk: high (orders, money, customer data)
- Branch: `task/F-6-backend`   PR base: `release/launch`
- Depends on: CTR-1 and F-5 merged, and the lead's `/pricing.json` fields (LLD-05 §9a)

## Why

Today's script takes an order and answers nothing the page can read. F-6 builds the part that every later server task stands on: one entrance, checks, limits, a lock, the Sheet tabs, and prices worked out by the same rules as the site.

## What to produce

1. New plain `.gs` files in `apps-script/` for: router, field checks and cleaning, counters, tokens, price list, pricing engine, writing cells, references, Log, migrate and reset for the test Sheet, `appsscript.json` with explicit scopes.
2. Handlers: `event.log`, `campaign.remaining` (answers `NOT_FOUND`), `site.export` (settings and reviews from the tabs), and `order.create` up to a saved order: it is the action that proves the pipeline. L3-2 adds the email, digest and everything else around orders.
3. A test helper that sends the contract examples through the real `doPost`, with all `.gs` files loaded.
4. A README section: setup list, how to migrate the test Sheet, how to check it.

The other actions answer `SERVER`, `retryable: false` until their task builds them (L3-2, L4-1, L5-1, L5-2, L6-1).

## The old script keeps working until the pages have moved

The site still sends v1 messages until L3-1 and L3-3 are merged. So during this sprint:

- A message **without** `v` goes to the v1 code in `Code.gs`, unchanged. All of today's tests and browser specs stay green.
- A message with `v` goes to the new router.
- One constant, `V1_ENABLED`, switches the old path. L3-3 removes the path and the constant; from then on a v1 message gets the answer of LLD-05 §2a (R-59). F-6 tests both positions of the switch.
- v1 and v2 use different tabs. The v2 tabs have the names of LLD-06 §4. If v1's `Orders` tab is in the way, the v1 path gets another tab name, and migrate archives the old one. Say in `rulings.md` how.

The production script is not touched. It stays at its address; Suhas makes the new one from the launch checklist.

## Rules

1. The contract wins. If LLD-05, LLD-06, the types and the examples disagree, or leave a choice a customer or the owner would notice, stop and ask the lead.
2. Money: whole-number rounding as in F-5. Read the F-5 brief rules 1 to 8 and rulings 1 to 10, then its handoff and fixture. The `.gs` engine runs all of `tests/fixtures/pricing-cases.json`.
3. The five amounts in the reply and on the row come from the server. The total never changes after the row is written.
4. Every cell goes through one helper. No fetch, email or Drive call inside the lock.
5. No customer text in a reply, the Log tab or `console`.
6. Functions that are not entry points or menu items end in `_` (R-41).
7. The "changes no price" unit test stays until the new production script is confirmed live.
8. No Google credentials and no push. The lead pushes to the test copy after the merge.

## Threats to close, each with a test

R-02, R-10, R-11, R-12, R-13 (keep it closed), R-14, R-15, R-16, R-17, R-19, R-27, R-31 (keep it closed), R-32, R-41, R-42, R-44, R-59. R-18 does not apply yet: the v2 path sends no email in F-6. The test for each is in `work/release-launch/THREATS.md`. Name each test after its threat.

## Acceptance

- [ ] Every example for the actions above gives the reply in the file, through the real `doPost`, and `replyProblems` finds nothing in any reply of any test.
- [ ] The same key and message three times: one order, the same answer. Another message with that key: nothing of the first.
- [ ] The lock refuses once: no row and "try again"; then exactly one row. A stop between the items and the order row leaves no order.
- [ ] Each counter in LLD-06 §2a: the last allowed try passes, the next is marked or refused as the table says, and the numbers equal `contract.json`.
- [ ] The daily Log caps hold and an order is still saved after them.
- [ ] The price list rules of LLD-06 §3: site down, bad list, old list with another build ID, old tab with a current list. At most one fetch a minute.
- [ ] Migrate and reset refuse on anything but the test Sheet with `ENV` exactly `test`; old rows stay in an archive tab; a second migrate changes nothing.
- [ ] Every property of the setup list missing or wrong gives the behaviour in the table.
- [ ] All v1 tests and `core-order` in the browser still pass.
- [ ] Build, `npm test`, every `check:*`.

## For the lead, on the test Sheet after the merge

Whether the browser can read replies (D-30); whether `1/2`, `0012`, `1e5`, `TRUE` and `=1+1` come back as typed; cold-start time; the size limit. Leave a short list of steps in the handoff.

## Review

tk-security and tk-reviewer (both Opus), then all five testers and tk-qa.

Needs from the owner: nothing.
