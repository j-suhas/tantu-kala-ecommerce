# Repairs from the final review: review

## Area 1, the order script

The findings came from the final review (tk-security, Opus). The lead read the whole change of the script against them: each one is repaired as asked, and nothing else changed its behaviour. No second reviewer and no new attack test; the repairs are small, and the existing attack tests pass on them.

Rulings 1 to 14 confirmed. Accepted: thirty false claims newer than a real one still hide it for that day (the total is always named).

**After L3-3 part B:** the old order path and `V1_ENABLED` go out of `Code.gs`; `doPost` and `doGet` stay.

**SECURITY.md at SEC-REL.** T12: "Choices and free text of an own-price order stand in `OrderItems.name`; Erase empties it." T14: "Google's daily allowances are shared by the public door, the menu and the jobs; nothing is read while the script loads, so a flood does not take Mark paid away." T1: "A claim is free for a stranger, so lists of claims show the newest first."

Verdict: approve
