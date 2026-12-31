# Plan: L3-1, the new cart and checkout

Brief: `work/L3-1/brief.md`   Model: Opus
Tests first, seen failing, a commit after each step.

## Part A (tk-data)

1. `src/lib/bag.ts`, `tests/unit/bag.test.ts`
2. `src/lib/checkout-machine.ts`, `tests/unit/checkout-machine.test.ts`
3. `src/lib/form-checks.ts`, `tests/unit/form-checks.test.ts`
4. `src/lib/checkout-store.ts`, `tests/unit/checkout-store.test.ts`
5. `src/lib/checkout-order.ts` and the free-delivery function, `tests/unit/checkout-order.test.ts`

Verify each: `npx vitest run <its test>`. At the end: `npm run build` with `dist/` equal to before, `npx vitest run`, `npm run test:uat`, every `check:*`.
Done: `work/L3-1/handoff-a.md` with the functions part B calls, in order; `rulings.md`. Stop there.

## Part B (tk-frontend)

6. The switch, the island with bag and totals
7. Details form, offers, gift, summary
8. Placing, failure, WhatsApp, `'whatsapp'` mode
9. Product page, header count, shipping page
10. Browser tests, screenshots, `work/L3-1/gates.md`, `handoff-b.md`

Verify: as in the brief, on android-small, iphone and desktop.

Approved: lead, 24 Dec 2026
