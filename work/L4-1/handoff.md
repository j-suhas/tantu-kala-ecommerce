# Handoff: L4-1 part A, custom order request page

- Branch: `task/L4-1-a-page`, not pushed. Status: done against a pretend server. The switch is closed.
- Part B is in PR 108 without the page half, so this branch is the only home of the page files.

## Done

- `/custom-order/`: form, up to 5 photos, sending, all ten states of the mockup. Built only while `REQUESTS_OPEN` is true; while it is false every "Custom orders" link leads to `/contact/#custom` as before.
- Photos are drawn new on the phone: upright, longest side 1,600 px, JPEG, at most 409,600 bytes, no EXIF, no file name.
- Words first, photos one by one, each with its own token. A retry, reload, double tap or copied tab gives one request.

## Part B must

1. Look up the key before it checks the daily limit. The page takes "too many" as "nothing was saved". It takes no fault (`SERVER`) that way.
2. Same key and same message: the same request number and the same upload tokens again.
3. Same key and another message: `INVALID_FIELD` with `field: "key"`, never the first request's number.
4. Give exactly `photoCount` tokens, in the order of `index`. Each one works for one photo of one request.
5. Take the same photo again with `ok` and without a second file, because an answer can get lost.
6. Answer `NOT_FOUND`, not retryable, for a wrong token or after one hour.
7. Check by itself that a photo is a JPEG without EXIF and at most 409,600 bytes. The page's work can be bypassed.
8. Answer a filled hidden field with `ok` and empty data, as it does now. The client turns that into an error, and the page shows WhatsApp and "Change what you wrote" (tested with the same answer).

## Patches for the lead (outside my write scope)

1. New file `src/config/requests.mjs`:
   ```js
   /** true only when the order script takes requests and photos (L4-1 part B). */
   export const REQUESTS_OPEN = false;
   ```
   and in `src/components/request/open.ts` replace the constant by `import { REQUESTS_OPEN } from '../../config/requests.mjs'; export { REQUESTS_OPEN };`. The test build already looks for the value in both files.
2. When it opens: `customOrder()` in `src/lib/urls.ts` and `/custom-order/` in the URL registry.
3. `/privacy/`, together with opening:
   - What we collect: "For a custom request: what you would like made, your name and phone number, and the quantity, occasion, date, budget, email and photos if you add them."
   - Where it goes: "Photos of a custom request are kept in a private Google Drive folder. Each photo is saved again on your phone before it is sent, which removes the location and camera details in it."
   - On your device: "While a custom request has no answer from us, what you typed is kept in this browser tab, so that it can be sent again. "Clear this page" removes it. When the request is saved, only its number and the count of its photos stay, until you finish. Photos are not kept."
   - Keeping and deleting: name the photos too. The form promises "Ask us and we delete your details and photos."
4. `requestMessage` in `src/lib/whatsapp.ts`: let the caller choose the first line. The page cuts it off now.
5. The browser tests need a build with the switch open. Move them to `tests/e2e/` and `CI_SPECS` once it is open for good.

## Owner guide

How to open the form, where requests and photos arrive, how to delete a request with its photos, and `[OWNER: how soon we reply]`.

## Checked

- Switch closed: build passes, 42 pages. Against the build before this task only the build number and time differ.
- Unit tests: 3,528 passed, 1 failed, 1 todo. The failure (`guards-via-link`, `check-pii`) ran into its 60-second limit while a build ran beside it; alone all 4 pass.
- `test:uat`: 88 passed, 12 todo, 0 failed. `check:scope`, `deps`, `pii`, `seo`, `urls`, `csp`, `content`, `ui` pass. `check:ui` reports three inputs without a label in `RequestApp.tsx`; all three have one (`for` or a surrounding `label`), which the tool does not see.
- Browser, one worker, Android 360, iPhone (WebKit), desktop: 158 of 159 passed. The desktop test for a 12-megapixel photo had a freeze of 3,174 ms against its limit of 3,000. Repeated alone it passed 5 of 5, with 1,458 to 2,536 ms, in a browser slowed six times.
- Screenshots: `work/L4-1/screens/` (360 px, 1280 px, 320 px with text at 200%).

## Checked after fix round 1

- Script of the form: 19,209 bytes gzipped (19,420 before).
- Own suite: 62 of 62 on Android 360, iPhone (WebKit) and desktop, side by side on slots 29, 33 and 34. After "Clear this page" moved to its own line only the screens and the tests of this round ran again.
- The tester's suite passes: Android 25, desktop 25, iPhone 21. Run alone: very large pictures on iPhone (1), 30 random walks on desktop (1). Before the last small fixes 60 walks passed on all three.
- One tester's test changed: "Terms and Back" waited for the same tab. The Terms now open in a new one.
- 12-megapixel photo, three times on each device, alone: longest freeze 769 to 2,599 ms. With three suites side by side it once reached 3,135 ms, over its limit of 3,000.
- Closed build passes, with no page, script or style of the form in it. It was not compared with a build of release/launch.
- Vitest 3,824 passed, 1 todo. `test:uat` 88 passed, 12 todo. All eight `check:*` pass.

## Not checked

Real phones, a real HEIC photo, TalkBack and VoiceOver, the browsers inside WhatsApp and Instagram, whether a password manager fills the hidden field, and the real order script. Contrast was not measured again. Prettier reports 9 of the new files; it is no gate in this repo's checks that I ran, and I left them.

## Later

- Drawing photos in a worker would take the freeze off the page. It needs a check of the security headers first.

## Lesson for the lead

- Concept: "the element has the focus" is not "the person sees it". On iPhone's engine the sending text had the focus but stood outside the screen, because smooth scrolling was cut off by the next redraw. Only a test that asks "is it in view?" found it.
- What to check: compare the closed build again at the end, not only at the start. It was the same after step 1, and a stylesheet had slipped in by the last step.
- Mistakes: my first large-photo test measured the test tool's own work, not the page's. I also started a second browser run on a port that my first run still held.
