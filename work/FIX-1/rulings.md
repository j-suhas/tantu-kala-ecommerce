# FIX-1 rulings

- **Lead implemented it instead of `tk-apps-script`.** The 5-hour usage window was at about 70%
  and testers were still running. `tk-reviewer` and `tk-security` review it unchanged.
- **Approval line added after the code.** The plan was written first; the plan gate blocks worker
  edits, not the lead's, and the `Approved:` line was missed until now.
- **`safeCell_` also turns lists and objects into text** (wider than the plan's first version), so
  a crafted payload cannot slip a formula past the type check.
- **Item-line check added to scope.** Same function and same control family (SECURITY T2). It only
  flags; rejecting orders would be a new rule, which is the owner's call.
- **`MISMATCH` reused** for bad lines, not a new `Match?` value. The email gives the reason.
- **Invisible characters written as escapes** in both name rules.
- **Part B added (D-102).** The owner approved fixing the smaller checkout bugs in R1. One task, one
  test pass, because they share files and the testers' tests already exist on this branch.
- **Tester tests came in with the task.** Deferred ones are marked `it.fails` with the reason on line 2.
  Their e2e specs are left as the testers wrote them until each fix removes its marker.
- **Lead builds Part B**, again because of the usage limit; independent review and tester pass unchanged.
- **One tester test adjusted.** `sd1-breaker` M2 "a sold-out piece cannot be ordered" filled the form
  unconditionally. With the fix the piece is removed and there is no form, so it now checks the
  note and fills the form only if one is there. The assertion (no order recorded) is unchanged.
- **Order-not-recorded tests marked `test.fail`** (J1, data F1, breaker F2, device D1) with the R2
  reason in the marker.

## Second tester pass (FIX-1, 17 Dec)
- **Five testers again** (breaker, data, journey, device, look). Reports in `work/FIX-1/tests/`.
  Tester screenshots stay on the local tester branches (about 1.5 MB, not committed).
- **A name check on every order line** (name and price against `/pricing.json`) because the breaker
  showed a real slug sent with another product's name and price read `Match? YES`. The sheet shows
  the line's own name, so it has to belong to the slug. Names compare with spaces flattened and
  trimmed (one catalogue name ends in a space). An old bag takes today's names when the cart page
  opens, so a renamed piece is not flagged.
- **A repeat order is the same ref, amount and name.** A different order with the same ref is still
  recorded: losing an order is worse than a second row.
- **"I've completed the payment" is disabled for 0.9 s** after the pay screen shows. The journey
  tester found the pay screen swaps in under the thumb of a double tap. Playwright waits for an
  enabled button, so existing tests need no change.
- **"I've paid" waits for its order request** (`order.ts`), so the claim cannot reach the sheet
  before the row exists.
- **Small text uses `text-[#9A4D2C]`** (the D-89 text terracotta) as a one-off class. The design
  token comes with the redesign task; this swaps then.
- **Cart quantity cap 1000** on the page and in `Code.gs`. The browser test for 1001 now expects the
  page to cut it to 1000; the server flag for 1001 stays tested in `tests/uat/fix1-breaker-server.test.mjs`.
- **Half-written last order** (no amount): ignored; the customer sees the empty cart. The breaker's
  E3 test now expects that instead of a pay screen.
- **Tester specs use the shared fake phone** (`9000000001`) and no email-shaped values, so `check:pii`
  stays green without widening its allowlist.
- **DEV-3 narrowed:** `/cart/` at 200% text on 320 px no longer scrolls sideways; the header on other
  pages still does (older than FIX-1), so `test.fail` stays for those two.
- **Deferred, tests marked** (reasons in each marker): offline and unrecorded orders (R2, D-30,
  D-64); unpaid earlier order not findable after adding an item; changed-cart note lost on reload;
  25 h plain empty message; comma in a name message; leading apostrophe eaten; phone forms `0091`,
  `+91 (0)` and Devanagari digits; a name with a line break or tab (MailApp behaviour unverified);
  toast shape; thumbnails 79 kB for 48 px; QR canvas has no name; header at 200% on 320 px.
