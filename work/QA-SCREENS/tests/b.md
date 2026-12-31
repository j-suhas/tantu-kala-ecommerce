# QA-SCREENS part B, buying

Tester: tk-test-breaker, 31 Dec 2026. Commit 669e118, slot 28, built site, local fake of the order script (the real `.gs` files). No Google Sheet, no payment.
Scripts: `work/QA-SCREENS/tests/b-explore/`. Lasting tests: `e2e/qa-buy-device.spec.mjs`. Pictures: `b-shots/`.

## Findings

### F1. Blocker by the rule "shown total = recorded total": on a translated page the amounts of the cart stand still
- Steps: cart with one piece of ₹500, the browser translates the page, press +, tick "Gift wrap", "Place order".
- Seen: the button still says "Place order for ₹489" and the sum ₹489. The order goes out with ₹830, and the pay screen asks for ₹830.
  With a real piece: quantity 3 shows ₹324 (true: ₹486), button ₹413 (true: ₹575). "Copied", "Your total is now" and the free delivery line stand still too.
- Expected: hard rule 5 (final total shown, then order recorded); `CheckoutApp.order()`: "Only the total that stood on the button when the press began may be ordered".
  The guard compares with what the page drew, not with what she sees.
- Why: the translation takes out the text nodes that Preact updates. Texts that are drawn as new elements (another screen, a new notice) are right.
- Proof: `qa-buy-device` "F1", two tests, fail on android-small, iphone and desktop. One leaves pure amounts alone, as a translator may: the button is still wrong.
- Limit of the proof: the translation is played by the test in the way Chrome's is known to work (each text into `<font>` elements). Not tried with the real one, it needs Google.
- Older than PAY-DEVICE. Touches the cart; pay screen, payment link and order status start each screen anew and were right.

### F3. Major, new with C1 (ruling 13): "Your order is placed" for a cart that is not ordered
- Steps: place an order, go to the shop in the same tab, add one more piece within 30 minutes, press the cart icon ("Cart, 1 item, one order to finish").
- Seen: "Your order is placed. Your order is saved." No piece is named. "Your cart still holds 1 piece. It is not part of this order." stands at 1272 px on 360x800,
  1190 px on iPhone (screen 664), 1095 px on 1366x768, under all ways to pay.
- Expected: release finding J-3 (`work/REL/tests/journey.md`), repaired before: the way to the cart stands above the order. The rule is `bagFirst = !own && …` in `Placed.tsx`,
  and since C1 `own` is also there after a load. She can believe that the new piece is ordered.
- Proof: `qa-buy-device` "F3", fails on all three projects; `b-shots/f3-second-piece.jpg`.

### F4. Minor, new with C1: she confirmed the payment on WhatsApp, and a load forgets the doubt
- Steps: order, pay with the code from another phone, "Confirm my payment on WhatsApp" (its text: "I have paid ₹489"), back, load the page.
- Seen: "Your order is placed. Your order is saved." and the ways to pay. Before C1: "We can't tell from this page if you have paid. If you have, don't pay again".
- Expected: ruling 13 itself: only "as long as she has not … used a way to pay". On a computer this press is the one trace a payment leaves.
- Softer: "Already paid? Don't pay again." stands there in both cases.

### F2. Minor: with wrong fields "Place order" is not in sight beside the form
- Steps: 1366x768, empty form, "Place order" ("Check 4 details"), scroll to the fields.
- Seen: the box beside the form is 927 px high, the button at 822 to 870 of 768. The same at 1366x641, 1280x600, 1180x820 and with zoom of 125 and 150%.
  At the end of the form it comes into sight. Without errors it is in sight at the same sizes (except at the very top of the page on screens lower than about 740).
- Expected: ruling 4, "stay in sight beside the form, on every screen with two columns". Proof: `b-shots/f2-errors-1366x641.jpg`.

### F5. Minor: 5000 pieces become 1000 without a word
- Type 5000 as quantity: the box says 1000 and the quote is for 1000. Nothing tells her. Expected: a line that says so, or the request with her number. Older.

### F6. Minor: "one order to finish", then "Your cart is empty"
- After "Start a new order" the choice lives as long as the tab, and a phone keeps tabs for days. 26 hours later in the same tab: the icon says "one order to finish",
  the press on it shows "Your cart is empty", and the order is the last link. In a new tab the order comes first. Follows from fault 4 of the brief, so the lead decides.

## The browser tests of the builder (82982f1..669e118; of `e2e/`, only `l3-*` are his, the rest came with `release/launch`)

- No rule taken out without need, no wait that hides a fault, the skips are per device and right. `"at"` out of the log check is narrow and right.
- `l3-3-pay` "pay screen does not load" and "arrives between" now start from an order that is there already: right since C1.
- Gaps: no test had a new piece in the cart after the order (F3) or a press on WhatsApp (F4); a lost file was always 404, never 200 with HTML (added).
- `rel-wild.spec.mjs` W1 (desktop, in the CI list) fails on this branch and the handoff does not say so. It asserted that a load brings the old order back, which
  fault 4 of the brief changes. Corrected: the cart stays, with the link to the order.
- `rob-1-network.spec.mjs:107`: I agree with C1. An order that she cannot pay for, with no number she can act on, is worse than one more press. The test now asserts: she sees that
  something happens, after 10 s "Nothing has been ordered yet" with a load and WhatsApp, no message and no row, then the file comes and the next press gives one row.

## Held

- Amounts: 8 carts (1 to 25 of a piece, 20 kinds, wrap): cart, button, four places of the pay screen, link, QR code and sheet equal to the rupee. 25 pieces order, 26, 200 and 1000 are a quote.
- Request changed: total, discount, delivery, wrap, half, negative and text quantities, two lines over the limit, unknown piece: refused, 0 rows. An unknown code and additional fields
  change nothing. Same key with another phone: refused. Claim without or with a wrong key, or for another number: refused; twice: once.
- `=`, `+`, `-`, `@`, tab, apostrophe, HTML in address, city, state, note and gift words: text in the sheet. Storage with nonsense, 5,000 lines, `__proto__`: the page stands.
- Publish (404, and 200 with HTML) before the page, after the first file, with the form open, at the press, at "I've paid", on the product page, with an unpaid order: always
  a next step, never an order without a way to pay.
- Waiting for the pay screen: cart emptied, 30 pieces, load, leaving and Back: nothing is ordered. Saved, answer lost, tab closed: the same details give the same order; another cart asks first.
- Asleep for 1 h, 24 h, 71 h (pay), 73 h (closed); a code that ends meanwhile; a clock 4 days wrong (does not ask to pay).
- Pincode: 12 kinds of wrong answers, none at all: she can always order. New prices twice in a row, then another quantity. 13 kinds of codes.
- 18 sizes from 280x653 to 2560x1440 with text at 100, 130 and 200%, cart, pay and lost claim: nothing sideways, nothing cut, every target 44 px. Forced colours, dark, JavaScript off, keyboard only, turning.
- App button first in Samsung Internet, Instagram, Facebook, WhatsApp and an Android tablet (by name of the browser).
- V1: cart with old price, a gone, a sold and a now personalised piece, old order; all 26 product addresses. Price from the shop, never from storage.
- Payment link and order status in a throwaway build against the script: amount in the address ignored, wrong key, HTML, two numbers, old form, load, Back, after a claim; phone never kept; the sixth try waits.
- After an order nothing of name, phone, address, note in storage, address, history, cookies.

- The tester was cut off by the internet before it wrote its counts. The counts of the final code are in `work/PAY-DEVICE/handoff.md` (written by the lead).

## Not covered

- Real devices, real Safari, real UPI apps, real Google translation, Firefox (not installed), a real publish on Cloudflare, the real order script.
- Samsung Internet in "desktop site" mode: such phones may say that they can hover; then the code comes first. Only a real phone can tell.
- Text of a translated page in Devanagari and 40% longer was not measured. Festival warning and combos in the cart only by the older tests.

## Noted

- A hook refused a read-only `git log --no-merges … --merges` because of the word. I left it.
