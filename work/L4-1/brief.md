# Task brief: L4-1, custom order request

- Requirements: REQ-1, REQ-2, REQ-4 (REQUIREMENTS.md); LLD-05 (client), LLD-06 §3 (`request.create`, `request.uploadPhoto`)
- Release: launch   Risk: high (customer data, uploads)
- Mockup (approved, DES-R3): `docs/design/mockups/custom-order.html`, ten states and the build notes under them

Two parts, so that nobody waits for the script files:

| Part | Branch | Who | What |
| --- | --- | --- | --- |
| A | `task/L4-1-a-page` | tk-frontend, Opus | The page, the photo work in the browser, sending, all ten states, against the contract and a pretend server |
| B | `task/L4-1-b-script` | tk-apps-script, Opus | `request.create` and `request.uploadPhoto` in the script, Requests and Uploads tabs, Drive, owner email. After OPS-MENU part A |

## Decisions quoted

> D-04: a custom request is a quote request; no price and no payment on the page.
> D-07: a quote is valid for 10 days. D-66 B-2: minimal owner emails.
> ADR-003: photos go to Google Drive through the script.

## Part A, what to build

1. One value in a new file, `src/config/requests.mjs`: `REQUESTS_OPEN = false`. While it is false there is no page, link or sitemap entry, and the built site is the same as before. The lead opens it when part B runs.
2. The page at the address `urls.ts` has for it (if it has none: `/custom-order/`, and say so), in the layout of the site, built from the mockup and its build notes. Reuse fields, notices, spinner and texts of the checkout style where they fit; do not change files of `src/components/checkout/`.
3. The form: description, photos, quantity, occasion, needed by, budget, name, phone, email. Limits are those of `request.create` in `tests/contracts/contract.json`. Name and phone through `src/lib/form-checks.ts`. A counter near the 1,000-character limit.
4. Photos: at most 5. Each is read, turned the right way up, made smaller (longest side 1,600 px) and saved again as JPEG, one after the other to spare memory, until it fits the contract's size; if it never fits, the mockup's message. Nothing of the original file leaves the phone: no EXIF, no file name. A preview may not need a new host or `blob:` in the security headers.
5. Sending: `createRequest` first, then `uploadPhoto` one at a time, with the client of `src/lib/api.ts`. The key and the exact message are kept for a repeat, as in the checkout, so a retry or a reload never makes a second request. A photo that failed can be sent again alone. After an hour only WhatsApp is offered for it.
6. What is kept on the phone: as little as the repeat needs, in this tab only, and gone after success. Photos are never stored. After a reload in the middle the page says what is known and what is not.
7. Texts as in the mockup, true in every state: "saved" only after the server said so.

## Threats, each with a test

R-10, R-14 (the answer "too many" leads to state 10), R-25, R-37 and R-40 (browser half: only re-encoded JPEG leaves the phone, no EXIF), R-38 (one token for each photo), R-53 (no new host).

## Acceptance

- [ ] All ten states of the mockup reachable in the browser tests, at 320 to 1280 px, also with text twice as large, no sideways scroll, targets at least 44 px.
- [ ] A photo with GPS data and turned by EXIF arrives upright and without EXIF; a 12-megapixel photo on a slow phone does not freeze the page for seconds without a sign of work; a text file named `.jpg`, a HEIC and an empty file give the "cannot read" line and the others stay.
- [ ] Offline before, between and after the two calls; double tap; reload; Back; two tabs: one request, no photo twice, no false "saved".
- [ ] Focus and spoken status for errors, each photo and success. No JavaScript: the WhatsApp way.
- [ ] Script of the page at most 15 KB gzipped, or the reason.
- [ ] With the switch false, `dist/` is the same as before.
- [ ] `design-gates` in `work/L4-1/gates.md`, parity table against the mockup, screenshots of the states at 360 px.

## Not to touch

`apps-script/`, `src/components/checkout/`, `src/lib/`, `src/config/site.mjs`, `SiteHeader`, `public/_headers`, product data. A change needed there goes in the handoff as a patch. No new npm package.

## Review

tk-test-breaker (Opus), tk-test-device and tk-test-look (Sonnet), tk-security and tk-reviewer (Opus).
