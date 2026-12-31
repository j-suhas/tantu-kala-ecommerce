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

Round 2 (31 Dec, after `work/QA-SCREENS/tests/a.md`)

9. A3: `/shop/` with an occasion shows one list. "Featured" keeps the pieces of the occasion first; price and "new" sort the whole list, because
   nothing on that page tells two groups apart. The page of an occasion keeps its two groups with the heading (LLD-03 section 3). `groupForOccasion` in
   `src/lib` is right for that and unchanged. Cost if wrong: one line in FilterBar.
10. A6: asked for more than is left, nothing is added, and the message says how many there are and how many she has. Not a part of it: she chooses.
11. A2: "Added" stays on for the second, different press, the message comes again, and the 0.6 seconds start anew.
12. A1, A4: the height of the header is worked out in CSS from its parts, so it is right before any script runs. A test measures it on 11 widths and 35
    text sizes. A change of the logo or the menu button turns that test red. Cost: text made larger without the root size changing is not seen.
13. A7: "Diwali, made by hand" looks the same and still names the band, but is no heading.
14. A9 is left: `src/lib/form-checks.ts`, the contract and the order script all count the same way. They must change together.
15. A10: the digit goes in as 0 to 9. Where the browser does not tell the digit, the box keeps its number.
16. A11: after 5 seconds, and only when the address asks for something.
