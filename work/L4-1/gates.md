# Design gates: L4-1 part A, custom order request

Page looked at: `/custom-order/` with the switch open, 14 screens for the ten states, in `work/L4-1/screens/`
(360 and 1280 px, and 320 px with text at 200%). The header across some long pictures is the sticky header of the shop, a
side effect of taking one long picture.

## Floor

| # | Gate | Result |
| --- | --- | --- |
| 1 | Contrast, focus | Same colour pairs and focus tokens as the shop. Contrast was not measured again for this page |
| 2 | Sideways scroll | None in 14 screens at 320, 360, 412, 768 and 1280 px, text at 100% and 200% (`l4-1-look.spec.mjs`) |
| 3 | Tap targets 44 px | Every button, link and field in those screens, measured |
| 4 | Reduced motion | Nothing moves while a photo is on its way, and the word "Sending" says it (tested) |
| 5 | Invented facts | None. No reply time is promised. "10 days" is D-07 |
| 6 | Photos | Only the customer's own. The pictures use plain colours |
| 7, 12 | Cards in cards, sticky bars | None added |
| 8 | Tokens | No new colour or font |
| 9, 10 | Filler text, struck prices | None. No price and no payment on the page |
| 11 | Same as the mockup | Table below |

With text at 100%, 130% and 200% the focused line of each screen stands clear of the header (`l4-1-round3.spec.mjs`).
Forced colours: the bar and the spinner show.

## Same as the mockup (`custom-order.html`)

| Mockup | Built | Difference, and why |
| --- | --- | --- |
| 1 Ready | The same | Desktop: words left, form right |
| 2 Loading, no script | The same | Added "Not loading? Send it on WhatsApp": a blocked script would leave a dead button |
| 3 Photos chosen | The same | A line "Getting photo 1 ready" while it works |
| 4 Photo problems | The same | – |
| 5 Form errors | The same | The phone line is the one of `form-checks.ts`, as in the checkout |
| 6 Sending | The same | Before the first answer: "Sending your words. Keep this page open." |
| 7 One photo failed | "We have no confirmation for 1 photo" | Ruling 28. Request number added. After a reload: what is known, without the photos |
| 8 Sent | "This is not an order yet. We reply on WhatsApp with whether we can make it, and the price." | Ruling 40. A line for photos without a confirmation |
| 9 Could not send | Title "We do not know if your request arrived" | Ruling 5. The sent words are shown, with "Change what you wrote" and "Clear this page" |
| 10 Too many | The same, WhatsApp first | The photo limit of the day stays in state 7 (ruling 10) |
| – | "We may already have your first request" | Ruling 9 |

## Reflex and Finish

One main action for each screen, left aligned, no icons as decoration. Loading, error, refused and end screens exist.

Known: with text at 200% on 320 px a comma can stand alone at the start of a line after a long word.
`Waive: comma on a new line — 320 px with 200% text only — the word itself stays whole.`

## Critique (1 to 5)

Purpose 5, hierarchy 4, specificity 3, restraint 5, mobile 4, truth 5. Weakest: specificity. It is a quiet form, and the
customer's own photos are the only pictures.
