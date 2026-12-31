# Repairs from the final review: review

## Area 1, the order script

The findings came from the final review (tk-security, Opus). The lead read the whole change of the script against them: each one is repaired as asked, and nothing else changed its behaviour. No second reviewer and no new attack test; the repairs are small, and the existing attack tests pass on them.

Rulings 1 to 14 confirmed. Accepted: thirty false claims newer than a real one still hide it for that day (the total is always named).

**After L3-3 part B:** the old order path and `V1_ENABLED` go out of `Code.gs`; `doPost` and `doGet` stay.

**SECURITY.md at SEC-REL.** T12: "Choices and free text of an own-price order stand in `OrderItems.name`; Erase empties it." T14: "Google's daily allowances are shared by the public door, the menu and the jobs; nothing is read while the script loads, so a flood does not take Mark paid away." T1: "A claim is free for a stranger, so lists of claims show the newest first."

## Areas 3 and 4, content and redirects

The findings (3.1 to 3.4 and 3.7) came from the final review. The lead read the whole change against them and applied the three patches: each finding is repaired as asked. No second reviewer and no attack test; the change touches no order, payment or customer data.

All rulings in `rulings-content.md` confirmed. Accepted: a product that is merged into a release and removed before launch needs a redirect, although its address was never live.

3.5 and 3.6 wait for L3-3 part B.

Verdict: approve

## The old order path goes (`task/FIX-old-order-path`)

tk-security (Opus), 26 Dec: approve, no High. An order of version 1 and odd messages get one fixed refusal. No removed function is still called. Moving, listing and erasing old orders use nothing that went. The five permissions are still needed.

Accepted: the guard sees the saved code, not the deployed one; the checklist has the step. The script no longer asks India Post about the pincode: the checkout does that while she types, but the owner gets no hint about a place without delivery (LATER). R-01 and R-59 are closed in code; retiring the old script is Suhas's step.

Verdict: approve
