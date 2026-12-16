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
