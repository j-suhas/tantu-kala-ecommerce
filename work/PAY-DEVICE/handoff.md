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
| C1 | The pay screen is fetched when the form opens, on a computer with the QR maker. Until it is there nothing is ordered: she hears "Nothing has been ordered yet. Load the page again". Same for "Try again". A load within 30 minutes of the order, in the same tab, shows her order and how to pay |
| C2 | The tick box and the sum take the price of the gift wrap from one place |

## After the review (669e118)

| Point | Result |
| --- | --- |
| 1 | On a computer a load after the order always says "We can't tell from this page if you have paid", with the QR code below. On a phone the 30 minutes stay. Opening WhatsApp from the pay screen ends them on every device |
| 2 | "If you just tried to place another order, that one is not confirmed" shows also when the tab remembers the first order |
| 3 | "Did not load" goes only after the first drawing (`drawInto` in `parts.tsx`, for all three pages). When that breaks, the message and WhatsApp stand there at once |
| 4 | `/pay/`: WhatsApp first, then "open the link in our message once more"; no "load the page again" |
| 5 | A browser that keeps nothing: "Send it to us on WhatsApp. This browser would forget it with a new load.", without the link to load again |

Unit tests: `tests/unit/checkout-reload.test.ts` (7 of 10 failed before). Browser tests are proposals in `e2e-proposed/`, for the
tester to take over. Until then `e2e/l3-3-device-publish.spec.mjs` "loaded again just after the order" fails on desktop: it still
expects the words from before point 1.

## After the buying test (`work/QA-SCREENS/tests/b.md`)

| Fault | Result |
| --- | --- |
| F1 | Every text of the cart, the pay screen, `/pay/` and order status is an element known by its text (`fresh.ts`, one hook for the whole page), so another text is always drawn new. Amounts and counts alone, the UPI ID and the order number carry `translate="no"`. At the press the amount on the button is read, in the digits of any script: another one orders nothing and she reads "Please check your total" with the right one; none that can be read asks once |
| F2 | The box beside the form scrolls when it is higher than the screen, "Place order" stands at its lower edge, and the links of the message stand side by side |
| F3 | With a new piece in the cart the way to the cart stands above the order, also after a load, and the page says "Your last order" |
| F4 | Was repaired with point 1 of the review: opening WhatsApp ends the 30 minutes |
| F5 | "At most 1000 of one piece here. For more, ask on WhatsApp." The bulk request is named only while that page is open |
| F6 | "Start a new order" and "Back to your cart" hold for 24 hours |

The same pattern (Preact changes a text in place) outside this task: the filter bar of the shop (`shop/FilterBar.tsx`: the counts and the
"Remove …" words) and both request forms (`request/RequestApp.tsx`, `bulk-form.tsx`, `PhotoField.tsx`). `import '../checkout/fresh'` as the first
line of `request/mount.tsx` should do for the forms. "Added", the cart number, the toast and "Copied" on the contact page write the whole
text of an element and are right.

## Not done

- **The key of a payment link stays in the address when the first script of `/pay/` is lost** (R-24). A script has to take it
  out, and the shop allows one inline script, which is Astro's own (`scripts/check-csp.mjs`). Two ways: raise that number to 2
  after a security review, or a small file of its own in `public/`. Both lie outside this task. `/pay/` is closed today.

- **On a phone the QR maker still comes only when she asks for the code** (ruling 11). After a publish it can be gone; the page then
  says "Copy the UPI ID instead". The app button, UPI ID and amount need no other file.
- **`e2e/rob-1-network.spec.mjs:107` fails now, as it must**: it asserts that the order is saved without the pay screen, which is C1.
  The file is outside this task. New meaning: after 10 s "Nothing has been ordered yet", no order in the sheet, then `release()`,
  press again, one order. The same case is in `l3-3-device-publish`; the test at line 107 can also go.

## After the security readings (05962b3, d8353c1 and the commit after)

- The guard for another amount on the button (F1) was wrong in three places, all my slips. It spoke over "Your total is now"; it spoke
  while the order was on its way ("Nothing has been ordered yet", with WhatsApp beside it: a possible second order); and with the
  cursor still in the quantity and a button nobody can read its message went at once. It now stands in `order()`, after the check
  that nothing is on its way and the check of the fresh total, so it cannot speak in any other state.
- No message outlives the answer: failed and quote clear it.
- While an earlier message has no answer (`waits()`), the cart says "We don't know yet if your order reached us" in place of
  "Nothing has been ordered yet", and the guard shows no WhatsApp button: that message would have no order key.
- After that message a second tap within 700 ms does not count.
- "Start a new order", then "See your order": the page again says that it cannot know if she has paid, on a phone once a way to pay was used.
- No text inside a button, link or label takes a press for itself, also one deeper.
- Test: `e2e-proposed/l3-3-device-twice.spec.mjs`, each state of the button pressed twice, as it is, translated, and with no amount to read.

### Browser tests on f191408

| Group | android-small | iphone | desktop |
| --- | --- | --- | --- |
| l3-1-journey, -press | 55 passed | 54 passed, 1 failed | 54 passed, 1 skipped |
| l3-1-money, -orders (limit 90 s a test) | 22 passed | 22 passed | 20 passed, 2 failed |
| l3-1-bag, qa-buy-device, rel-wild, rob-1-network | 49 passed, 1 skipped | 47 passed, 3 skipped | 49 passed, 1 skipped |
| proposed: twice, translated, publish, beside | 52 passed | 52 passed | 52 passed |
| l3-3-pay | 83 passed | 82 passed, 1 failed | 83 passed |
| l3-3-tabs, -breaker, -breaker-owner | 59 passed | 59 passed | 59 passed |
| l3-3-device (all), -look, -shop-journey, -switch-wild, -preview-device | 113 passed, 3 skipped | 110 passed, 6 skipped | 108 passed, 1 failed, 7 skipped |

### After the approval of f191408: fc4b772

- While an earlier order has no answer, "This page did not load completely" offers no new order by WhatsApp. Her way on is "Load the
  page again", then "Try again". If the storage of the browser is full, a new load does not help: WhatsApp stays, with the order that
  was sent and its key. A tab that did not send that order is not told to press "Try again", because it has no such button.
- On fc4b772: `npm test` (5,509 unit tests), build and all `check:*` exit 0 (pii too); closed pages 38 passed, 4 skipped.

| Group on fc4b772 | android-small | iphone | desktop |
| --- | --- | --- | --- |
| l3-1-journey, -press | 55 passed | 55 passed | 54 passed, 1 skipped |
| proposed: twice, translated, publish, beside | 57 passed | 55 passed, 2 failed (the test, see below) | 57 passed |
| the three tests of a lost file, written anew | 3 passed | 3 passed | 3 passed |

### Every failed test, alone and against the checkout of release/launch

For "release/launch" I put its files of checkout, paylink, status, `upi.ts`, `checkout.css` and `cart.astro` into this worktree for one run. The rest was this branch.

| Test | Alone, my code | release/launch | Cause |
| --- | --- | --- | --- |
| iphone `l3-1-journey:190` two tabs at the same moment | 6 of 6 pass | 6 of 6 pass | A race in the test. If the other tab orders first, this one has no button left and the click waits until the time is over. Shown on both versions: 0 buttons, 1 order. |
| iphone `l3-1-orders:161` three tabs (d8353c1, limit 45 s) | 6 of 6 pass | 6 of 6 pass | Out of time: each field took 1.6 s that once. All tabs showed the order. |
| iphone `l3-3-pay:103` In making | 2 of 2 pass | 2 of 2 pass | The laptop slept from 17:12:14 to 17:18:22 (Windows log), in the middle of the load of the page. |
| desktop `l3-1-money:18` finger, 2 and 4 | fail each time | fail the same | The desktop project has no touch screen, `touchscreen.tap` throws. |
| desktop `l3-3-device-publish:135` | fails each time | fails the same ("Your last order") | The spec waits for old words. The proposed version passes. |
| iphone, my new tests of a lost file | pass, written anew | not run | WebKit kept the file in its cache, so it was never lost. Now a new browser with the same storage. |

## Restart here

- Code: fc4b772. After it only tests and notes. Nothing of the code is open.
- Running: `l3-3-device-twice` complete, on the three devices, only to confirm the rewritten file. Results in `pay-final/index.txt` of the scratchpad.
- Done: every group above, the failed tests explained, `npm test`, all checks. Left: read that index, repeat what is missing there.

## Verified by (first report)

- `npm run build`, `npm test` (5,386 unit tests, 49 of `test:uat`) and `check:` scope, deps, pii, seo, urls, csp, content, ui: all exit 0.
- Browser, last round on the final code: android-small 252, iphone 140, desktop 152 passed. Two failed and pass since: the time of a log
  entry ended in 489, the amount (test corrected, 16 passed); an iPad test ran out of time at three times the pixels (now 8 to 12 s).
- One round earlier, before a one-line repair for browsers without storage: `l3-1-bag`, `-look`, `-memory`, `-money`, `-press`,
  `-device`, `l3-3-look`, `-device`, `-shop-journey`, `-switch`, `nfr-pass`: all passed on the projects they ran on.
- Closed pages (`/pay/`, order status) in an open build: 32 passed, 4 skipped.
- C1 and C2 on the old code: 7 of 10 tests failed. On the new code 10 of 10 on each of the three projects.

- Old code against the new browser spec: 46 failed, 18 passed. The same tests pass on the new code.
- Size, gzip: `mount` 19,098 to 19,996, `Placed` 6,380 to 6,502, first file 1,401 to 1,425: together 1,044 bytes more (20 above 1 KB; the first script of the cart alone 898).
  A phone loads the 9.5 KB QR maker
  only when she opens the code. New since C1: whoever opens the form loads the 6.5 KB pay screen, on a computer the 9.5 KB too.
- Screenshots looked at: cart at 768, 820, 1180 and 1366 px, with errors, with text of 200%, more than in stock, not loaded; pay
  screen at 360, 768, 820 and 1366 px; payment link at 820 and 1366 px.

## Unproven

- No real iPad, iPhone or Android phone, and no real UPI app. Playwright's WebKit is not Safari: it reports no touch points, so the
  rule "Macintosh with a touch screen" is held by unit tests only.
- The order script was a sample or the local fake.
- What Cloudflare really answers for a file of the build before: the tests give 404.

## Follow-ups (not done)

- `docs/design/mockups/cart-checkout.html` says "nothing is sticky". Now the column beside the form is (ruling 4).
- `LATER.md` line 19 names "I've paid"; it was the order status page.
- `/privacy/` says "from this phone" about the order code. Policy text, not in these files.
- The tab now also keeps the number of the order she left (`tk_left_order_v2`)
  and of the one she just placed (`tk_just_placed_v2`). Whoever owns the privacy text should know.

## Lesson for the lead

- Concept: a finding loses its page when it is copied from list to list. Fault 2 was repaired in the right place only because
  "I've paid" was measured first.
- What to check in this PR: `taps.ts` with its test, and the pay screen on one real iPhone and one iPad.
- Mistakes: my repair of C1 broke the cart in browsers without storage; the older test for that found it, after I had committed. I first wrote an inline script, which the shop's policy blocks; an old test caught it, my own did not. My first screenshots
  were of whole pages, and those cannot show where the page stands: N3 came out only in the last round, with pictures of the screen.

## Observation

kind: check-caught
skill/agent: tk-frontend, design-gates
what happened: full-page screenshots hid that an iPhone stood at the end of the pay screen
what should change: after each step take a picture of the screen, not of the page, and measure that the heading is in view
evidence: `work/PAY-DEVICE/explore/h.mjs`, N3 in `findings.md`
