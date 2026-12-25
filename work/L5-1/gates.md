# Design gates: L5-1, order status

Looked at: `/order-status/` with the switch open, 20 screens for the 16 states of the mockup, in `work/L5-1/screens/` (360 and 1280 px, and 320 px with text at 200%).

## Floor

| # | Gate | Result |
| --- | --- | --- |
| 1 | Contrast, focus | Measured: all text of the form, Shipped, Payment claimed and Not found is 4.5:1 or more. Focus uses the shop's ring |
| 2 | Sideways scroll | None in 20 screens at 320, 360, 412, 768 and 1280 px, text at 100% and 200%. No word is cut in two |
| 3 | Tap targets 44 px | Every button, link and field in those screens, measured |
| 4 | Reduced motion | Nothing moves while it checks, and the word "Checking" says it |
| 5 | Invented facts | None. No day is promised |
| 6 | Photos | None on the page |
| 7, 12 | Cards in cards, sticky bars | None |
| 8 | Tokens | No new colour or font. Form, buttons and notices come from `checkout.css` |
| 9, 10 | Filler text, struck prices | None |
| 11 | Same as the mockup | Table below |

The header of this page is not sticky, so nothing covers a heading. Tests at five sizes check that the heading with the focus is on the screen in full, with nothing on top of it, also at 200% text.

## Same as the mockup (`order-status.html`)

| Mockup | Built | Difference, and why |
| --- | --- | --- |
| 1 Form | The same | Fills in the reference of the last order of this phone |
| 2 Checking | Button "Checking" with a spinner, line below WhatsApp | The fields stay open: a change ends the question. The line stands last so that nothing moves |
| 3 Placed | "We have not confirmed a payment for it yet" | Ruling 16 |
| 4 Payment claimed | The same | – |
| 5 Paid, 6 In making | The same | WhatsApp added (ruling 19) |
| 7 Shipped, link | Number and "Copy number" too | Ruling 20 |
| 8 Shipped, no link | The same | Each of courier, number and link can be missing |
| 9 Delivered | No "Write a review" | Ruling 19 |
| 10 Cancelled | The same | – |
| 11 Expired | "This order is closed" | Ruling 16. "Check another order" added |
| 12 Not found | The same | An old reference gets a line and its own WhatsApp button |
| 13 Field errors | The same place and look | Words of the checkout, which begin with "Please" |
| 14 Too many | Blames nobody | Ruling 16. "Back to what you typed" added |
| 15 No answer | The same | A fault on our side has its own sentence. "Back to what you typed" added |
| 16 Loading, no script | The same | – |
| – | "We cannot show the status here" | Ruling 17 |

## Reflex and Finish

One main action for each screen, left aligned, no icons as decoration. "You are here" under Delivered reads a little odd; it is the approved mockup.

Known: at 320 px with text at 200% a tracking number of 14 signs takes two lines. It can be copied whole.

## Critique (1 to 5)

Purpose 5, hierarchy 4, specificity 3, restraint 5, mobile 5, truth 5. Weakest: specificity. It is a quiet lookup page, and the reply holds nothing about the pieces on purpose (R-22).
