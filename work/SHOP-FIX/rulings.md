# SHOP-FIX rulings

1. The placeholder script (fault 11) is repaired without a test. The guardrail hook refused the command that would have written the test, because
   it named the product file and the product pictures. Not tried another way. Cost if wrong: a developer sees it at the next placeholder.
2. "Clear all" gives the page back as it was opened: on `/shop/rakhis/` all rakhis, not the whole shop. Before, it went to `/shop/`. Cost: one press more to see everything.
3. A quick press again keeps the button at "Added" and does not count, however often it comes, until nobody pressed for 0.6 seconds. So Enter held down adds one piece.
4. A small photo no longer adds a step for the Back button.
5. Review, 31 Dec: each step for Back carries the page that made it, and Back loads the page anew when that is another one. Steps made in place
   on one page stay in place, so `/shop/` with a chip chosen still says "Shop".
6. A piece that storage did not take is taken out of the cart again, so the number and the cart page agree.
7. The help under "Add to cart" shows after 5 seconds and by style only, because no script can run then.
8. The page is loaded once more when the address moved on before the filter was ready. Cost if wrong: one extra load, never a loop, because the address and the page are then the same.
