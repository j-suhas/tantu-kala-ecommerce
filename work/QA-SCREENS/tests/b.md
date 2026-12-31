# QA-SCREENS part B, buying. Tester: tk-test-breaker, 31 Dec 2026, commit 669e118, slot 28 (local fake only)

Work in progress. Explore scripts: `work/QA-SCREENS/tests/b-explore/`.

- F1 (Blocker by the rule "shown total = recorded total"): on a page translated by the browser (text nodes replaced, as Chrome's translation does), every
  amount on the cart freezes. 1 piece ₹489, press +, tick the wrap: button and sum still say ₹489, the order goes out with ₹830. Simulated, not real Chrome.
- F2 (Minor): with "Check 4 details" the sticky column is 927 px high: "Place order" is out of sight beside the form at 1366x768 and smaller (ruling 4 says it stays).
- A hook refused a read-only `git log --no-merges` (word "merge"). Left alone.
