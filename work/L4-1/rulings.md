# Rulings: L4-1 part A

Each one: what, why, cost if wrong. The lead confirms the ones marked **confirm**.

1. **confirm** The switch `REQUESTS_OPEN` stands in `src/components/request/open.ts`, not in `src/config/requests.mjs`. The write guard refused that file for my role. Cost: one patch by the lead (handoff).
2. Address `/custom-order/`. `urls.ts` has none for it; LLD-01 names this one. Cost: one constant and the file's route.
3. The form is started from `src/scripts/site.ts` behind the switch. A script inside the page's own component lands in the build even when the page is not built, and then `dist/` was no longer the same. Cost: none seen.
4. The page has the shop's header and footer and may be found by search engines. It holds nothing personal. Cost: one `noindex`.
5. **confirm** Without an answer the title is "We got no answer, so we do not know if your request arrived". The mockup says "We could not send", which is untrue when only the answer was lost. The mockup's title is used when the server itself reports a fault. Cost: one line of text.
6. **confirm** Added to the mockup: "Change what you wrote", "Send it as a new request", "I have sent it. Clear this page" (only after WhatsApp was opened), "Not loading? Send it on WhatsApp", and the sent words on the failure screen. Without them a person is stuck or cannot see what a retry sends. Cost: remove a link.
7. What was typed is not kept before "Send request". Name and phone would otherwise stay on a shared phone. Cost: a reload before sending loses the text.
8. While there is no answer, the message (with name, phone, email) and its key are kept in this tab only (`sessionStorage`, `tk_request_v1`). After "saved" only the number and the photo counts stay, until the end screen. Photos and upload tokens are never stored. Cost: after a reload photos can go to WhatsApp only.
9. A copied tab that sends the same message gives one request. A copied tab with other words is told "We may already have your first request" and never sees the other request's number. Two tabs filled in by hand are two requests. Cost: a rare double request that the owner sees.
10. Too many photos for one day: the request stays saved, the other photos are not tried, each has Retry and WhatsApp (state 7, not state 10). Cost: text only.
11. A photo can be sent again for one hour, counted from the start of the first call, so the page never offers more time than the server gives. Cost: a few seconds less.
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
