# Plan: L3-3, order placed and UPI payment

Brief: `work/L3-3/brief.md`   Model: Opus
Tests first where there is logic, a commit after each step.

## Part A, `task/L3-3-a-pay`
1. `src/components/checkout/pay.ts`: what may show for an order at a moment (points 3 to 5), the claim result (point 6), texts. Pure. `tests/unit/checkout-pay.test.ts`
2. `src/components/checkout/{Placed,Pay,Claimed}.tsx`, styles in `checkout.css`; wired in `CheckoutApp.tsx`
3. Claim that survives leaving the page; events
4. Browser spec with the switch on: happy path with decoded QR, the status table, clocks, claim faults. The builder may not write in `e2e/`: it goes to `work/L3-3/e2e-proposed/`, the lead moves it
5. `gates.md`, `rulings.md`, `handoff-a.md`. An `'old'` build compared with the one before: no difference

## Part B, `task/L3-3-b-switch`, after part A is merged
6. Switch on; run the whole suite; `old-tests.md`
7. New tests for what has none; then remove old code and old tests
8. Points 14 and 15; `handoff-b.md`

Verify at the end, at the same time: `npm run build`, `npx vitest run`, `npm run test:uat`, every `check:*`, then the browser specs of the task.

Approved: lead, 24 Dec 2026
