# Design gates: L3-3 part A, order placed and UPI payment

Looked at: `/cart/` with the switch on `'site'`, 23 states, pictures in `work/L3-3/screens/` (360 px, 1280 px, and 320 px
with text at 200%).

## Floor

| # | Gate | Result |
| --- | --- | --- |
| 1 | Contrast, focus | Only colour pairs that L3-1 computed (lowest 4.68). QR code: charcoal on ivory. Focus uses the shop's tokens |
| 2 | Sideways scroll | None in 23 states at 320, 360, 412 and 1280 px, text at 100% and 200% (`l3-3-look.spec.mjs`) |
| 3 | Tap targets 44 px | Every button, link and field in those states, measured |
| 4 | Reduced motion | Nothing runs while "I've paid" is on its way (tested) |
| 5 | Invented facts | None. The payee comes from the config and has an `[OWNER: …]` marker. No number of days. Speed Post is D-12 |
| 6 | Photos | None on these screens |
| 7, 12 | Cards in cards, sticky bars | None |
| 8 | Tokens | No new colour or font |
| 9, 10 | Filler text, struck prices | None |
| 11 | Same as the mockup | Table below |

`Waive: broken words — 320 px with text at 200% only — the UPI ID and an order number inside a sentence need two lines there.`

## Same as the mockup (`order-placed.html`, all nine states)

| State | Built | Picture | Difference, and why |
| --- | --- | --- | --- |
| 1 Placed, phone | The same content and main button | 01, 02 | The way to pay stands above the pieces and sums (30), with "Already paid?" (28). Ruling 5 (payee sentence), 11 (words), 12 (no engraving, no price per piece, offer without its name). "App did not open?" shows after the tap (16). "Start a new order" added |
| 2 Placing the order | Built by L3-1: the bag stays, the button says "Placing your order" | 20 | "Up to half a minute", because a try and its repeat can take that long |
| 3 Desktop | QR first, rows beside it | 01 at 1280 | "Pay on this device with a UPI app" added (15) |
| 4 Copied, copy blocked | "✓ Copied" on the button; blocked: the text is marked and a line says so | 04, 05 | No second "UPI ID copied" line on the screen; screen readers hear "UPI ID copied" |
| 5 After "I've paid" | Thank you, three steps, WhatsApp | 10 | No status link and no sharing (19) |
| 6 Could not reach us | "Your order is not confirmed" | 21 | Text of LLD §4a. Built by L3-1 |
| 7 Something went wrong | The same | 22 | "Try again" only if the script says that it can help |
| 8 Too many orders | WhatsApp first, then "Try again" | 23 | Mockup has "Try again" first; M2 of the design check changes it |
| 9 Opened again later | "Your last order", number, amount, pay button on the first screen at 360 x 640, all ways to pay | 03 | "This page does not know if you have paid": it never asks the server. Copy rows too, for browsers without a UPI app |
| – | Not in the mockup: telling us, not saved, refused, further on, expired, cancelled, too old, clock set back, unreadable, did not load, another order, no UPI ID | 07–09, 11–19 | LLD §4a and the reviews ask for them |

## Critique (1 to 5)

Purpose 5, hierarchy 4, specificity 3, restraint 5, mobile 4, truth 5. Weakest: specificity, as in L3-1.

QR code: stays dark on light when Chrome darkens the site (tested with its own switch, not on a real phone).

## Part B: what changed on the screen

Pages: `/cart/` with an order from the old cart (360, 1280, 320 at 200% text), `/cart/` with the switch at `'whatsapp'`, `/privacy/`, `/contact/`. Pictures: `screens/b-*.jpg`.

| Gate | Result |
| --- | --- |
| Sideways scroll | 0 px on all six pictures |
| Look | Same box, link and button classes as part A; no new colour, font or size |
| Found and fixed | The box for the old order touched the header |
| Words | "cart" everywhere; the offer bar shows the label from the settings |
| Mockup | There is none for the box of the old order. It uses the notice box of `order-placed.html` (ruling 42) |

`Waive: broken words — 320 px with text at 200% only — the old order number needs two lines, as in part A.`
