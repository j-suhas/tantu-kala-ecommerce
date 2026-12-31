# The browser tests of the old cart

One line for each file of `e2e/` that opened the old cart. "Goes" means that the whole file goes with `b-e2e.patch`. "Stays" means that only the tests of the old cart go.
New tests: `core` = `core-order`, `shop` = `l3-3-shop-journey` (both new in part B), `bag`, `journey`, `look`, `press`, `tabs`, `device`, `hostile`, `money`, `orders`, `privacy`, `wild` = `l3-1-…`, `pay`, `pay-tabs`, `pay-look`, `breaker`, `owner`, `pay-device` = `l3-3-…`.

| File | What it proved | What proves it now | |
| --- | --- | --- | --- |
| `core-order` | One order: total shown = UPI amount = sheet, owner email, "I've paid" | `core`, written new under the same name, with a sum worked out in the test | replaced |
| `cart-r` | Sums of several carts; no sideways scroll, no cut text, tap targets of 44 px at 200% text | `core`, `money`, `bag` ("free delivery", "offer codes"); `look`, `pay-look` | goes |
| `cart-r-look` | Contrast of the hints in the form; no box inside the pay card; no buzzword | `shop` (contrast of every text and hint, buzzwords). The box rule was a rule for the look of the old pay card; the new one has its own mockup, and `pay-look` measures it | goes |
| `cart-r-device` | Money with 1 and 3 pieces, at the offer line, with typed quantities, an old cart; one order after a double tap, Enter twice and a reload | `core`, `money`, `bag` ("quantity"), `shop` ("old prices…"), `orders` ("hammering"), `pay` ("a real order") | goes |
| `cart-r-device-a11y` | Tab order, rings of 3:1, names, first wrong field, focus after Remove, JavaScript off, dark, less motion | `shop` ("Tab reaches…", contrast in light and dark, "another tab…" for the focus), `bag` ("an empty form", "without JavaScript"), `look`. The green tone of the pincode hint no longer exists | goes |
| `cart-r-device-layout` | Cart and pay screen at five widths, 100% and 200% text; the footer at 200% | `look`, `pay-look` at 320, 360, 412 and 1280 px. 768 px is not measured any more. The footer tests stay | stays |
| `f5-breaker-wild` | An old cart gets today's prices, and card, page, cart, UPI and sheet agree | `shop` ("every piece", "old prices…"), `core` | goes |
| `f5-data` | The same rupee everywhere for many carts; slow script; offline; paying less than shown | `money` (60 random steps), `core`, `orders`, `pay` ("another payee…"). Rounding at 45% off: the unit tests of prices and `tests/gs/pricing` | goes |
| `f5-journey` | Both sides of the offer line, Back, reload, remove and add again; large amounts not cut; a price changed in the page | `bag`, `journey`, `shop` ("a very large amount"), `money` ("storage edited to nonsense"). The note "now costs … (it was …)" no longer applies: the new cart keeps no price | goes |
| `fix1-breaker` | "I've paid" for the wrong order, sold-out piece from another tab, broken storage, infinite quantity, order of ₹0, formulas as text, nothing private kept | `pay-tabs`, `journey` ("changed without this page knowing"), `bag` ("rubbish"), `shop` ("somebody edited", "sign for sign"), `privacy`. A piece above 25 gets a quote, so the limit of 1000 cannot be ordered | goes |
| `fix1-breaker-wild` | Marathi name and address, Marathi digits, "I've paid" while the order is on its way, a returning customer | `owner`, `shop` ("sign for sign"), `wild`. The order is saved before the pay screen shows, so the third case cannot happen | goes |
| `fix1-checkout` | Marathi name, whole quantities, old prices, pasted phones, first wrong field, large text, the name of the cart link | `shop`, `bag`, `look`; pasted phones also in the unit test `form-checks` | goes |
| `fix1-data` | Sums, exact text in sheet and email, phones, 25 lines, same piece twice, no pincode service, dark and slow, 1000 pieces, one order | `core`, `shop` ("every piece" puts them all in one cart), `bag` ("the pincode"), `wild`, `orders` | goes |
| `fix1-device` | Other tab, large text, phones, keyboard, reload after "I've paid", slow script, slow pincode service, first tap after a correction; home, product and cart page at 200% text | `shop`, `look`, `bag`, `pay`, `orders`, `journey` ("B2"), `hostile`. The three pages at 200% stay. DEV-9 only printed sizes and never failed: out | stays |
| `fix1-journey` | 24 cases of a phone customer: Back, reload, two tabs, old cart, unpaid order, WhatsApp text, names, notes, double tap | `shop` (product page, "an order that is not paid can be found"), `tabs`, `pay`, `pay-tabs`, `orders`, `owner`. The four that were marked as open faults are right now: unpaid order, reason after a reload, name with a comma, quote mark in a note | goes |
| `fix1-look` | Names and errors not cut, contrast, 44 px | `look`, `shop` (contrast) | goes |
| `l1-2-product` | "Add to cart" puts the right line in the cart | Same test, with what the new cart keeps: piece and quantity | stays |
| `r1-pages-device` | Badge, quantities and total from home to sheet (R1D-MONEY) | `core`; the other tests stay | stays |
| `r1-parity` | PAR-5: nothing floats over the form; PAR-1 also measured the breadcrumb of the cart | `shop` ("a very large amount…"). The cart has no breadcrumb now: `pay-look` N9 measures its header | stays |
| `r1-verfix-ui` | VFB-7: "customisation" in the hint of the note | No longer applies: the new note has no such hint | stays |
| `r2-harden` | "I've paid" and at once another page: the claim arrives | `pay` ("the page is closed before the message is out") | goes |
| `sd1-breaker` | No pay screen for an order that was not saved (marked as open fault); old cart checked again | `journey` ("no answer"), `shop` ("the server never answers", "old prices…") | goes |
| `sd1-data-order` | Every typed field in its column; no pay screen without a saved order (open fault) | `shop` ("sign for sign", "the server never answers") | goes |
| `sd1-device` | Offline, clear and type 3, Remove at 150%, error in view, reload after "I've paid", phones, "added" is read out | `shop`, `look`, `bag`, `pay` | goes |
| `sd1-journey` | The cart stays when the order is not saved, sold-out piece, amount shown = amount charged, 1 replaced by 3 | `shop`, `journey`, `core` | goes |
| `ver1-breaker` | Order from two products, poisoned cart numbers, odd quantities, changed prices, nothing private, last order with markup, long text | `core`, `shop`, `money`, `privacy`, `pay` ("a record with a…"), `hostile`. The hostile shop addresses stay. A note above 500 signs is stopped in the form now | stays |
| `ver1-breaker-csp` | Every page, the filters and the cart run under the policy of the shop | Same tests; the last one looks at the new cart | stays |
| `ver1-breaker-wild` | What the form accepts, the script accepts; offline after the press; long address on a computer | Unit tests `contracts` and `form-checks`; `orders`, `owner` | goes |
| `ver1-data` | Eight places with one amount, odd stored numbers, price list = page = button = cart for every piece, two orders on one phone, a price of ₹1 in storage | `core`, `pay`, `shop` ("every piece", "somebody edited"), `orders` ("a second order"), `money`. The new cart keeps no price | goes |
| `ver1-journey-core`, `-qty`, `-wild1`, `-wild2` | Two products by hand, seven typed quantities, every field once, old cart with a slow script | `core`, `bag` ("quantity"), `money`, `shop`, `orders` | goes |

Opens the cart, but does not test the old one, and stays as it is: `f3-look`, `l8-1-pages`, `r1-pages-device` R1D-2, `r1-parity` PAR-10.
`00-slots` sends version 1 orders to the test sheet. Old open pages still send them, so it stays. Its look at the code of the cart page now follows the parts that load later.

Behaviours without a new test before part B, now in `l3-3-shop-journey` or `core-order`: the quantity box of the product page, the number in the header, one price in all places for every piece, a cart from before the switch, phones typed with +91, the first tap after a correction, text sign for sign in the sheet, contrast in light and dark, Tab order and rings, large amounts, an unpaid order found from the cart.
