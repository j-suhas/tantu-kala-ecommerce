# Rulings: L3-3, part A

**C** = the lead should confirm it. LLD = LLD-04.

| # | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- |
| 1 C | A failed "I've paid" never brings the pay buttons back by itself. She sees "We could not save this just now", and the link "I have not paid yet. Show me how to pay" | She may have paid. Paying twice is the worst case | One condition in `pay.ts` |
| 2 C | New mark `tk_claim_v2` = `{ref}` in localStorage from the tap until the answer | Without it a load during the claim shows the pay button again. It holds only the order number. LLD §6 and the privacy page need a row (part B) | One key |
| 3 C | A second copy of the claim goes with `navigator.sendBeacon` when the page is hidden or closed before the answer | `keepalive` would need a change in `src/lib`. The script takes a repeat | Swap for `keepalive` in `api-send.ts` |
| 4 C | A repeat of "Place order" that comes back as `Paid`, `In making`, `Shipped` or `Delivered`, or a claim with that answer: "Thank you. Your order is with us", nothing to pay, without the three steps | The steps "we match your payment" would no longer be true | Text |
| 5 C | The payee sentence is "Your UPI app shows the name {`SITE.upi.payeeName`}, not Tantu Kala", with the owner marker next to it until `LEGAL.confirmPayee` is true. The embox sentence of the mockup is not shown | Point 4: one place for the name. The mockup shows embox only once it is confirmed | Text |
| 6 C | Once the switch is `'site'`, a production build without `PUBLIC_API_URL` stops. That includes a preview build without its address | Point d. A shop that cannot take orders must not go online | One condition in `CheckoutPage.astro` |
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
