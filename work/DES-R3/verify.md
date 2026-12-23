# Verify: DES-R3 part A (23 Dec 2026)

Design files only; no site code or data changed.

- Lead opened every state of all three mockups at 360 px, and the checkout at 1280 px.
- Builder (not rerun by the lead): no sideways scroll at 320, 360, 412 and 1280 px, or at 360 px with 200% text.
- `ui-lint` and `prose-lint`: rerun by the lead after the corrections below.
- Not checked: a real Android phone, in-app browsers, screen readers, open keyboard. The page builds are tested for these.

Found and fixed: checkout state 1 said "Add ₹39 more for free delivery". ₹739 less 20% is ₹592, under
the ₹599 line. The right amount is ₹48 (₹748 less 20% is ₹599).

## Part B (23 Dec 2026)

- Lead opened every state of all eight mockups at 360 px.
- Builder (not rerun by the lead): no sideways scroll at 320, 360, 412 and 1280 px, or with 200% text; screenshots at 1280 px.
- `ui-lint` and `prose-lint`: rerun by the lead on the three files corrected below.
- Not checked: as in part A.

Found and fixed: a shop card with an "Add" button (approved cards have none); "No name given" as a
reviewer's name; "run from Pune", which D-60 replaced.

Result: PASS
