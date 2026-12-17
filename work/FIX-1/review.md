# Review: FIX-1 order intake and checkout fixes

Verdict: approve

Reviewers: tk-reviewer (spec, code quality), tk-security (Apps Script, customer data). Both ran
read-only; the lead ran every test (see `verify.md`). Text below is their reports, shortened.

## Round 1
- tk-security: approve, no Blocker or Major. Minors (all fixed): huge or non-finite quantity read
  as `Match? YES`; reconcile saved only when it had notes; `read()` trusted stored JSON; a line
  break could forge a line in the email warning.
- tk-reviewer: changes requested. Major: acceptance criteria 1, 7, 9, 11, 12, 13, 14 had no test.
  Minors: quantity Infinity, a stale comment in a tester spec. Fixed by `e2e/fix1-checkout.spec.mjs`
  (each test fails on the old code), the quantity cap and the comment.

## Round 2 (tip fde752a, then fixes in ced34fd)
- tk-security: approve, no Blocker or Major.
  1. Minor: `qty`, `order.ref` and `c.name` written raw into the Items cell and email: fixed
     (`oneLine_` on qty, price, ref, name, phone), test added.
  2. Minor: the repeat key (ref, amount, name) could be pre-sent by someone who guessed a ref: fixed,
     the phone is part of the key and a different order with the same ref is recorded; tests added.
  3. Minor: no lock, two simultaneous double taps could add two rows: fixed with
     `LockService.getScriptLock().tryLock(10000)`; if the lock is busy the order is recorded anyway.
  4. Minor, accepted: Subtotal, Item Count, Coupon and Shipping are client text; `Match? YES` vouches
     for items, unit prices and the total. The name check is skipped if `pricing.json` has no `name`,
     so deploy the site before the script (in `verify.md` and the UAT notes).
  Clean: `Match? YES` needs a real integer quantity 1 to 1000 and a name and price that belong to the
  slug; the header is created only for the first order; `safeCell_` still wraps all 15 columns;
  `showCartNote` uses `textContent`; stored data is validated; the ref reaches the UPI link only
  through `URLSearchParams`; UPI payee and amount unchanged; no PII in storage.
- tk-reviewer: approve, no Blocker or Major. Round 1 gaps closed. Minors: no lock (fixed); a repeat
  needs the phone in its key (fixed); README did not mention repeats or the 1000 cap (fixed);
  `read()` did not check `qty` (fixed); `reconcileCart` lowers a quantity over 1000 without a note
  (left: the page cannot reach it); the brief's file list was out of date (fixed, "Added while the
  task ran"). None of my test edits weakens a tester's test in substance; W2 lost the "different
  phone" check, noted in `verify.md`.
- Hard rules: no new dependency, Tier 0, `payable` re-checked on submit.

## Lessons for the lead (from the reviewers)
- When a fix moves a check to the other side (drop on repeat), ask who can pre-send the key and
  which fields the key leaves out.
- Write what the page cuts and what the server flags into the brief before the fix, so the
  rulings and the spec agree and test edits need no explanation.
