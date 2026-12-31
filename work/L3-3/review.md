# L3-3 part A: review

**Round 1 (safety, code, attack test, device and look test), 25 Dec:** all findings repaired in fix round 1. The device test found two Majors, both repaired: a button that moved under the finger after "Copy UPI ID", and a QR code that could not be read on a page the browser darkens.

**Recheck of round 1:** 2 Major, 6 smaller. The Majors: a tab behind another one missed the news that the order was paid, and could show the pay button again; "no payment noted" could be untrue. All eight points were repaired in fix round 2, with browser or unit tests that failed on the old code first.

**Second look at round 2:** the lead read the whole change in `src/` since 35625e5. No reviewer looked at it again; the final review of the release covers these files.

Rulings 24 to 39 confirmed. 35: after a fault in the script the page says "We don't know yet", because the fault can come after the saving. 36: an answer other than `Placed` wins over the status on the phone.

**Threats:** the pay screen takes payee and UPI ID only from `SITE.upi`; "I've paid" needs the order's token and only ever sets `Payment claimed`.

**Known and accepted**
- A tab that the browser froze gets no news. If its order was claimed elsewhere, it can still show the way to pay, with "If you have already paid, please don't pay again".
- "I've paid" by mistake can only be taken back through WhatsApp.
- The checkout's own script is about 18 KB, over the 15 KB target.

**For part B:** the list in `handoff-a.md`. The switch stays on 'old' until then.

**SECURITY.md at SEC-REL.** T3: "The pay screen takes payee and UPI ID only from `SITE.upi`; a test pins a hash of the UPI ID. No reply, stored value or page address can change them." T1: "'I've paid' needs the order's claim token and only ever sets `Payment claimed`." T4: "After an order the phone keeps number, total, status, times and claim token. No contact details."

Verdict: approve

# L3-3 part B: review

**Round 1 (tk-security, Opus, 780f0b6):** approve, no High. 11 points in the change and in area 2 of the final review. Repaired: shape of the live addresses, the preview words always set, the old cart in a full storage, two tests that only logged, the box about the old order, a line on every preview that it is a test shop, `newReview` and `saveStatus` gone. Accepted: a page of the old shop left open in another tab does nothing until it is loaded again; rules written twice (LATER).

**Round 2 (tk-security, Opus, the repairs up to 99ea5ac):** approve, no High. Repaired by the lead: the old cart comes back when the new one does not fit; ordered pieces do not come back when storage takes nothing; a piece that needs a quote does not count as full price for the free-delivery sentence. Nobody else has looked at these last three; each has a test. Accepted: with some pieces on sale and some not, the sentence can ask for more than is needed, never for less; when the main script file does not load, "Add to cart" stays off (`<noscript>` helps only without JavaScript).

Rulings 40 to 63 confirmed.

**Threats:** R-05, R-06, R-12, R-15, R-16, R-24, R-25, R-26, R-27, R-28, R-31, R-34, R-43 and R-53 are closed in code for the cart and the pay screen. R-43 still needs one look at a real Cloudflare preview. R-01 and R-59 close with `task/FIX-old-order-path`.

**For SECURITY.md:** "A live build stops without both committed order addresses, or when one is not a web app address of Google. Only a preview without its own test script is built with the WhatsApp cart, and only the build script sets that word. A cart of version 1 joins the new one once; an order of version 1 shows number and amount for 3 days, never a way to pay."

Verdict: approve
