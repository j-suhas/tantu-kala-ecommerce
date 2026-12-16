# FIX-1 — order intake: names in any script, and no formulas in the order sheet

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
