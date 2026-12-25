# device — L5-1 part B, order status page (2026-12-25) · tk-test-device, Sonnet 5.6 · seed L5-1

Tested: `task/L5-1-b-page` at 1aba656, on branch `test/L5-1-pages`. Switch opened by the test build of
`work/L5-1/e2e-proposed/`, served with the real `public/_headers` and the local fake order script.

**Verdict: no Blocker, no Major. Can go on; four Minor for the lead.**

Rounds: core (one order in the fake, then looked up), devices, perf, a11y, look against
`docs/design/mockups/order-status.html`, "mistyped the order number" as a person. The drawn wildcards
(edge, flows) were not run as separate rounds; long values, old references, Back and two tabs are in the
rounds above.

Covered: every state (form, the 8 statuses, shipped with link / without / longest courier 60 signs and
number 30 signs, not found, old reference, field errors, too many tries, offline, fault, closed, no
script, script loading) at 320, 360, 412, 390 (WebKit), 740x360 and 1280 px; text 130 % and 200 %;
forced dark (Chrome auto dark); a half-height window for the keyboard; keyboard only; slow (2 s delay,
400 kbit/s), silent and lost network; second taps; turning the phone while it checks; Back, Forward,
second tab; closed build against the build from before.

| # | Sev | Finding | Steps and size | Expected | Actual | Smallest repair | Test |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D1 | Minor | A wrong phone sent with the "Go" key is silent for a screen reader | Any size. Good reference, phone 12345, focus stays in the phone field, press Enter | Brief: "focus and spoken status" | The line appears under the field. The focus does not move (it is there already) and no live region gets a word. The "Check status" button does speak, because the focus moves | In `componentDidUpdate`, when the target already has the focus, say the error in a `role="status"` line | `device-status.spec.mjs` D1, fails on 3 engines |
| D2 | Minor | What she types while the script loads is wiped after a reload or Back | 360 px, slow script (4 s delay). Reload, type the reference, then 5 digits of the phone | What she sees typed stays | Reference emptied, phone lost; the next digits land in an empty field. A first visit keeps both | In `mount.tsx`, after reload or Back take over a field that got an `input` event before the start, and still drop what the browser filled in itself | D2, fails on 3 engines |
| D3 | Minor | 320 px, text 200 %, keyboard open: the field in error is off the screen | 320 wide, about 320 high. Phone 12345, press Go | Field and error in view | Label and hint fill the screen; input at 305 to 376 of 320, error below. Typing scrolls to the input. 360 px and 130 % are fine. At 200 % on 360 and 390 px the input shows and the error is cut | Scroll the input itself (`block: 'center'`) when the field is taller than the window | D3, fails |
| D4 | Minor | Opening the page while `SITE.ordering` is `'old'` calls today's order "an older reference" | Read, not clicked: the old cart makes `TK-ddMM-XXXX` (`src/lib/order.ts`), the page treats that shape as old and `order.status` reads the v2 Orders tab | True for a customer who ordered today | "This is an older reference, and we may not have that order here" | Add to "To open it" and the launch checklist: ordering on the new script first | none |
| N1 | Nit | A reference pasted as `*TK-…*` or `Ref: TK-…` is refused | Any size | | "Please check the reference" | `readRef` drops `*`, `_`, `~` | none |
| N2 | Nit | On a weak line the button is dashed and off for about 7.5 s with no word | 2 s delay, 400 kbit/s: form at 2.2 s, button at 9.7 s | | 180 KB (fonts 101, script 40, style 33, as the local server sends them) | Later: fewer script round trips | none |
| N3 | Nit | "Checking. This can take up to 20 seconds." | A script that never answers | | Gave up after 21.3 s | "about 20 seconds" | none |

## What held

- No sideways scroll, no target under 44 px and no text under 4.5:1 in any state and size above.
- Every state fits the mockup; each difference is in rulings 16 to 28 or the parity table of `gates.md`.
- The sentences are true for someone who paid, was refunded (Cancelled) or is waiting.
- Keyboard only: form, Copy, courier link, "Check another order" all reachable; focus goes to the result
  heading, the notice, the field in error or the title.
- Offline: one retry by itself, then "Retry"; typed values kept. Two taps send one question. Turning the
  phone changes nothing. Back leaves the page; Forward shows an empty phone field.
- Closed build against ae4814d: only `build.json` and Astro island ids differ, so footer, checkout and
  privacy page are unchanged. Open build: footer link and privacy line appear.
- Core: one order placed in the fake (real `.gs`), total on screen 413 = Sheet total 413, one email,
  status page shows "Waiting for payment" with the reference filled in. Spaces and small letters work.
  After 7 wrong tries the page says "Too many tries" and keeps saying it for the right reference.

## Not covered

Real phones, TalkBack and VoiceOver (announcements read from the DOM only), Samsung Internet, in-app
browsers, a real phone keyboard (the window was made lower), Lighthouse, axe, the real script at Google,
courier sites. "I've paid" and "Payment claimed" from the real flow: the order screen has no pay button
while the UPI ID is an `[OWNER]` marker. The link to this page from the order screen is not built (patch
waits for L3-3).

## Files

- `device-status.spec.mjs`, `playwright.config.mjs`: `npx playwright test -c work/L5-1/tests/playwright.config.mjs`
  (slot 38: 7 fail as above, 3 pass, 2 skipped).
- `serve-newcart.mjs`, `astro.newcart.config.mjs`: the open page with on-site ordering, for the core run.

Result: 0 Blocker, 0 Major, 4 Minor, 3 Nit
