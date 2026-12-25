# journey: L3-3 part B, the switch (26 Dec) · model Sonnet 5.6 · seed L3-3

Commit 780f0b6, with `scripts/uat/fake-apps-script.mjs` borrowed from 934f262 for every order journey (not committed here).
Rounds: core, flows, explorer, wildcard a11y (returning customer, iPhone WebKit 390x844, slow network imitated by
1.5 s per request), wildcard attack (careful buyer, desktop 1366x768, fake delayed 5 s).

**Verdict: no Blocker, 1 Major.** Orders, totals and the pay screen held on every path tried.

## Paths walked

Instagram link (UTM) → home → product → add → shop → second product → back → cart → reload → place → pay → "I've paid"
→ browser closed → same day and next day (360x740; main path also at 1280x800). Gift from abroad to Pune. Old v1 cart
and old v1 unpaid order. New unpaid order next day and 4 days later. Wrong input once each. 40 pieces; custom colour.
Menu, every footer page, 404, sold-out piece, empty occasion pages. The same shop with `ordering: 'whatsapp'`.

## Findings

| # | Sev | Finding and steps | Expected (source) | Actual | Smallest repair | Proof / test |
| --- | --- | --- | --- | --- | --- | --- |
| J1 | Major | `/cart/`. Add one piece under about ₹250. Read the free delivery line. | Product pages: "free when your pieces come to ₹599 or more after any offer" | ₹90 piece: "Add ₹636 more" (₹509 is enough; six more ₹90 pieces, ₹540, give free delivery). Of 13 prices tried alone, 2 are right, 6 name too much and 5 show no line at all (₹153, 162, 171, 180, 225). Cause: `addForFreeDelivery` tries an extra *full-price* piece, so the 20% offer applies to it; no piece on sale is full price. | `addForFreeDelivery`: when no available piece is full price, answer 599 less the pieces. Sentence: "Add ₹509 more for free delivery". | `screens-journey-b/J1-free-delivery.jpg`; `journey-b.spec.mjs` (2 tests, both fail) |
| J2 | Minor | Product page on a slow phone: tap "Add to cart" as soon as it shows. Also with scripts off. | A tap adds, or the button says it cannot yet | Button looks ready. Nothing is added, no message, and still nothing 8 s later. Scripts off: same, with no `noscript` line. | Render the button disabled and let the script enable it; `noscript`: "Adding to the cart needs JavaScript. Message us on WhatsApp to order." | WebKit, 1.5 s per request: tap at 3.6 s, `tk_cart_v2` still empty at 11.9 s |
| J3 | Minor | Place an order, press Back, then Forward (or reload, or come back later). | Nobody is told about an order she did not try | "Your last order. This page does not know if you have paid. If you just tried to place another order, that one is not confirmed." The list of pieces is gone too. The wording is from `brief.md`, so this asks for a new ruling. | "We can't tell from this page if you have paid. If you have, don't pay again: tap I've paid." Keep the "another order" sentence for a failed second send only. | `screens-journey-b/J3-last-order.jpg` |
| J4 | Minor | Have an unpaid order from the old cart (under 3 days). Order something new. | The old notice does not sit on the new pay screen | "If you have paid, please don't pay again" about the old order stands directly above "Your order is placed" and its pay button. | Hide `#old-order` while an order screen shows, or move it below. | `screens-journey-b/J4-old-box-over-new-pay.jpg` |
| J5 | Minor | Product page → "Write it in the order note at checkout": with an empty cart; on the sold-out piece; with `ordering: 'whatsapp'`; with 40 pieces. | The link leads to an order note | Empty cart: "Your cart is empty". Sold out: offered for a piece that cannot be ordered. WhatsApp mode and quote screen: there is no order note field. | `TweakOrCustom.astro`: "Want a small change? Tell us on WhatsApp before you order." Or show the line only for an available piece in site mode, as plain text: "Write it in the order note when you check out." | Walked all four |
| J6 | Minor | Pincode 411038 (fills), change to 411039 (not found), back to 411038. | City and state fill again; hint returns | Both stay empty and the hint still says "We couldn't look this up." No second lookup is sent. `usePlace` keeps `done` = the last good pincode. | In `Details.tsx`, clear `done.current` whenever the pincode differs from it. | `screens-journey-b/J6-pincode.jpg` (India Post answer mocked) |
| J7 | Minor | Any product page, "Want something made new?" → "Start a custom order". | The text says what the button does (the form is closed) | "This sends a request, not an order" but the button only opens `/contact/#custom`; nothing is sent. | "Tell us your idea on WhatsApp. It is a conversation, not an order, and there is no price until we have talked it through." (as on Contact) | Followed the link |
| J8 | Minor | Gift sender abroad: `/cart/`, her own +1 number, brother's address. | She knows whose name and number to give (CHK-6 keeps the Indian mobile) | "Delivery details" does not say whose. Her number is refused, and the form offers no other way. | Under "Delivery details": "Sending a gift? Give the name and address of the person who gets it, and a mobile number in India." Under the phone error: "No Indian number? Message us on WhatsApp." with the link. | Walked |
| J9 | Minor | Order, do not pay, close; next day open the home page. | She can find her way back to paying | No number on the cart icon, no line anywhere. The pay screen is only behind an icon that looks empty. | A dot on the cart icon while an unpaid order is kept. | Walked; badge label "Cart" |
| N1 | Nit | Pay screen, before paying: "Confirm my payment on WhatsApp". | A message that fits | "Hello, I have a question about order TK-…. I paid ₹332." | "Hello, I have paid ₹332 for order TK-…." | Read the link |
| N2 | Nit | After "I've paid". | Same as Shipping and returns | "We send them by Speed Post and share the tracking number." Shipping says another courier may be used and that "we tell you on WhatsApp". | "We send them by Speed Post, or another courier if it cannot reach you, and tell you on WhatsApp." | Read both |

## Sentences that are not true, or disagree with another page

1. Cart: "Add ₹636 more for free delivery" (J1).
2. Cart after Back, reload or return: "If you just tried to place another order, that one is not confirmed." (J3).
3. Product pages: "Write it in the order note at checkout" (J5).
4. Product pages: "This sends a request, not an order" (J7).
5. Claimed screen: "We send them by Speed Post and share the tracking number." (N2).

Delivery charge (₹89, free from ₹599), gift wrap ₹30, refunds, 48 hours, quote 10 days, payment in advance and
"cart" (never "bag") agree on every page read. In WhatsApp mode no other false sentence was found.

## What held

Total on cart = pay button = UPI link = sheet row = owner email. "I've paid" → `Payment claimed`. Double click, two
tabs: one order, the other tab says so. Reload mid-send: "Your order is not confirmed", one row in the sheet. Tab closed
mid-send, address retyped differently: "We may already have this order", still one row. Reload while claiming: honest
"We don't know yet". Back and forward keep a half-filled form. Old cart joins the new one; a piece that is gone is
named and blocks the order. Marathi name and address; a phone with +91 and spaces; Marathi digits in the pincode are refused with a
clear message. Formula and HTML in address and gift message stayed text. 200% text on cart and pay: no sideways scroll.
Focus goes to the error summary and to the pay heading. Fields and buttons have names; the QR has one.

## Not covered

A real phone, a real UPI app, in-app browsers, a real screen reader, axe (not installed), Firefox, the live India Post
lookup (mocked from journey 4 on), the test Google Sheet, a Cloudflare build, offer codes (none set), sold-out-in-cart,
and the forms, status page and pay links (closed in this build). Sums and hard cases already in `e2e/` were not repeated.

## Later (not this task)

- The payee name and UPI ID in `src/config/site.mjs` are a person's, while D-46 says customers see embox as payee. The
  owner marker covers it on the page; please put it on the owner's list.
- Keyboard and tap-size checks belong to the device tester; not repeated here.

Result: 0 Blocker, 1 Major, 8 Minor, 2 Nit

Run the Major's test: `TK_UAT_SLOT=18 npx playwright test -c work/L3-3/tests/journey-b.config.mjs --project=android-small`
