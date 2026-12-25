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
