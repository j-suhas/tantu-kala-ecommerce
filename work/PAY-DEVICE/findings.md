# PAY-DEVICE: what the fresh check found

31 Dec 2026, on the built site at 82982f1 (slot 21), with Playwright's Chromium and WebKit. The order script is played by the
test (sample answers), so nothing here says how the real script answers. Scripts: `work/PAY-DEVICE/explore/` (`a` shapes,
`b` and `c` what happens, `d` payment link and order status with both pages opened for the test).
Places are pixels from the top of the page.

## Known faults, seen again

| # | Level | Steps | Seen | Expected |
| --- | --- | --- | --- | --- |
| 1 | Blocker | Pay screen, touch device whose browser says "Macintosh" or "Linux x86_64" (820x1180, 1180x820, 980x1743) | QR 433, "I've paid" 1023, app button folded at 1178. Same on `/pay/`: app fold at 1177, under WhatsApp | App button first; both ways above "I've paid" |
| 1b | Major | Desktop 1366x768 and 1920x1080 | "I've paid" 772, the other way to pay at 926 | Both ways above "I've paid" |
| 2 | Not seen for "I've paid"; Minor on order status | Press "I've paid", answer after 6 s; also with 2 s delay, 5 KB/s and a 6 times slower processor | The page says "We are saving that you have paid" after 23 to 29 ms, on the slow phone after 206 ms, and has the focus | `LATER.md` line 19 names the wrong page. Its source, L5-1 N2, is the **order status** page: "Check status" is off without a word until the script is there |
| 3a | Major | Total changes, a finger goes down on "Place order" at once and stays; any key is pressed; the finger goes up | 1 order sent | None: the press began too early |
| 3b | Major | Pay screen opens, a finger goes down on "I've paid" at once and stays; a second finger touches the page 0.9 s later; the first goes up | 1 claim sent | None |
| 4 | Major | Unpaid order, piece in the cart, "Back to your cart", reload twice | "Your last order" both times | The cart |
| 5 | Minor | Pay screen on a phone, QR code not opened | `browser.*.js` (9.5 KB gzip) is loaded | Not before it is asked for |
| 6a | Major | `/pay/` with a link, first script lost or never answering | After 12 s still "Loading", and the key is still in the address | Clean address, a next step |
| 6b | Major | `/order-status/`, first or second script lost or never answering | After 12 s the same form with a dead button, no word | A next step |
| 7 | Minor | iPad and computer | "Tap I've paid", "Tap this after you have paid", "Tap Apply", "this phone" | Words that fit every device |
| 8 | Minor | Cart at 820x1180 and 980x1743 | Total at 1863, "Place order" at 2059, under the whole form | In sight beside the form |

## New

| # | Level | Steps | Seen | Expected |
| --- | --- | --- | --- | --- |
| N1 | Major | `/cart/`, any script of the page lost (`mount`, `preact` or the first one) | After 12 s still "Getting your cart ready. This takes a moment." | Says that it did not load, with a next step. Same cause as 6 |
| N2 | Minor | Browser that refuses all storage, open `/cart/` | "Your cart is empty", though the shop said "added to cart" | Says that this browser keeps no cart, and WhatsApp |
| N3 | Blocker | iPhone (WebKit), long cart, "Place order" from the end of the page | The pay screen stands at its end: heading 745 px above the screen, number, amount and pay button out of sight, for good. iPad: the same when the answer takes 1.5 s (133 px upright, 502 px on its side). Android and Chrome: right | The new screen from its top |
| N4 | none | A piece with stock 3, 5 of it in the cart (question of the shop side) | Right already: "We have only 3 of this piece. Lower the quantity to order." beside the piece, "Place order" off, "Fix the marked pieces" under it. Also for 2 and 2 with other choices. Now held by tests | |
| C1 | Major here (tester: Minor) | From the deep test: publish while the cart is open, then "Place order" | The order was saved, then the file of the pay screen was gone: "Your order is saved. This page did not load completely", and after a load "We can't tell from this page if you have paid". The QR maker of a computer had the same fault | Everything to pay with is here before anything is sent. If not, she hears it first |
| C2 | Minor | From the deep test: the wrap fee goes from 30 to 45 by a publish | Tick box ₹30, sum ₹45 | One source |

## Tried and found right

- Empty form: "Check 4 details" with a link to each field. The focus goes to the field.
- Lost order: "Your order is not confirmed" after 2.1 s, no way to pay, the details stay, also after a reload.
- Double click on "Place order" and on "I've paid": one message each. Two tabs: the second one names the order of the first and orders nothing.
- Back and Forward on Android and iPhone, and coming back after 26 hours: the order with "We can't tell from this page if you have paid".
- iPhone turned to 844x390 with the QR code open: it stays open, in order. Zoom of 200% on a laptop and text of 200% on a phone: no sideways scrolling.
- Slow QR code: "Making the QR code". No UPI app on a laptop: "Did no UPI app open?" gets the focus.
