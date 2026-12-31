# Handoff: PAY-DEVICE

- Branch: `task/PAY-DEVICE-fix`, from `release/launch` at 82982f1. Not pushed.
- Status: done, but for one half of fault 6 (the key of a payment link, below).

## Done

| Fault | Result |
| --- | --- |
| 1, issue 127 | `isMobile()` looks at what the device can do. iPad and a phone in desktop site mode get the app button first. Both ways stand above "I've paid" on every device, also on `/pay/` |
| 2 | "I've paid" was right already (23 to 29 ms, 206 ms on a slow phone); a test holds it to 300 ms. The finding belongs to the order status page: its button now says "Loading the form" until it works |
| 3 | A press is remembered by its own finger; a key or a second finger changes nothing |
| 4 | "Back to your cart" holds for the visit, also after a load. The cart links to the order |
| 5 | On a phone the QR maker (9.5 KB) loads when she opens the code |
| 6 | Cart, `/pay/` and order status say after 15 s that they did not load, with WhatsApp. A late script still takes over |
| 7 | "this device", "Press" or the name of the button |
| 8 | From 768 px the total and "Place order" stand beside the form and stay in sight. A phone on its side looks as before |
| N1 | The cart had the same fault as 6. Repaired with it |
| N2 | A browser that stores nothing: the empty cart says so, with WhatsApp |
| N3 | iPhone, and iPad with a slow answer: after "Place order" the page stood at its end, without number, amount and pay button. It now stands at its top |
| N4 | More in the cart than in stock: right already, now held by tests |

## Not done

- **The key of a payment link stays in the address when the first script of `/pay/` is lost** (R-24). A script has to take it
  out, and the shop allows one inline script, which is Astro's own (`scripts/check-csp.mjs`). Two ways: raise that number to 2
  after a security review, or a small file of its own in `public/`. Both lie outside this task. `/pay/` is closed today.

## Verified by

RESULTS

- Old code against the new browser spec: 46 failed, 18 passed. The same tests pass on the new code.
- Size, gzip: `mount` 19,098 to MOUNT, `Placed` 6,380 to PLACED, first file 1,401 to HOISTED: together TOTAL bytes more.
  A phone loads 9,523 less, as long as nobody opens the QR code.
- Screenshots looked at: cart at 768, 820, 1180 and 1366 px, with errors, with text of 200%, more than in stock, not loaded; pay
  screen at 360, 768, 820 and 1366 px; payment link at 820 and 1366 px.

## Unproven

- No real iPad, iPhone or Android phone, and no real UPI app. Playwright's WebKit is not Safari: it reports no touch points, so the
  rule "Macintosh with a touch screen" is held by unit tests only.
- The order script was a sample or the local fake.

## Follow-ups (not done)

- `docs/design/mockups/cart-checkout.html` says "nothing is sticky". Now the column beside the form is (ruling 4).
- `LATER.md` line 19 names "I've paid"; it was the order status page.
- `/privacy/` says "from this phone" about the order code. Policy text, not in these files.
- The tab now also keeps the number of the order she left (`tk_left_order_v2`). Whoever owns the privacy text should know.

## Lesson for the lead

- Concept: a finding loses its page when it is copied from list to list. Fault 2 was repaired in the right place only because
  "I've paid" was measured first.
- What to check in this PR: `taps.ts` with its test, and the pay screen on one real iPhone and one iPad.
- Mistakes: I first wrote an inline script, which the shop's policy blocks; an old test caught it, my own did not. My first screenshots
  were of whole pages, and those cannot show where the page stands: N3 came out only in the last round, with pictures of the screen.

## Observation

kind: check-caught
skill/agent: tk-frontend, design-gates
what happened: full-page screenshots hid that an iPhone stood at the end of the pay screen
what should change: after each step take a picture of the screen, not of the page, and measure that the heading is in view
evidence: `work/PAY-DEVICE/explore/h.mjs`, N3 in `findings.md`
