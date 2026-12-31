# breaker, L4-1 part A (25 Dec 2026) · model Opus 5.6 · seed L4-1

Rounds: edge and attack charters turned to this page (requests, photos, storage, words, hidden field); wildcard data (dark mode, calm motion, 360 px) and visual (taps everything twice, 1366 px and 360 px); own choice: 60 random walks with a failing server, and pages that Back brings out of the browser's memory.

Covered: `/custom-order/` in a build with the switch open, slot 38, against the pretend server; Chromium and WebKit, one worker.

Not covered: the real order script, Sheet, Drive and email (part B). Real phones: camera from the picker, HEIC, in-app browsers of Instagram and WhatsApp, a tab that Android closes while the camera is open. Fast 3G was not set for wildcard 2. The core money check (this page has no money). The closed build was not compared again. The random walks, the wrong-form replies and Back from memory ran in Chromium only. No Firefox.

| # | Sev | Finding | Steps | Expected (source) | Actual | Where | Test |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Major | "We could not send your request" while the request is saved | The first message is saved and its answer is lost. The automatic second try gets `SERVER`, retryable | Brief A7: texts "true in every state". LLD-06 §2: a busy lock gives that `SERVER` (step 9), and so does a fault after saving (step 11) | "We could not send your request. Something went wrong on our side." The page treats only an earlier *tap* as unanswered, not the first try inside one call. Retry stays safe: one request | `RequestApp.tsx:211`, `:241` | `breaker-sending` "answer lost after saving" |
| 2 | Minor | The same for a photo | Photo saved, answer lost, second try `SERVER` | As 1 | "1 photo did not go through", "This photo did not go through". Retry repairs it | `RequestApp.tsx:252` on | printed only |
| 3 | Minor | A damaged photo goes out as a white sheet and counts as received | Choose a JPEG of which only the first 5% is there (half downloaded) | The "cannot read" line (brief, acceptance) | White preview, no message, a white JPEG is sent, "1 photo received". WebKit's `decode()` says `EncodingError` and the code drops it; Chromium's says nothing | `photos.ts:78` | `breaker-photos` "a damaged photo" |
| 4 | Minor | "Sending" for about 310 s without a way out | Words saved, then a network that never answers, 5 photos | A way on, or a stop after the first photo that gets no answer | 5 x (30 + 2 + 30) s, no button that works. A reload loses the photos | `RequestApp.tsx:252`, `:345` | `breaker-sending` "a dead network" |
| 5 | Minor | The hour for photos starts again at Retry | Answer lost, Retry after 50 min, a photo fails, wait 15 min | Ruling 11: "counted from the start of the first call" | 65 min after saving, Retry is still offered. The server then refuses the photo and the page sends it to WhatsApp | `RequestApp.tsx:226` | `breaker-sending` "retry 50 minutes" |
| 6 | Minor | Giving up does not remove name, phone and email | No answer, "Change what you wrote", empty every field, reload | Brief A6: "as little as the repeat needs". Ruling 7 names the shared phone | All details come back. The only way to clear them shows after WhatsApp was opened | `RequestApp.tsx:350`, `:369` | `breaker-sending` "giving up" |
| 7 | Minor | A double tap on "Remove" removes two photos | 3 photos, two taps at one place, 140 ms apart | One photo | Two are gone, without a word. The next "Remove" moves under the finger | `RequestApp.tsx:174`, `:489` | `breaker-wild` "Remove twice" |
| 8 | Minor | "Read the Terms" and "Read the Privacy notice" open in the same tab, just above Send | Fill in, add a photo, read the Terms, go Back | Nothing typed is lost | Kept when the browser holds the page in memory (Chromium, checked). Without that memory, words and photo are gone. Whether in-app browsers have it was not checked | `RequestApp.tsx:520` | `breaker-sending` "without the browser memory" |
| 9 | Minor | Storage full or blocked: no warning that a reload forgets the request | Answer lost, reload | A word such as "do not close this page" | An empty form. Whoever types it again makes a second request | `RequestApp.tsx` `send` | printed only |
| 10 | Minor | A 108-megapixel photo freezes the page for 9.7 and 9.9 s | 30 MB JPEG, Chromium slowed 4 times, two runs | Brief: no freeze "for seconds" (written for 12 MP) | 16 s in all. Five of 12 MP: longest freeze 1.5 s. WebKit without a brake: 1.4 s | `photos.ts` `draw` | printed only |
| 11 | Nit | A double tap on "Finish without this photo" also opens WhatsApp | 1366 px, two taps 140 ms apart | One step for one tap | The end screen puts the WhatsApp button under the pointer. Not at 360 px | `RequestApp.tsx:404` | `breaker-wild` "each button" |
| 12 | Nit | "Send it on WhatsApp instead" leaves out a quantity in words, and takes a wrong one | "about 10"; "-5"; "1e5" | What was typed | No line; "Pieces: -5"; "Pieces: 100000" | `request.ts` `formMessage` | printed only |

Result: 0 Blocker, 1 Major, 9 Minor, 2 Nit

## What held

- One request: 60 random walks (371 messages, 59 requests) with lost answers, no network, faults, reloads, Back and changes. Never two for one message, never a false "saved" or "sent", never more photos claimed than arrived.
- 22 replies in a wrong form: none became "sent" or "saved".
- Back from memory: an old page finished again gives the same request and no photo twice; a page left in the middle of the words or a photo goes on and ends truthfully.
- Photos: markers in EXIF, XMP, IPTC, MPF, comment, an APP11 part, the trailer and the file name were in nothing that was sent, also not in the repeat. HTML as `.jpg` and SVG as `.png` are refused. Real SVG, GIF, animated WebP, CMYK, 16 bit, see-through, 1x1 and 20,000 px wide arrive as a new JPEG. Script inside an SVG did not run and nothing outside was fetched. A file changed on disk gives "cannot read". The same photo five times uses five tokens. A 200 MP photo passes and a 900 MP PNG is refused, both without a crash.
- What stays: after the end nothing of the request, only the shop's own `tk_entry` with the landing page. No phone, email, full key or token in the address, console, events or WhatsApp text, and no photo in storage. The first 6 characters of the key are in the WhatsApp text, as designed.
- Words: 55 nasty values in 8 fields and 20,000 random texts. Everything that was let through follows `contract.json`.
- Hidden field filled twice in a row: words and photos stay, WhatsApp is there, and the third try works.
- Junk in the tab memory: 13 kinds, always the form.

## How to run

`TK_UAT_SLOT=38 npx playwright test -c work/L4-1/tests/playwright.config.mjs`. Tests for findings 1, 3, 4, 5, 6, 7, 8 and 11 fail now on purpose. The one for 8 passes only if the links open elsewhere or the words are kept, because the local server switches the browser's memory off.
