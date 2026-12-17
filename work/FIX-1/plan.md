# Plan: FIX-1, names in any script, and no formulas in the order sheet

Brief: `work/FIX-1/brief.md`   Agent: tk-apps-script (lead commits the two out-of-scope files)
Model: default   Branch: `task/FIX-1-order-intake` (rename your worktree branch with
`git branch -m task/FIX-1-order-intake`)   PR base: `release/r1`

The name rule, identical in both places, assigned to a `NAME_RE` constant:

```
/^[\p{L}][\p{L}\p{M}‌‍\s.'’-]{1,49}$/u
```

The cell guard (LLD-06 calls it `safeCell`):

```js
function safeCell_(v) {
  return typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}
```

## Step 0: make the local fake treat cells like Sheets (lead)

Files: `scripts/uat/fake-apps-script.mjs` edit
Change: on `appendRow` and `setValue`, a string starting with `'` is stored without it; a string
starting with `=` is stored as `#FORMULA! <value>`.
Verify: `npm run test:uat` → 7 pass, 1 todo.

## Step 1: write the failing tests (tk-apps-script)

Files: `tests/uat/fake-backend.test.mjs` edit; `tests/unit/name-rule.test.mjs` create
Change: turn the Devanagari `todo` into a real test; add accepted names `கார்த்திக்`,
`सूर्‍यवंशी` (contains U+200D), `D’Souza`, and rejected `R2D2`, `a@b`, `<b>`, `=1+1`. Add one
order with `=`, `+`, `-`, `@` values in address, note, phone, ref, item name and `payable`, and
assert every stored cell equals the literal input and none starts with `#FORMULA!`. The unit test
reads `NAME_RE` from `src/scripts/checkout.ts` and `apps-script/Code.gs` and asserts they match.
Vitest runs `tests/unit`; `node --test` runs `tests/uat`.
Verify: `npm test` → the new tests FAIL for the reasons above. Paste the failures.

## Step 2: fix the script (tk-apps-script)

Files: `apps-script/Code.gs` edit
Change: add `NAME_RE` and use it in `validateOrder`; add `safeCell_`; map it over the whole row
in `appendToSheet` (every column, not a chosen few).
Verify: `npm run test:uat` → all pass.

## Step 3: mirror the rule in the form (lead)

Files: `src/scripts/checkout.ts` edit (`NAME_RE` only)
Verify: `npm test` → all pass; `npm run build` → Complete.

## Step 4: fix the README (tk-apps-script)

Files: `apps-script/README.md` edit
Change: config is in Script Properties (`NOTIFY_EMAIL`, `SITE_URL`; unset `SITE_URL` means the
live site's price list, an empty value skips the price check); the separate test spreadsheet and
script, never the production Sheet; updating a deployment through Manage deployments → Edit →
New version keeps the URL; the URL goes in `PUBLIC_ORDER_WEBHOOK_URL`, not `site.mjs`.
Verify: `node .claude/scripts/prose-lint.mjs apps-script/README.md` → no findings.

## Step 5: flag order lines the price list cannot vouch for (added after SD-1)

Files: `apps-script/Code.gs` edit; `tests/uat/fake-backend.test.mjs` edit
Change: failing tests first; then fetch the price list once in `doPost`, add `badLines_`, and
pass its result to the sheet row and the email. Flag only, never reject.
Verify: `npm run test:uat` → all pass.

## Part B (D-102): smaller checkout bugs

The tester tests already exist on this branch and fail now. Each step: remove that test's
`test.fail` or `fixme` marker, watch it fail, fix, watch it pass. Verify:
`TK_UAT_SLOT=1 npx playwright test e2e/sd1-journey.spec.mjs e2e/sd1-device.spec.mjs`.

Step 6: quantity, whole pieces (J4, D2, J7). `product.ts`: leave the box empty while typing, set it
on blur, round down. `cart.ts` `addItem` and `setQty`: whole numbers, at least 1. `checkout.ts`
`clampQty`: round down.
Step 7: another tab (J3). `cart.ts`: on a `storage` event for the cart key, emit the change event
(new cause `sync`). `checkout.ts`: `renderTotals` stores the shown total on the total element;
submit stops, re-renders and says "Your bag changed. Check the total and place the order again" when
the stored total is not the total it is about to record.
Step 8: old bag (J2). `checkout.ts` before the first render: compare each item with `products`
(same price rule as the Add button). Remove sold-out and unknown items, set the current price, cap at
stock, and show a `role="status"` note on the cart page.
Step 9: paid survives reload (J6, D5). `StoredOrder` gains `claimed`; set it in the "I've paid" handler;
`restoreOrder` shows the thank-you state when it is set. Move the thank-you code into one function.
Step 10: phone paste (D6, J8). `cart.astro`: replace `maxlength="10"` with room for a pasted number;
`normPhone` stays the one place that cleans it.
Step 11: errors (D4). `showErr` sets `aria-invalid` and `aria-describedby`, `clearErr` removes them;
a failed submit focuses the first invalid field.
Step 12: large text (D3). Let the cart row wrap so Remove and the quantity box stay reachable at
150% and 200%. Small class changes only; if it needs a redesign, defer it and say so.
Step 13: screen reader (D7). Toast gets `role="status"`; Header cart link label includes the count and
updates with it; quantity box gets `aria-label`; focus moves to the payment screen heading after Place
order.

## Done when

- Every step verified; `verify` → Result: PASS; brief acceptance criteria 1–14 met.

Approved: lead, 17 Dec 2026 (D-98)
