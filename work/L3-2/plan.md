# Plan: L3-2, "I've paid" and the owner's email

Brief: `work/L3-2/brief.md`   Model: Opus
Tests first in `tests/gs/`, seen failing, a commit after each step. New code in files of its own.

1. `apps-script/Claims.gs` with `order.claimPaid`, wired in `Router.gs`; `tests/gs/claims.test.mjs`
2. `apps-script/Emails.gs`: the text as a pure function; `tests/gs/emails.test.mjs`
3. Sending after the lock, quota, `check`; faults at each call; `order.create` replies unchanged
4. README of `apps-script/`: `OWNER_EMAIL`, the words `Payment claimed` and `no-email`, new Log words. The table of Log words has a test
5. `work/L3-2/handoff.md`: what L3-3 calls and gets, steps for the test Sheet in the form of the F-6 handoff, what goes to OPS-MENU. `rulings.md`

Verify each: `npx vitest run tests/gs`. At the end, at the same time: `npm run build`, `npx vitest run`, `npm run test:uat`, every `check:*`.

Approved: lead, 24 Dec 2026
