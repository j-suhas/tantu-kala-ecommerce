# SHOP-FIX rulings

1. The placeholder script (fault 11) is repaired without a test. The guardrail hook refused the command that would have written the test, because
   it named the product file and the product pictures. Not tried another way. Cost if wrong: a developer sees it at the next placeholder.
2. "Clear all" gives the page back as it was opened: on `/shop/rakhis/` all rakhis, not the whole shop. Before, it went to `/shop/`. Cost: one press more to see everything.
3. A quick press again keeps the button at "Added" and does not count, however often it comes, until nobody pressed for 0.6 seconds. So Enter held down adds one piece.
4. A small photo no longer adds a step for the Back button.
5. The help under "Add to cart" shows after 5 seconds and by style only, because no script can run then.
