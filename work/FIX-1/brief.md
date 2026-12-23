# FIX-1: order intake and checkout fixes

Written by the lead, 17 Dec 2026. PR base: `release/r1`. Risk: money record, customer data,
Apps Script. Reviewers: `tk-reviewer` and `tk-security`.

## Problem

1. **Real customers can't order.** `^[\p{L}][\p{L}\s.'-]{1,49}$` rejects Devanagari and Tamil
   names with vowel signs, because matras are marks (`\p{M}`), not letters. `सुहास` fails. The same
   rule sits in `src/scripts/checkout.ts` (NAME_RE) and `apps-script/Code.gs` (`validateOrder`).
   It also rejects the curly apostrophe phones type in `D’Souza`.
2. **A customer's text can run as a formula in the owner's sheet.** `appendToSheet` passes
   address, note, phone, item names, ref and amounts straight to `appendRow`. Google's docs: "If a
   cell's content begins with `=`, it's interpreted as a formula." The web app accepts anonymous
   orders. This breaks an existing control: SECURITY T5 and LLD-06 (`safeCell()`).
3. `apps-script/README.md` still says to edit `NOTIFY_EMAIL` in code and to paste the URL into
   `site.mjs`. Both are wrong today.

4. **The tamper check can be passed.** Found by the SD-1 shakedown (data and breaker testers
   separately): an order with a made-up item, a negative or part quantity, or a sold-out item is
   recorded with `Match? = YES` when the total matches the arithmetic. This breaks SECURITY T2.

## Requirements and decisions

- CHK-6: short checkout form (name, phone, address, pincode, one note).
- SECURITY T5: "Apps Script writes all user text as plain text (prefix values starting with
  `= + - @` with an apostrophe)".
- D-100: the test backend is its own spreadsheet and script; never use the production Sheet for
  testing. D-96: local fake for attack testing.

## Acceptance criteria

1. Names with marks are accepted by the form and the script: `सुहास जयभाये`, `கார்த்திக்`,
   `सूर्‍यवंशी` (has a zero-width joiner), `D’Souza`. Digits, `@`, `<`, `>`, `=` are still rejected.
2. The two name rules are identical, and a test fails if they drift.
3. An order with `=`, `+`, `-` or `@` at the start of the address, note, phone, ref, item name or
   amount is stored as that literal text, never as a formula. Honest orders, `Match?` and
   "I've paid" behave as before.
4. The local fake treats cells the way Sheets does (leading apostrophe hidden, leading `=` is a
   formula), so test 3 fails before the fix and passes after it.
5. README: config lives in Script Properties; the separate test project; how to update an
   existing deployment without changing its URL; where the URL goes now. Plain language.

6. An order with an unknown or sold-out item, or a quantity that is not a positive whole number, is
   still recorded, reads `Match? = MISMATCH`, and the owner's email says which line and why. A
   made-to-order item is a normal order. With no price list, quantities are still checked.

## Out of scope

Length limits on fields, server-side re-pricing changes and the R2 backend rebuild (F-6).

## Files

`apps-script/Code.gs`, `apps-script/README.md`, `tests/uat/fake-backend.test.mjs`, a drift test
under `tests/` (tk-apps-script). `src/scripts/checkout.ts` and `scripts/uat/fake-apps-script.mjs`
are outside that role's scope: the lead commits those on the same branch.

## Part B: smaller checkout bugs from the SD-1 shakedown (added 17 Dec, owner decision D-102)

Found by the journey and device testers on today's checkout, each with a test on this branch
(`e2e/sd1-journey.spec.mjs`, `e2e/sd1-device.spec.mjs`). Requirements: CHK-6, NFR-2, NFR-9;
LLD-04 §3 and §7; MOBILE-UX-STANDARD §3.

7. **Quantity (J4, D2).** On a product page, clearing the box and typing 3 gives 13. The cart page
   already handles this. Whole pieces only, on both pages (J7).
8. **Bag changed in another tab (J3).** The page shows ₹225 and the order records ₹411. The page
   must follow changes made in another tab, and an order is never recorded with a total other than
   the one on screen.
9. **Old bag (J2).** A sold-out or unknown item is removed, and a changed price is updated, with a
   plain note, before the customer can order.
10. **"I've paid" survives a reload (J6, D5).** A claimed order shows the thank-you state, not the
    payment screen again.
11. **Phone paste (D6, J8).** `+91 90000 00001`, `90000 00001` and `919000000001` all give
    the ten-digit number. None records a wrong one.
12. **Errors you can see (D4).** An invalid field gets its error next to it, focus moves to the
    first one, and it is marked invalid for screen readers.
13. **Large text (D3).** At 150% and 200% text the Remove button and quantity box stay reachable.
14. **Screen reader basics (D7).** Cart toast announces itself, the header cart link includes the
    count, each quantity box has a name, and focus moves to the payment screen after Place order.

**Not in R1:** an order that was not recorded still shows the pay screen, and offline says "Order
placed" (J1, D1: D-30, D-64, R2). Status spellings and `hidden` (J6 status tests, F5): needs a
decision on what `hidden` means. Pay-link token type (F4): R2. PII scanner gaps (breaker h to l):
own task S-14. City and State skipped by Tab: Minor, later.

**Files (Part B):** `src/scripts/checkout.ts`, `src/scripts/product.ts`, `src/scripts/site.ts`,
`src/lib/cart.ts`, `src/pages/cart.astro`, `src/components/Header.astro`, `src/layouts/Base.astro`.

## Added while the task ran (17 Dec)

The brief grew twice; the plan and `rulings.md` hold the detail.
- **D-102, smaller checkout bugs** (Part B above), and the five-tester findings that followed.
- **Extra files:** `src/lib/order.ts` (the "I've paid" request waits for its order), `src/pages/pricing.json.ts`
  (exports each name), `src/components/Header.astro`, `src/layouts/Base.astro`, `src/pages/cart.astro`,
  `src/scripts/product.ts`, `scripts/uat/fake-apps-script.mjs` (cell model and lock stub), and the
  tests `e2e/fix1-*.spec.mjs`, `tests/uat/fix1-*.test.mjs`, `tests/unit/name-rule.test.mjs`.
- **Order script rules added:** each line's name and price must match the price list; a quantity
  must be a whole number from 1 to 1000; an identical repeat (same ref, amount, name, phone) adds no
  row or email; customer text in names, refs and item lines is put on one line.
- **What the page cuts and what the server flags:** the page limits a quantity to 1000 and removes
  unknown or sold-out items from an old cart. The server flags anything that still arrives
  (tampered posts) as `MISMATCH` with a reason in the email.
