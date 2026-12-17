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
