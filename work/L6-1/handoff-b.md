# Handoff: L6-1 part B, the page `/pay/`

- Branch: `task/L6-1-b-page`, not pushed. Rulings B1 to B20 in `rulings-b.md`, design in `gates-b.md`, pictures in `screens/`
- Status: done, closed by `PAYLINK_OPEN` in `src/components/paylink/open.ts` (`false`)

## Done

- `src/components/paylink/`: `view.ts` (rules and words), `PayLinkApp.tsx`, `Opening.tsx`, `PayLinkPage.astro`, `mount.tsx` (reads the link, forgets it when the page is left). `src/pages/pay/`, `src/styles/paylink.css`, and in `src/scripts/site.ts` the lines that clean the address and load the page
- Tests: `tests/unit/paylink-view.test.ts`, `tests/unit/built-paylink.test.ts`, `work/L6-1/e2e-proposed/` (`l6-1-pay`, `l6-1-look`). The fake answers when the test lets it, and the page's clock belongs to the test

## Shared files

- `src/components/checkout/Placed.tsx`: the copy buttons and the guard against early taps are now in the new `src/components/checkout/screen.tsx`, moved without a change. L3-3 part B may touch the same file
- `src/scripts/site.ts`: L5-1 adds lines at the same places. Keep both

## Patches

- Applied by the lead in c96d87c: no `/pay/?ref=` in `urls.ts`, sitemap, one retry, the headers with their test, the privacy line, LLD-01 and LLD-05
- Applied by the lead after round 1: one retry through `ONCE` in `src/lib/api.ts`

## Sizes, gzip

- Page: 8,121 bytes of its own, 801 for the UPI link, Preact and hooks 5,710. The QR maker, 9,523, loads with the pay screen
- **Checkout script (accepted by the lead): 18,051 with the switch on `'site'`; it was 18,037, and 18,044 was the limit.** The code is the same to the byte before packing (47,093), only in another order, because the build now meets `parts` and `taps` first by way of `site.ts`. L5-1 can move it as well. I found no way back without a detour for the payment page
- With both pages open the build shares more files: the checkout's own is 15,576, and with the files it shares about 1.1 KB more than before

## Threats

| Threat | Test |
| --- | --- |
| R-05 | `l6-1-pay`: another payee and amount in the address, in storage and in the answer; the UPI ID by its hash; button, rows and the QR code read from a picture show one amount. Unit: fields of the answer that nobody asked for |
| R-09 | `l6-1-pay`: each answer of the contract at the start, after a minute away, and at a tap with an old answer; sleep of the phone, clock set back, ten minutes open |
| R-24 | `l6-1-pay`: address, storage, history, console, title, referrer, other messages; Back, reload, kept page; `?ref=` is not sent. Unit: `noindex`, no analytics, sitemap |
| R-53 | `l6-1-pay`: runs under the real policy, does not load in a frame. `headers.patch`: every header |

## To open it

1. The script with `order.payInfo` answers at the address of the build (`PUBLIC_API_URL`), with `SITE_URL` and `PAY_TOKEN_SECRET` set. Without the address the build stops
2. The owner has confirmed payee and UPI ID (`LEGAL.confirmPayee`), and pays ₹1 to herself through a link
3. `PAYLINK_OPEN = true`; the browser tests go to `e2e/` and into CI

Do not send links before step 3: until then `/pay/` is a page that does not exist.

## Later

- "Check order status" on the already-paid screen, once L5-1 is open: one link in `PayLinkApp.tsx`
- The client cannot cancel a question: after she leaves, one more try can still go out (the same as in L5-1)

## Known, not solved

- Paid by another way and not marked yet: the script still says "to pay", and the page shows the amount. Only the sentence "Paid, or does your app say pending? Do not pay again" stands against it
- The browser's own history can keep the address of the first call, with the token. The page can only clear its own entry

## Not checked

A real phone, a UPI app, the browser inside WhatsApp, TalkBack and VoiceOver, the script at Google, Cloudflare's reading of `! Referrer-Policy`.

## Fix round 1

| Point | Repair | Test, red before |
| --- | --- | --- |
| 1 Major, R-09 | "Have you just paid? Do not pay again" stands above the pay button, in sight and with the focus, after every new check with the same amount. Also after "Try again", and when she is back from the UPI app within a minute, without asking (ruling B16). `none` begins with it | four in `l6-1-pay`, one unit |
| 2 | Every 30 seconds the page compares the clock; ten minutes, or a clock set back, take the way to pay off | the clock moved alone, two cases |
| 3 | "The amount of this order has changed" stays | the same test, one more check |
| 4, R-24 | `site.ts` cleans the address itself. If the next file does not come: "This page did not load", WhatsApp, and the same link tapped again loads the page anew | file held back, and refused |
| 5 | Every body is noted; only `order.payInfo` may hold reference or token. The test makes an event first | was green: no event held one |
| 6 | One retry, applied by the lead; this file | – |

## Fix round 2 (device test)

| Point | Repair | Test, red before unless said |
| --- | --- | --- |
| Major 1, R-09 | The warning shows after every return to the page, whatever was tapped (rulings B18, B19) | the tester's two; `l6-1-pay`: no tap, UPI ID, amount, QR code, twice each. A mere focus moves nothing |
| Minor 1 | Was right already in facc1cb. The rule no longer depends on the order of the style files | the tester's, green before |
| Minor 2 | "We checked your order first, so nothing was copied or opened", and "tap the button again" | tap with an old answer; changed amount |
| Minor 3 | "Paid, or does your app say pending? Do not pay again.", also on the fault screens | the same tests, one unit |
| Minor 4 | The notice of a changed amount gets the focus | changed amount |
| Minor 5 | The warning is read by its focus only; "Checking" stays a status | line outside any live region |
| Minor 6 | From 1024 px: reference on one line, column 44rem, less space above "Pay by UPI" | 1366 wide, page 657 and 625 px high |
| Minor 7 | Reference on every screen and in the message once the script has confirmed the link | offline after a good answer; refused after a good answer; one unit |
| Nit 1 | "Checking" sticks to the lower edge too | 740 x 360 |
| Nit 4 | Ruling B20 | refused after a good answer |

Left as they are: Minor 8 (accepted), Nit 2 (hiding the sentence would move the page) and Nit 3.

Checked on 4c0cabb: build and eight `check:` exit 0, vitest 5,175 passed, 1 todo. This page: android-small 96 passed, 1 skipped; iphone 95, 2 skipped; desktop 84, 13 skipped (desktop ran just before the commit, on the same code). The tester's: 3, 3, and 2 with 1 skipped. Page script 8,461 bytes. No checkout file changed; its built size was not measured again, and `test:uat` and L3-3 were not repeated.

On a laptop, once the warning box shows, the lower edge of the QR code can be below the first screen again.

## Checked after fix round 1

- Build and all eight `check:`: exit 0. Vitest 5,126 passed, 1 todo. `test:uat` 88 passed, 0 failed, 12 todo (known)
- This page: `l6-1-pay` passes on three devices, and `l6-1-look` found one fault on all three: "Message us" stuck out by 3 pixels at 320 px with text at 200%. After one CSS line for it: `l6-1-look` again, all passed (android-small 28, iphone 27, desktop 26). `l6-1-pay` was not repeated after that line; vitest was, on the final code, with the same result
- The page's own script: 8,345 bytes, 224 more
- L3-3 was not run again: no file of the checkout changed in this round

## Checked before fix round 1

Page code at commit 64c4a1c; after it only notes and pictures.

- Build with the page closed: only `build.json` differs from the build before this task
- Vitest 4,739 passed, 1 todo. `check:` scope, deps, pii, seo, urls, csp, content, ui: exit 0. `test:uat` 88 passed, 0 failed, 12 todo (known)
- In a copy with the three patches: this page on android-small 77 of 77, iphone 76 and desktop 67 passed, 1 and 10 skipped (touch or Chromium only)
- In the same copy the page switched on: the real build and its checks pass, and the unit tests for pages, addresses, headers and policies
- L3-3 with the moved code: android-small 130 and desktop 130 of 130; iphone 130 passed (run alone, because its first start timed out while other runs were building)

## Lesson for the lead

- Concept: "ask the server before each payment" sounds like one rule, but a QR code is never tapped, and a phone may not open an app after a slow answer. The rule needed a number (one minute) and an end (ten minutes)
- What to check: for each way to pay, ask what happens if nobody touches the page any more
- Mistakes: the first version moved the buttons by 12 pixels while it checked. I could not see it in the pictures; the test that compares all places before and after found it. And I had put the whole page into the built HTML, which failed at once, because the tap guard needs a browser

## Observation

kind: check-caught
skill/agent: tk-frontend
what happened: the size of the checkout's script grew by 14 bytes through a page that is switched off, with the same code
what should change: a size limit should leave some room, or measure before packing
evidence: `mount` of the two builds, 47,093 bytes each before gzip
