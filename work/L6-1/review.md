# L6-1 part A: review

**tk-security (Opus), 25 Dec, safety and code in one, by reading only:** 1 Major, 2 Minor, 3 Nit. The Major: for a closed order the window told the owner to open it again, without first looking for the money, so a customer could be asked twice (R-09). All repaired by the lead in e31dc77, except one Nit without harm (`savedWords_` gives a link without `payState_`; `order.payInfo` checks again). The lead's repairs had no second review.

Rulings 1 to 13 confirmed. R-05, R-08, R-09, R-23, R-24, R-32 and R-33 closed for this half.

**For part B:** "Paid already? Do not pay again, message us" on the page, because the link shows the amount until Mark paid. `/pay/?ref=` in `src/lib/urls.ts` has to go.

**Later**
- Two windows pressed in the same seconds can give two orders: the look for a twin is outside the lock. Another total is not named.
- The refusal of an example secret could move into `tokenSecret_`, for claim and upload tokens too.
- SECURITY.md at SEC-REL. T4: "A payment link holds a 128-bit HMAC for one order and one purpose, behind the #; the reply is the amount only, and only for an unpaid, open order whose amounts add up." T1: "Before a closed order is opened again, the owner looks in her UPI app; a payment link has no 'I've paid'." T2: "Off-site orders use the price list of the site; another price needs a reason and has a last day."

## Part B, the page

**tk-security (Opus), safety and code in one, on c96d87c:** approve while closed. 1 Major (after paying, the page said "You can pay now"), 4 Minor, 2 Nit: all repaired in round 1.
**Device test:** 1 Major (no warning after copying the UPI ID or saving the QR code), repaired in round 2: the warning now shows after every return to the page, whatever was tapped.

Rulings B1 to B20 confirmed. Accepted: the checkout's script grew by 14 bytes; when the very first script file is lost, "Loading" stays and the key stays in the address (LATER.md).

**Before `PAYLINK_OPEN` is set to true:** the script with `order.payInfo` is live, with `SITE_URL` and `PAY_TOKEN_SECRET`; the owner has confirmed payee and UPI ID and paid ₹1 through a link; on a preview `/pay/` sends one referrer policy and loads no analytics; real phones, also from inside WhatsApp; the browser tests run in CI.

**SECURITY.md at SEC-REL.** T3 and T4: "`/pay/` takes only reference and token from the part after `#`, keeps them in memory and forgets them when the page is left; the amount comes only from `order.payInfo`, payee and UPI ID only from `SITE.upi`. Buttons that pay or copy need an answer under a minute old; amount and QR code go after ten minutes. Until the owner marks an order paid the page still shows the amount: accepted, with a warning."

Verdict: approve
