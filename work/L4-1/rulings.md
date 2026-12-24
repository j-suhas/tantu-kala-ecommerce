# Rulings: L4-1 part A

Each one: what, why, cost if wrong. The lead confirms the ones marked **confirm**.

1. **confirm** The switch `REQUESTS_OPEN` stands in `src/components/request/open.ts`, not in `src/config/requests.mjs`. The write guard refused that file for my role. Cost: one patch by the lead (handoff).
2. Address `/custom-order/`. `urls.ts` has none for it; LLD-01 names this one. Cost: one constant and the file's route.
3. The form is started from `src/scripts/site.ts` behind the switch. A script inside the page's own component lands in the build even when the page is not built, and then `dist/` was no longer the same. Cost: none seen.
4. The page has the shop's header and footer and may be found by search engines. It holds nothing personal. Cost: one `noindex`.
5. Confirmed, then changed in round 1. The title is "We do not know if your request arrived" for no answer and for every fault of the server. A fault can come after an earlier try was saved, and no `SERVER` answer proves the opposite. "We got no answer" would be untrue after a fault, so those words went. The mockup's "We could not send" is not used any more. Cost: one line of text.
6. **confirm** Added to the mockup: "Change what you wrote", "Send it as a new request", "Clear this page", "Not loading? Send it on WhatsApp", and the sent words on the failure screen. Without them a person is stuck or cannot see what a retry sends. Cost: remove a link.
7. What was typed is not kept before "Send request". Name and phone would otherwise stay on a shared phone. Cost: a reload before sending loses the text.
8. From "Send request" until the request is saved, the message (with name, phone, email) and its key are kept in this tab only (`sessionStorage`, `tk_request_v1`). They also stay on the screens "limit", "refused" and "known". They go when the page is cleared, a field is emptied or the tab is closed, and when the page opens and the first try is over 24 hours old (round 2). After "saved" only the number and the photo counts stay, until the end screen. Photos and upload tokens are never stored. Cost: after a reload photos can go to WhatsApp only.
9. A copied tab that sends the same message gives one request. A copied tab with other words is told "We may already have your first request" and never sees the other request's number. Two tabs filled in by hand are two requests. Cost: a rare double request that the owner sees.
10. Too many photos for one day: the request stays saved, the other photos are not tried, each has Retry and WhatsApp (state 7, not state 10). Cost: text only.
11. The hour for photos counts from the first try with this key, also after "Retry" and a reload. If that first try never arrived, the page offers less than the server gives. Cost: such a photo goes to WhatsApp.
12. Fewer upload tokens than photos: the photos without one go to WhatsApp only (R-38). Cost: none.
13. "Send request" waits while photos are made ready, and says so. Otherwise a tap would send the words without the photo. Cost: seconds of waiting.
14. Enter goes to the next field; only the button sends. Cost: one habit less on a computer.
15. A day in the past, or typed halfway, is refused with a message. "Today" is the day in India. Cost: none.
16. Phone, email and the full key are never in a WhatsApp text or an address. WhatsApp shows the number anyway. Cost: the owner has no email there.
17. EXIF, XMP, IPTC and comments are also cut from the new JPEG. Browsers do not promise that they write none. Cost: about 20 lines.
18. Files over 60 MB count as too large and are not opened. Reading them can close the browser on a small phone. Cost: a very large PNG goes to WhatsApp.
19. Quality steps: 1,600 px at 0.8, 0.65, 0.5, then 1,200 px at 0.6 and 900 px at 0.6. No made-up picture stayed too large, so the test for that message enlarges the output itself. Cost: none.
20. Shrinking uses "medium" smoothing. "High" doubled the freeze on a slowed browser. Cost: slightly softer photos.
21. While a button or link is pressed, leaving a field adds no error line. The line moved the button away from the finger and the tap was lost. The error comes at "Send request". Cost: none.
22. After a reload the page says "We know that 1 of 3 photos arrived", not "We have 1 of 3". The answer for one more may have been lost. Cost: text only.
23. A filled hidden field gives the "cannot take this" screen with WhatsApp and "Change what you wrote", which starts with an empty field. Cost: a robot learns that it was refused.
24. The browser tests stay in `work/L4-1/e2e-proposed/` with their own config, because they need a build with the switch open. Cost: they do not run in CI until the lead moves them.
25. **confirm** The form's script is 19.4 KB gzipped, over the 15 KB of the brief: 12.9 KB is the form with the shared order client and the field checks, 6.6 KB is Preact and small shared parts, which the shop's filter and the checkout use too. It loads only on this page. Cost: to get under 15 KB the form has to be written without Preact.
26. The page component is loaded only when the switch is open. An ordinary import left an unused stylesheet in the closed build. Cost: none seen.
27. The browser suite ran with one slot. Its large-photo test measures time, and three runs side by side would disturb it. Cost: about ten minutes.

## Fix round 1 (attack tester)

28. A photo without a clear answer: "We do not know if this photo arrived", and Retry sends the same bytes with the same token. "Did not go through" stays for photos that were never tried, or that met the limit of the day. Cost: text only.
29. A damaged photo: the page refuses a JPEG without an end mark behind the start of the picture, and any file that `decode()` refuses (iPhone). The mark inside a small preview picture does not count. A JPEG with a hole in the middle, or a cut-off PNG in Chromium, still passes. Cost: the rare good photo without an end mark goes to WhatsApp.
30. When a photo fails after more than 20 seconds, the others are not tried by themselves. Each keeps its own Retry. One upload can take 62 seconds, so that is the longest wait for a way out. A photo that fails quickly does not stop the others. Cost: a tap for each photo after a slow fault.
31. Who empties a field after a try removes the whole request from this tab's memory. The open page still knows the key, so a resend there is the same request. After a reload it is a new one. Cost: a possible second request, which the owner sees.
32. "Clear this page" is one button on the failure screen, always there, without a question. Cost: a wrong tap loses the text.
33. Two taps at the same place (24 px) within half a second count as one, for every button and link of the form. The keyboard is not affected. Cost: none seen.
34. Terms and Privacy open in a new tab and say so to screen readers. The checkout opens them in the same tab today. Cost: none.
35. When the browser stores nothing: "Keep this page open. This browser forgets your request when you reload or leave." It stands on the failure screen and the photo screen. Cost: none.
36. "Getting photo 1 ready" gets 50 ms on the screen before the photo is drawn. A 108-megapixel photo still stops the page for seconds. Cost: 50 ms for each photo.
37. The page has its own small storage code. `slot` of `lib/bag` brought the whole cart along, and without it the script did not grow in this round. Cost: ten lines more.

## Fix round 3 (device tester and code reviewer)

38. The page measures the header each time it draws and gives that height to everything it scrolls to. A notice higher than half the screen is put at the top, so its first line shows. Cost: none seen.
39. The link in the list of mistakes puts the field at the top, under the header, not in the middle. In the middle of an 800 px screen the message under the field would end below the place where the phone keyboard starts. Cost: one word in the code.
40. The last screen says "This is not an order yet. We reply on WhatsApp with whether we can make it, and the price." "Nothing to pay now" and the marker for the reply time went. Cost: text only.
41. "Change what you wrote" and "Clear this page" put the focus on the first field. On a phone the keyboard may open. Cost: one tap to close it.
42. A photo that meets a fault goes once more by itself after 5 seconds. The page waits at most 60 seconds from the first try, also when the second one hangs. That second one may still arrive; Retry is safe then. Cost: 5 seconds more before Retry shows.
43. Without the address of the order script the page says "We cannot take this on the site just now" and offers WhatsApp, as nothing can have been sent. Cost: none.
