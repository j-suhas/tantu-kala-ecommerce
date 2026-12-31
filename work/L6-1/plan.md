# Plan: L6-1 part A

Brief: `work/L6-1/brief.md`   Agent: tk-apps-script   Model: Opus
Tests first in `tests/gs/`; a commit after each step.

1. Token, link and message; `order.payInfo`
2. Log off-site order on top of the save of `order.create`
3. README, `rulings.md`, `handoff.md` with the menu patch and steps

At the end, side by side: build, vitest, test:uat, every `check:*`.

Approved: lead, 24 Dec 2026

# Plan: L6-1 part B

Agent: tk-frontend   Model: Opus   Branch: `task/L6-1-b-page`

1. The rules and words without a page (`src/components/paylink/`), with unit tests
2. The page and its states; what `UpiPay` needs from its page moves out of `Placed.tsx` without a change for the checkout
3. Browser tests in `work/L6-1/e2e-proposed/`, design gates, parity table with one row for each state of the mockup, `handoff-b.md`

At the end: build, then `check:*` and vitest side by side, `test:uat` alone, the browser tests on three devices.

Approved: lead, 25 Dec 2026
