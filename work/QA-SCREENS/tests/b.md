# QA-SCREENS part B, buying. Tester: tk-test-breaker, 31 Dec 2026, commit 669e118, slot 28 (local fake only)

Work in progress. Explore scripts: `work/QA-SCREENS/tests/b-explore/`.

- F1 (Blocker by the rule "shown total = recorded total"): on a page translated by the browser (text nodes replaced, as Chrome's translation does), every
  amount on the cart freezes. 1 piece ₹489, press +, tick the wrap: button and sum still say ₹489, the order goes out with ₹830. Simulated, not real Chrome.
- F2 (Minor): with "Check 4 details" the sticky column is 927 px high: "Place order" is out of sight beside the form at 1366x768 and smaller (ruling 4 says it stays).
- A hook refused a read-only `git log --no-merges` (word "merge"). Left alone.
- F3 (Major, new with C1 ruling 13): order placed, one more piece from the shop within 30 minutes in the same tab, cart icon: "Your order is placed. Your order is saved.",
  no list of pieces; "Your cart still holds 1 piece" stands at 1272 px (360x800), 1190 (iPhone, 664 high), 1095 (1366x768). J-3 of the release test had put it above the order.
- F4 (Minor): "Confirm my payment on WhatsApp" pressed, then a load: "Your order is placed" with the pay button, not "We can't tell ... don't pay again" (ruling 13 counts only app, copy, QR).
- F5 (Minor): 5000 typed as quantity becomes 1000 without a word, and the quote is for 1000.
- F6 (Minor): "one order to finish" on the cart icon, but after "Start a new order" the same tab says "Your cart is empty" also the next day; the order is the last link.
- e2e/rel-wild.spec.mjs describes the old "back to your cart" and is not named in the handoff.
