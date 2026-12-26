# Rulings: L3-3, part A

LLD = LLD-04. The lead confirmed 1, 3 to 23 on 25 Dec; 24 to 34 are from fix round 1 (24, 25, 29, 30 and 32 confirmed), 35 to 39 from round 2. **C** = please confirm.

| # | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- |
| 1 | A failed "I've paid" never brings the pay buttons back by itself. She sees "We could not save this just now", and the link "I have not paid yet. Show me how to pay" | She may have paid. Paying twice is the worst case | One condition in `pay.ts` |
| 2 | Replaced by 24. There is no `tk_claim_v2` any more | Fix round 1, point 1 | – |
| 3 | Confirmed, changed by 29: the second copy is a `fetch` with `keepalive`; `sendBeacon` only where the browser has none | Fix round 1, point 9 | – |
| 4 | A repeat of "Place order" that comes back as `Paid`, `In making`, `Shipped` or `Delivered`, or a claim with that answer: "Thank you. Your order is with us", nothing to pay, without the three steps | The steps "we match your payment" would no longer be true | Text |
| 5 | The payee sentence is "Your UPI app shows the name {`SITE.upi.payeeName`}, not Tantu Kala", with the owner marker next to it until `LEGAL.confirmPayee` is true. The embox sentence of the mockup is not shown | Point 4: one place for the name. The mockup shows embox only once it is confirmed | Text |
| 6 | Once the switch is `'site'`, a production build without `PUBLIC_API_URL` stops. That includes a preview build without its address | Point d. A shop that cannot take orders must not go online | One condition in `CheckoutPage.astro` |
| 7 | "Your order is placed" also shows in a tab whose own message was the one another tab got the answer for, then without the list of pieces | It is the same order, by its key. The list belongs to the other tab | One condition |
| 8 | When another tab saves a newer order, this page keeps its own and shows a notice with both numbers | Point b | One notice |
| 9 | Clock set back: own heading "We can't tell how old this order is" | "More than 3 days old" would not be true | Text |
| 10 | Record that cannot be read: "We can't read your last order", WhatsApp, "Go to your bag". Leaving removes the record | Else the screen would come back at every load | One line |
| 11 | "Order number" in place of the mockup's "Order reference", "Try again" in place of "Retry" | The words the checkout and the LLD texts already use | Text |
| 12 | No engraved words, price of each piece or name of the offer on the placed screen | The words are personal and leave the page with the order (R-26). The confirmed order holds sums, not the offer's name | Pass the name along |
| 13 | "Try again" shows after every failed claim. It is the second button, WhatsApp first, when a retry is not likely to help (`NOT_FOUND`, for good) | Point 6 asks for both | One condition |
| 14 | After "too many orders" WhatsApp is the solid first button | Point h, M2 | – |
| 15 | On a desktop the app button sits behind "Pay on this device with a UPI app" | Point 2: both ways always reachable | – |
| 16 | "Did no UPI app open?" comes 1.5 seconds after the tap if the page is still in front. It opens the QR code and scrolls the rows into view | A web page cannot ask if an app exists. If the guess is wrong she only sees more help | A number |
| 17 | A tap that begins less than 0.7 seconds after the screen changed does nothing, on the whole page, header included | The second tap of a double tap otherwise lands on whatever moved under the finger | A number |
| 18 | Events: `client_error` with action `order.claimPaid` and the code of the answer, `CLOSED` for a closed screen; `SCRIPT` for a blocked copy | Fields the contract has. No number, amount or name | Codes |
| 19 | Left out: sharing the shop, link to the order status page | Point 8 | – |
| 20 | The words "Your order is saved" and the pieces are gone after a load; number, total and paying stay | Only these are kept on the phone (R-26) | – |
| 21 | Two older tests of L3-1 now expect notice titles without a full stop, and one no longer expects "no way to pay" after an order | Points h (N6) and 2. Listed in the handoff | – |
| 22 | On a screen lower than about 700 px the payment note stands just below the first view after "Did no UPI app open?"; QR code, UPI ID and amount are in view. The QR code gets smaller on short screens, never under 160 px | All of it does not fit there. The app link carries the note too | One size in the CSS |
| 23 | The test pins the UPI ID as the first 16 characters of its sha256 | `check:pii` refuses the whole one, as it looks like a token. The check keeps its own list in the same short form | – |
| 24 | `claimed` in `tk_last_order_v2`: the time of the tap while its message is on its way, 0 after that, absent if she never said it. `src/components/checkout/record.ts` reads and writes it, not `lastOrder` in `src/lib` | `src/lib` is not mine to change, and the checkout's script stays under its limit because only the order screens load that file. `saveStatus` keeps the field as it is; `firstStep` needs nothing, as the order screen decides | Move ten lines into `checkout-store.ts` |
| 25 | What she said comes before the age: after 3 days a failed claim still shows "About your payment". "I have not paid yet" then leads to the closed screen | The late screen would forget that she paid | One line in `pay.ts` |
| 26 | "I have not paid yet" is missing for up to 30 seconds while a message of another tab waits. A tab that closes says that nobody waits any more | An answer takes at most 22 seconds. Without a limit a crashed tab would block it for good | A number |
| 27 | An opened order is called "Your last order" (as in the mockup), and the link in the bag is "See your order {number}" | No sentence may say "not paid"; the short heading keeps the pay button on the first screen | Text |
| 28 | "Already paid? Don't pay again. Tap I've paid" jumps to the button and does not press it | A wrong claim cannot be taken back on the page | One function |
| 29 | A click without a known start of the press is stopped only in the 0.7 seconds after a change, and not for ever | The page listens from its first script on, so it does know the starts. Some screen readers send clicks without one: they must be able to pay | One line in `taps.ts` |
| 30 | On the pay screen the way to pay comes before the pieces and sums; the name of the payee stands under the button, on a computer under the copy rows. Differs from the mockup | Point 6: the pay button is on the first screen at 360 x 640. The checkout already names the payee before "Place order" | Order of blocks |
| 31 | The payee sentence is written once (`payeeText`), so the checkout form now names the payee too, with the owner marker | Point 13 | – |
| 32 | The UPI link of the old cart changes with `upi.ts` (`%20` instead of `+`), on purpose | Same function; both mean a space, and `%20` is right for every app | – |
| 33 | Size: the checkout's script may be up to 18,044 bytes, 333 more than at the end of L3-1. It holds the switch to the order screens, the rule for early taps and the payee sentence | Lead, fix round 1. The next cut would be to load the failure screens late | – |
| 34 | `UpiPay` takes the number as `orderRef`, not `ref` | Preact keeps `ref` for itself and does not pass it on | – |
| 35 C | "We don't know yet if this reached us" also after a fault in the script (`SERVER`, try again), not only without a readable answer. "We could not save this" stays for a refusal and for `RATE_LIMITED` | LLD-06: an unexpected exception gives that code, and it can come after the writing | One condition in `claimResult` |
| 36 C | In `lib.patch` an answer that is not `Placed` wins over the status on the phone; only `Placed` never does | The server knows the later status: `Paid` comes after `Payment claimed` | One condition |
| 37 | "I've paid" by another tab is taken from the storage event itself, for every order number, and not from the record | The record can be of the next order when the event is read | Ten lines in `record.ts` |
| 38 | `record.ts` writes claim and status in one go; the checkout does not use `saveStatus` of `src/lib` any more | One write cannot be cut in half, and the main script gets 38 bytes smaller | One import |
| 39 | The link in the bag names the last order of the phone as soon as another tab changes it | It named the old one until the next event came | One condition in `CheckoutApp.tsx` |

## Part B

| # | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- |
| 40 C | The checks at GitHub get an address on their own computer when they have none (`b-scripts.patch`). Everywhere else a build without an address stops | With `'site'` the build stops without `PUBLIC_API_URL`, so every pull request would turn red. `.github/` is not mine, and a build at GitHub never goes online | One line in `ci.yml` in place of three in `build-site.mjs` |
| 41 C | A cart of version 1 joins the new cart also when that one already exists, once. The unit test that said "is left alone" now says "joins" | A tab of the old shop that stays open writes to the old place. Before the switch nobody had both | `getBag` in `b-lib.patch` |
| 42 C | An order from the old cart (`tk_last_order_v1`) shows for 3 days above the cart: number, amount, a link to WhatsApp, and "If you have paid, please don't pay again". No way to pay | The old pay screen is gone, and somebody who ordered just before the switch would find nothing. Whether she paid is not known to the page | `old-order.ts` and one block in `CheckoutPage.astro`; both can go some days after the launch |
| 43 | The offer bar shows the label of the first automatic offer from the settings and "No code needed." | One text in one place; the summary shows the same label. "Extra 20% OFF" was typed in the page | One line in `promo.ts` |
| 44 | "Cart" on the whole site, also in messages to a screen reader. Names inside the code (`Bag.tsx`, `data-testid="bag-line"`) stay | VOICE.md and DESIGN.md say "cart"; renaming code changes nothing for a customer | – |
| 45 | The old order's number and amount in `/privacy/` stay described in both positions of the switch | A phone can hold an order from before the switch was turned to WhatsApp | One paragraph |
| 46 C | `mount` weighs more than 18,037 bytes, though nothing was added to the checkout: the price sums were in a part that it shared with the old cart, and now they are in `mount`. All script that `/cart/` loads went from 38,910 to 32,680 bytes | Splitting it again would only add a request | – |
| 47 | Browser tests always use the built site, also without `CI` | The new tests read the policy file and the script files, which the development server does not have; and what ships is tested | The run starts a little later |
| 48 | On the pages of the switch (`'whatsapp'`, and a word nobody knows) one build serves all workers | They send nothing to a sheet, so nothing can get mixed up. Four more builds would cost a minute | – |
| 49 | `price` is no longer written on the "Add to cart" button | Nothing reads it: the cart takes prices from the product data | – |
| 50 C | In CI, `l3-1-tabs` runs on android-small only. The other new files that iphone leaves out each have their reason in `NOT_ON_IPHONE` | Two pages at once in WebKit are the slowest tests; `l3-3-tabs` still has two tabs on iphone. `npm run test:e2e` without `CI` runs everything on every device | One word in `CI_SPECS` |

## Part B, fix round 1

51 to 59 are rulings of the lead of 26 Dec (after breaker-b and journey-b). 60 to 63 are mine.

| # | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- |
| 51 | The box about an order from the old cart shows only with the cart, never while an order is sent, on a failure or on an order. Changes 42 | F2, J4: it stood above the pay button of another order | One line in `CheckoutApp.tsx` |
| 52 | "Add to cart" is off in the page until its script runs. Without JavaScript a line leads to WhatsApp | J2: a tap did nothing and nobody said so | `[slug].astro` and `site.ts` |
| 53 | On a return to the last order: "We can't tell from this page if you have paid. If you have, don't pay again: tap I've paid." The sentence about another order only after a second order that was not saved. Replaces the wording of the brief | J3: everybody was told about an order that she never tried | `Placed.tsx` |
| 54 | "Want a small change? Tell us on WhatsApp before you order." On every product page, in both positions of the switch | J5: the order note is not always there | `TweakOrCustom.astro` |
| 55 | A pincode is looked up again after another one was typed | J6 | `Details.tsx` |
| 56 | "Want something made new?" has the words of `/contact/`, for the closed and for the open form | J7: nothing is sent while the form is closed | `TweakOrCustom.astro` |
| 57 | A line for gifts under "Delivery details", and WhatsApp under a phone error | J8: a sender abroad did not know whose number to give | `Details.tsx` |
| 58 | "Hello, I have paid ₹… for order …" from the pay screen. "Another courier if it cannot reach you" after "I've paid" | N1, N2 | Two texts |
| 59 | A preview says at the top of every page, and above the way to pay, that it is a test shop. The live site holds nothing of it | R-43: somebody could pay for an order on a preview | `TestShop.astro`, `UpiPay.tsx` |
| 60 C | Where the page cannot show a way to pay, the sentence of 53 ends with "message us" | There is no "I've paid" to tap on that screen | One word in `Placed.tsx` |
| 61 C | The sentence about another order also shows when a second order of another tab still has no answer | That one is not confirmed either, and she could pay the wrong order | `waits` in `tabs.ts` |
| 62 | If the part that adds a piece does not load, the button comes on all the same, and a tap says that it did not work | Else the button would stay off without a reason | One word in `site.ts` |
| 63 | The test build with an unknown word at the switch is also built as a preview | No further build is needed in CI | One word in `mode-server.mjs` |
