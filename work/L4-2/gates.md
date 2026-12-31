# Design gates: L4-2, bulk and corporate request

Page looked at: `/bulk-order/` with the switch open and the new bag on. Ten screens for the seven states, pictures in
`work/L4-2/screens/` (360 and 1280 px, and 320 px with text at 200%). The header across some long pictures is the sticky
header of the shop, a side effect of taking one long picture.

## Floor

| # | Gate | Result |
| --- | --- | --- |
| 1 | Contrast, focus | Same colour pairs and focus tokens as the custom form. Contrast was not measured again |
| 2 | Sideways scroll | None in ten screens at 320, 360, 412, 768 and 1280 px, text at 100% and 200%. The first run found the quantity row 28 px too wide at 320 px with large text; repaired |
| 3 | Tap targets 44 px | Every button, link and field in those screens, measured |
| 4 | Reduced motion | No new motion. The bar and the spinner are those of the custom form |
| 5 | Invented facts | None. No reply time. "10 days" is D-07 |
| 6 | Photos | The shop's own product photos |
| 7, 12 | Cards in cards, sticky bars | None added |
| 8 | Tokens | No new colour or font. New sizes: 72 px photo and 56 px number field (mockup: 72 and 52) |
| 9, 10 | Filler text, struck prices | None. No price is on the page or in its data |
| 11 | Same as the mockup | Table below |

With text at 100%, 130% and 200% the focused line of each screen stands clear of the header.

## Same as the mockup (`bulk-order.html`)

| Mockup | Built | Difference, and why |
| --- | --- | --- |
| 1 From the bag | The same | "Delivery address" and "Pincode" added (brief). Choices stand under the name. "What should we know?" is marked optional |
| 2 No bag | The same | "Send it on WhatsApp instead" and the rest of the form as in state 1 |
| 3 Form errors | The same | "Enter a whole number from 1 to 10,000." names both limits. The name line is the one of `form-checks.ts` |
| 4 Sending, one photo failed | "We do not know if this photo arrived" | L4-1, ruling 28. The photos are called "Photo 1" |
| 5 Sent | "This is not an order yet. We reply on WhatsApp with whether we can make it, and the price." | L4-1, ruling 40. "Your bag is still saved on this phone." only when the bag has pieces |
| 6 Could not send | "We do not know if your request arrived" | L4-1, ruling 5. The sent pieces are shown |
| 7 Loading, no script | The same | "Not loading? Send it on WhatsApp" added, as in L4-1 |
| – | Piece gone, sold out, 53 kinds, bag changed, all removed | Asked for by the brief, not drawn |

The phone hint says "We use it for this request and the order that may follow", as in the custom form.

## Reflex and Finish

One main action for each screen, left aligned, no icons as decoration.
`Waive: more than 80 words before the first action — about 60 words of "How it works" and the lede stand above the form on a phone, as drawn in the mockup.`

## Critique (1 to 5)

Purpose 5, hierarchy 4, specificity 3, restraint 5, mobile 4, truth 5. Weakest: specificity, as in the custom form. The
customer's own pieces at the top help.
