# Design gates: L3-1 part B, bag and checkout

Pages looked at: `/cart/` with the switch on `'site'` and `'whatsapp'`, 21 states, in `work/L3-1/screens/`
(360 and 1280 px, and 320 px with text at 200%).

## Floor

| # | Gate | Result |
| --- | --- | --- |
| 1 | Contrast, focus | Computed from the tokens for the 11 pairs used: lowest 4.68 (small grey text and links on sand), limit 4.5. Focus uses the shop's focus tokens |
| 2 | Sideways scroll | None in 21 states at 320, 360, 412 and 1280 px, with text at 100% and 200% (`l3-1-look.spec.mjs`), also with delivery at 89 and free from 900 |
| 3 | Tap targets 44 px | Every button, link and field in those states, measured |
| 4 | Reduced motion | Nothing runs while an order is on its way (tested). The spinner is the only motion |
| 5 | Invented facts | None. Payee is a visible `[OWNER: …]` marker. "10 days" is D-07, "3 days" is K-7 |
| 6 | Photos | Product photos of the shop; the screenshots use the site icon with sample pieces |
| 7, 12 | Cards in cards, sticky bars | None, no sticky bar |
| 8 | Tokens | No new colour or font |
| 9, 10 | Filler text, struck prices | None |
| 11 | Same as the mockup | Table below |

## Reflex and Finish

One action for each screen, one sand box (the total), left aligned, no icons as decoration. Empty, loading, error, refused and
closed screens exist. The in-app browsers of WhatsApp and Instagram were not tried.

Known: with text at 200% on 320 px the word "confirmed" in "Your order is not confirmed" breaks inside the word.
`Waive: broken word in a heading — 320 px with 200% text only — hyphenation would also cut it at normal size.`

## Same as the mockup (`cart-checkout.html`, `states.html`)

| Mockup | Built | Difference, and why |
| --- | --- | --- |
| Order on the phone: bag, offer, free delivery, bulk, festival, gift, details, total, Place order | The same | The festival warning stands above the pieces, at the place kept for it |
| Desktop: total on the right, not sticky | The same | – |
| Quote form, bulk page | WhatsApp with the bag filled in | Ruling 39 |
| State 12, festival | The same | No order date (ruling 50) |
| Pay screen after the order | "Your order is placed", number, total, status, "We will show you how to pay here" | L3-3 builds it |
| City, State | Marked "(optional)" | The order goes without them |
| Delivery days | Not shown | Nobody confirmed them |
| – | "Not loading? Order on WhatsApp", the link to the last order | Rulings 48 and 26 |

## Critique (1 to 5)

Purpose 5, hierarchy 4, specificity 3, restraint 5, mobile 4, truth 5. Weakest: specificity. It is a quiet form in the shop's
colours and type; the product photos carry the brand.
