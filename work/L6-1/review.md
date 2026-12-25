# L6-1 part A: review

**tk-security (Opus), 25 Dec, safety and code in one, by reading only:** 1 Major, 2 Minor, 3 Nit. The Major: for a closed order the window told the owner to open it again, without first looking for the money, so a customer could be asked twice (R-09). All repaired by the lead in e31dc77, except one Nit without harm (`savedWords_` gives a link without `payState_`; `order.payInfo` checks again). The lead's repairs had no second review.

Rulings 1 to 13 confirmed. R-05, R-08, R-09, R-23, R-24, R-32 and R-33 closed for this half.

**For part B:** "Paid already? Do not pay again, message us" on the page, because the link shows the amount until Mark paid. `/pay/?ref=` in `src/lib/urls.ts` has to go.

**Later**
- Two windows pressed in the same seconds can give two orders: the look for a twin is outside the lock. Another total is not named.
- The refusal of an example secret could move into `tokenSecret_`, for claim and upload tokens too.
- SECURITY.md at SEC-REL. T4: "A payment link holds a 128-bit HMAC for one order and one purpose, behind the #; the reply is the amount only, and only for an unpaid, open order whose amounts add up." T1: "Before a closed order is opened again, the owner looks in her UPI app; a payment link has no 'I've paid'." T2: "Off-site orders use the price list of the site; another price needs a reason and has a last day."

Verdict: approve
