# device — L4-2 part A, bulk request page (2026-12-25) · tk-test-device, Sonnet 5.6 · seed L4-2

Tested: `task/L4-2-a-page` at 33f81d2, on branch `test/L4-2-pages`. Both forms opened by the test build of
`work/L4-2/e2e-proposed/` (`ordering: 'whatsapp'`), with the real `public/_headers` and a pretend order script.

**Verdict: no Blocker, no Major. Can go on; two Minor for the lead.**

Rounds: core (below), devices, perf, a11y, look against `docs/design/mockups/bulk-order.html`, "60 pieces
for a wedding on a shared phone" as a person. The drawn wildcards (attack, edge) were not run as separate
rounds; long values, Marathi input and the lost network are in the rounds above.

Covered: form from the bag, no bag, errors, sending, failed, limit, photo not saved, sent, 53 kinds at
320, 360, 412, 390 (WebKit), 740x360 and 1280 px; text 130 % and 200 %; forced dark; half-height window
for the keyboard; keyboard only; slow line (2 s, 400 kbit/s); network lost before the words and between
the photos; second and third tap on Send with a turn of the phone; Back, Forward, reload; very long
values; Marathi name, words and digits; `/custom-order/` sent with a photo after three lost tries; closed
build against 6a715e6.

| # | Sev | Finding | Steps and size | Expected | Actual | Smallest repair | Test |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B1 | Minor | "One more" turns a number in Hindi digits into 1 | Any size, bag of 20. Type `२५` as the quantity of a piece, tap + | 26: the page counts `२५` as 25 ("Pieces in all" shows 25) | 1, and "Pieces in all" drops to 1. "One less" is off. Typed "60 pcs" or "1,000" then + also gives 1 | In `Quantity` (`bulk-form.tsx`) take the number from `check('quantity', typed)`; do nothing when it is not a number | `device-bulk.spec.mjs` B1, fails on 3 engines |
| B2 | Minor | 320 px, text 200 %, keyboard open: the phone field picked in the error list is off the screen | 320 wide, 320 high. Send empty, tap "Phone (WhatsApp)" | The field in view | The field with hint and message is 588 px tall and is scrolled to its top: input at 470 of 320. Name is fine; 360 px and 130 % are fine | In `goTo`, when the field is taller than the window, centre the input | B2, fails |
| B3 | Nit | "1 pieces in the list" | Bag with one piece; screen reader only | "1 piece" | "1 pieces" | Singular for 1 | B3, fails |
| B4 | Nit | "Filled from your bag" stays under a number she typed herself | Type 100 in "Pieces in all", change a line | Hint true to what stands there | Still says it is filled from the bag (the number stays 100, as the brief wants) | Other hint once it is typed | none |
| B5 | Nit | "One less" and "One more" carry no piece name | Screen reader, several pieces | | The group around them is named; "Remove …" has the name | Name the piece in the two labels | none |

## What held

- No sideways scroll in any state and size; no text under 4.5:1; targets 44 px (the hidden trap field and
  the file input inside its button aside). Focus ring on "Add photos" shows.
- Matches the mockup; the differences are those in the table of `gates.md`. One main action for each screen.
- Core for this page: the message carries the numbers on the screen (40, 20, 20), no price anywhere, one
  `request.create` for three taps, two photos sent once.
- Lost between the photos: the page says which are unsure after 7.5 s, retry works one by one, after a
  reload it says "1 of 3 arrived". Fifty kinds with 1,000 characters: WhatsApp links about 1,800 long, the
  sent words are cut to three lines so "Retry" stays close.
- Shared phone: after "sent", session storage holds nothing of the request and the form comes back with
  the bag only. Back or reload also drops everything typed (name, company, words, changed numbers); that
  is the price of keeping nothing, worth knowing for a long wedding order.
- Slow line: "Getting the form ready" at 2.4 s, form at 11.6 s, about 215 KB (bulk) and 203 KB (custom).
- `/custom-order/` still works: errors, three lost tries, one key, one request, one photo.
- Closed build against 6a715e6: only `build.json` and Astro island ids differ, so footer, checkout and
  privacy page are unchanged.

## Not covered

Real phones, TalkBack and VoiceOver, Samsung Internet, in-app browsers, a real keyboard or camera, large
photos on a slow phone, upload time on a throttled line, the real order script and its mail, the iPhone
date field, Lighthouse, axe. The checkout patch (the two ways in) is not applied, so the way from the bag
to this page was not walked. The old cart (`ordering: 'old'`) was not built.

## Files

`device-bulk.spec.mjs`, `playwright.config.mjs`: `npx playwright test -c work/L4-2/tests/playwright.config.mjs`
(slot 38: 7 fail as above, 3 pass, 2 skipped).

Result: 0 Blocker, 0 Major, 2 Minor, 3 Nit
