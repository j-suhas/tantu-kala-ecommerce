# Task brief: L3-2, "I've paid" and the owner's email for a new order

- Requirements: CHK-7 (the claim that follows the pay screen), NFR-3, NFR-5. The email itself comes from LLD-06 §3 and §7 and D-66
- Role: tk-apps-script (Opus)   Release: launch   Risk: high (money, customer data)   Size: M
- Branch: `task/L3-2-claim-email` · PR base: `release/launch`
- Design: LLD-05 §2, §3, §4, §5; LLD-06 §2 (steps 4 to 10), §2a, §3 (rows `order.create` and `order.claimPaid`, Tokens, "A claim on a closed order"), §4 (statuses), §7 row "Each email send". Read `work/F-6/handoff.md` and `rulings.md` first
- F-6 built the pipeline and `order.create`. L3-3 builds the pay screen on this task

## Decisions quoted

> D-66 B-2: order emails to the owner carry only reference, items, total and city. Full address and phone stay in the Sheet.
> D-64 K-1: payment only after the server confirmed the order. K-7: unpaid orders expire after 3 days (the job is OPS-MENU, not this task).
> R-06 (THREATS): a claim needs the reference and the token. It moves `Placed` to `Payment claimed` and nothing else, never to `Paid`.

## What to build

1. **`order.claimPaid`**, by the table row in LLD-06 §3. Token first, compared in full length, before any row is read. Wrong token, wrong reference and unknown reference look exactly the same: `NOT_FOUND`, same text, and no measurable shortcut you can see in the code. `Placed` → `Payment claimed` with `claimedAt`, and `statusAt`. `Expired` and `Cancelled`: the status stays, `claimedAt` by the rule of the table. Any other status: nothing changes. The reply is the status that stands in the Sheet after the call.
2. Read the row before the lock and take the lock only if something will change; read it again inside the lock, find the row by its reference, not by the old row number (the owner may have sorted). `flush()` before the lock is released.
3. A status that somebody typed wrong in the Sheet: `SERVER`, a Log row, nothing written.
4. Limits of LLD-06 §2a for claims, the same for known and unknown references. A flood of claims for unknown references must not stop real customers' claims more than the LLD accepts.
5. **One email for each newly saved order**, after the lock, never inside it, never for a repeat of a saved order. Plain text, no HTML: reference, pieces with quantity and the customer's choices, five amounts, city, and `check` in plain words when it has a value. A link to the Sheet. No name, phone, address, pincode, note or gift message. Say "there is a gift message" or "there is a note" instead.
6. Recipients only from `OWNER_EMAIL`. Empty: no email, no error. Every customer text goes through `oneLine_` or the cleaner of `Checks.gs`, with a length cap, in subject and body. The subject holds only reference and total.
7. Email rules of LLD-06 §7: at or below `emailReserve` no single email; `check` already set (`many`, `phone`) means no single email, the digest gets it. No email sent or a failure: `check` becomes `no-email` if it was empty. None of this can change the reply: the order is saved and the customer sees `ok`.
8. No email for a claim. The status in the Sheet shows it, and a claim on a closed order goes into the digest (OPS-MENU).
9. The local fake (`scripts/uat/fake-apps-script.mjs`) shows these emails like the v1 ones and answers `order.claimPaid`. If it needs a change outside your scope, write the patch in the handoff.

## Threats, each with a test

R-06, R-14, R-18, R-28, R-31 and R-32 (`claimedAt` and `check` go through the write helper), R-13 (two claims at once; a claim while a new order is saved).
R-01, R-02, R-03 and R-29 are closed by F-6: check that the tests still run, do not build them again. R-22 belongs to L5-1, R-50 to PB-2.

## Acceptance

- [ ] Every reply and every status of `tests/contracts/order.claimPaid.json`.
- [ ] Every order status × claim: what is written and what is returned, as one table in the tests.
- [ ] Right token for another reference, a pay or upload token for the same reference, a token one letter off, a token of another length: `NOT_FOUND`, no write.
- [ ] A repeat claim writes nothing and answers without the lock.
- [ ] A fault at each service call: the order stays saved and the reply `ok`; a claim either stands in the Sheet and is answered, or neither.
- [ ] The email for an order with hostile texts (line breaks, "Total: 1", links, 200 letters, `=1+1`) is shown whole in a test, and holds none of the personal fields.
- [ ] Two orders at once: two emails; the same order five times: one.
- [ ] v1 is untouched: the v1 tests and the v1 emails do not change.
- [ ] `appsscript.json` needs no new permission.

## Not to touch

`src/`, `tests/contracts/contract.json`, the price list and the engine, `Code.gs` except what point 6 needs to share `oneLine_`. No job, no digest, no menu entry, no `order.status`.

## Review

tk-security and tk-reviewer (Opus), tk-test-breaker (Opus). No page, so no device, look or journey tester.
