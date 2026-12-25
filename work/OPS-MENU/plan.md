# Plan: OPS-MENU part A

Brief: `work/OPS-MENU/brief.md`   Agent: tk-apps-script   Model: Opus
Tests first in `tests/gs/`, seen failing; a commit after each step.

1. Column `paymentRef`, protected columns, tab maker, contract test. The LLD-06 text as a sentence in the handoff
2. `Paid.gs`: Mark paid with Customers totals. `tests/gs/paid.test.mjs`
3. `Shipped.gs`: Mark shipped, courier templates. `tests/gs/shipped.test.mjs`
4. `onEdit`. `tests/gs/edit.test.mjs`
5. `Jobs.gs`: expiry, then the digest. `tests/gs/jobs.test.mjs`
6. `Scan.gs`: the nightly scan, Log clean-up. `tests/gs/scan.test.mjs`
7. Menu items, trigger set-up, `openOrders` warning, permissions
8. README, `work/OPS-MENU/rulings.md` and `handoff.md`

File names are a suggestion. Verify each: its own test file. At the end, side by side: `npm run build`, `npx vitest run`, `npm run test:uat`, every `check:*`.

Approved: lead, 24 Dec 2026
