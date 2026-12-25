# device + look: L3-3 part A (25 Dec) · tk-test-device, Sonnet 5.6 · seed L3-3 · product code f084ab5

Rounds: core, devices, perf, a11y, wildcard edge + wildcard explorer (bulk buyer, 320 px, text 200%, server 5 s).
Tests: `TK_UAT_SLOT=41 npx playwright test -c work/L3-3/tests/playwright.config.mjs` (2 tests, both fail on f084ab5;
both passed with the two suggested CSS lines injected into the page).

## Findings

| # | Sev | Finding | Where and smallest repair | Proof |
| --- | --- | --- | --- | --- |
| 1 | Major | At 355 to 360 px, after "Copy UPI ID" the button reads "✓ Copied", gets narrower, fits beside the ID, and all below moves up 56 px; 3 s later it moves back. A finger aimed at "Copy note" lands on "I've paid" (false claim, no way back to paying) | `checkout.css:140`: `.co-copy .co-btn { min-width: 10rem }` | test 1; "I've paid" 450 → 394 px with a real mouse click. WebKit 320/375/390: no move |
| 2 | Major | With Chrome's "darken websites" the page behind the QR code turns dark and the code stays dark: grey 39 on 51, not readable | `TransactionalLayout.astro`: `<meta name="color-scheme" content="only light">` (the mockup declares light) | test 2. Emulated by CDP, not on a real phone |
| 3 | Minor | The page cannot know that she has not paid, but says "not paid yet" with "Pay ₹X" as the only solid button. After a reload from the UPI app "I've paid" is at 1189 px on a 640 px screen. The heading is required by brief point a | `UpiPay.tsx` above the pay button: "Already paid? Don't pay again. Tap I've paid below." (lead) | measured, reasoning; no user test |
| 4 | Minor | "Did no UPI app open?": focus moves to a box with no outline and no name; nothing is announced | `checkout.css:135` drop `outline: none`; give the box `aria-labelledby`, or add the sentence to the live region | probe: ring none, live regions empty |
| 5 | Minor | A second copy within 3 s is silent to a screen reader (text stays "Copied") | `Placed.tsx` live region: "UPI ID copied", "Amount copied" (as the mockup) | probe |
| 6 | Minor | Pay button not in the first 640 px: 892 px (new order), 748 px (opened again). Mockup state 9 has it in the first screen. At 1280 x 720 the QR code starts at 805 px (new order) | opened-again screen: payee sentence under the button (lead) | measured |
| 7 | Nit | Text of the help notice sits 12 px below its icon | `checkout.css:136`: `.co-ways > div > * + *` also matches the notice; use `.co-desk > div > * + *` | computed margin-top 12px |
| 8 | Nit | "press and hold" also on a desktop; heading "Telling us about your payment" reads oddly; `.co-narrow` hugs the left at 1280 px (mockup centres) | wording, one margin | pictures |

Result: 0 Blocker, 2 Major, 4 Minor, 2 Nit

## Mockup (order-placed.html)

| State | Verdict | Note |
| --- | --- | --- |
| 1 placed, phone | same | pay at 892 px, mockup 932 |
| 2 placing | same | built in L3-1; not judged again |
| 3 desktop | same | column hugs left |
| 4 copy / blocked | worse | finding 1; no "UPI ID copied" words |
| 5 after "I've paid" | same | status link and share left out (ruling 19) |
| 6, 7 failures | same | built in L3-1; seen in pictures only |
| 8 too many orders | better | WhatsApp first (M2) |
| 9 opened again | worse for reach, better for content | finding 6 |
| status link | missing | waits for L5-1 |

## Held

Real order through the fake with the real `Code.gs`: ₹413 on button, screen, rows, link, QR and Sheet; status
"Payment claimed"; one email; double tap sent one. Five amounts equal at ₹19,440 (Chromium and WebKit). No sideways
scroll at 320, 360, 390, 640 x 360, 320 x 256 (400% zoom), 1280, text 200%. Targets 44 px on pay, help, refused.
Focus on the heading or the message after each change; ring visible except finding 4. QR readable light, dark scheme,
forced colours (emulated, edge cropped), 4 quiet squares, 179 to 240 px (160 on short screens). Slow 4G + CPU x4:
pay screen 1.1 s after an instant reply, QR 0.1 s, reload to pay button 4.2 s; Slow 3G 2.8, 2.0, 13.5 s; CLS 0.
QR maker blocked: the page says so.

## Not covered

Real phone, real UPI app, Samsung Internet, in-app browsers, TalkBack or VoiceOver by ear (tree and live regions
only), real forced-colours palette, the author's specs and the normal test run (lead), axe, Lighthouse, test Sheet.

## Later (not this task)

After a reload on a slow network the page shows "Your bag" with a disabled "Place order" for 3 to 11 s before the order
(static HTML from L3-1). A tap on "I've paid" by mistake has no way back on the page.
