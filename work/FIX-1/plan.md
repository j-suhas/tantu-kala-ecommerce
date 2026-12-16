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

## Done when

- Every step verified; `verify` → Result: PASS; brief acceptance criteria 1–6 met.

Approved: lead, 17 Dec 2026 (D-98)
