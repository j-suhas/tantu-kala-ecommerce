# Design gates: L6-1 part B, the payment link page

Looked at: `/pay/` with the switch open, 17 screens, in `work/L6-1/screens/` (360 and 1280 px, and 320 px with text at 200%; the pay screen also at 320 px with normal text).

## Floor

| # | Gate | Result |
| --- | --- | --- |
| 1 | Contrast, focus | All text of the 16 screens measured: 4.5:1 or more. Links and buttons have the shop's ring |
| 2 | Sideways scroll | None at 320, 360, 412, 768 and 1280 px, text at 100% and 200%. No word is cut in two but the UPI ID |
| 3 | Tap targets 44 px | Every button and link in those screens, measured |
| 4 | Reduced motion | Nothing runs while the page waits |
| 5 | Invented facts | None. The payee comes from the settings, with its owner marker |
| 6 | Photos | None on the page |
| 7, 12 | Cards in cards, sticky bars | No bar. The line "Checking your order again" follows the scroll only while the way to pay is out of sight |
| 8 | Tokens | No new colour or font. Buttons, rows and notices come from `checkout.css` |
| 9, 10 | Filler text, struck prices | None |
| 11 | Same as the mockup | Below |

## Same as the mockup (`pay-link.html`)

| State | Built | Difference, and why |
| --- | --- | --- |
| 1 Amount and pay, phone | 01, 02 | The amount stands beside "Pay by UPI", as in the checkout. "Paid already? Do not pay again" is new (brief, 4). "App did not open?" comes after the tap, as in the checkout |
| 2 Desktop | 01 at 1280 | "Pay on this device with a UPI app" added, as in the checkout |
| 3 Opening | 07 | "Up to half a minute", because a try and its repeat can take 21 seconds. A way to WhatsApp if nothing loads |
| 4 Already paid | 10 | Ruling B5, and B12 for the missing link |
| 5 Closed | 11 | Ruling B6 |
| 6 Not valid | 12 | The same |
| 7 Could not reach us | 16 | "Try again", the word of the checkout. "If you have already paid, do not pay again" added |
| 8 Script off | tested, no picture | The same |
| – | 04, 04b, 05, 06, 08, 09, 13 to 15 | Checked again, another amount, copying refused, open for a while, no link, too many tries, a fault on our side, a fault that stays |

## Critique (1 to 5)

Purpose 5, hierarchy 4, specificity 3, restraint 5, mobile 5, truth 5. Weakest: specificity. The answer holds the amount only, so the page cannot name the pieces.
