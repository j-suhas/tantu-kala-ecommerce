# Handoff: API-1, the client for the order script

Branch `task/API-1-client`. Import from `src/lib/api.ts` and `src/lib/whatsapp.ts`. No page uses them yet, and
the built site is the same as before, file for file.

## What the pages call, in this order

**Placing an order (L3-1, L3-3)**

1. On entering the details step: **one** `newKey()` per checkout, saved in `sessionStorage` before anything is
   sent. A second key for the same checkout can make a second order. `null` means the browser cannot make one:
   show WhatsApp.
2. Before the first `createOrder` with this key, save the phone's time and the payload next to the key.
3. `const r = await createOrder(payload, key, { hp: hiddenField.value })`. This can take 32 seconds; show that
   it is working and keep the button off. It never throws.
4. `r.ok`: copy `ref`, `total`, `claimToken` and the first send time to the last-order record, drop the key, clear
   the bag, and show the screen for `r.data.status` (LLD-04 §4a). **ok does not mean "show payment"**: the order
   can be paid, cancelled or expired. Only `Placed` shows payment, of `r.data.total`.
5. Not `r.ok`: show no payment details. **Keep the key**, also when the customer edits the form.
   `savedNothing(r)` true (`PRICE_CHANGED`, `UNAVAILABLE`, `QUOTE_REQUIRED`, `RATE_LIMITED`): forget the first send
   time; the next send starts it again. It stays after every `INVALID_FIELD`, because the server checks the
   fields before it looks up the key, so an earlier order can exist.
6. `error.retryable` true (`OFFLINE`, `TIMEOUT`, `BAD_REPLY`, `RATE_LIMITED`, and `SERVER` when it says so): Retry and
   WhatsApp. **Retry sends the saved payload**, not one built again from the form or the bag: with one changed
   character the server answers "same key, other message". WhatsApp only: `HONEYPOT`, `SERVER` with
   `retryable: false`, and `INVALID_FIELD` with `field: "key"`. Any other `INVALID_FIELD`: a message at the field.
7. After `PRICE_CHANGED` show `error.detail.totals` and wait for a new press.

**I've paid:** `claimPaid({ ref, claimToken })`. `Placed` in the reply counts as "could not save"; `Expired`
and `Cancelled` get their own text and no thank-you.
**Status:** `orderStatus({ ref, phone })`, as typed. **Pay link:** `payInfo({ ref, payToken })`, amount only.
**Request or review:** `createRequest` / `createReview` with a key, then `uploadPhoto` for each token, one by one.
First compare the number of tokens with the number of photos. A photo answered `NOT_FOUND` goes to WhatsApp, without Retry.
**Campaign:** `campaignRemaining({ campaignId })`; leave the line out on any error.
**Events:** `logEvent('place_failed', { action: 'order.create', code })`. The path is added by itself. Sending is automatic.
**WhatsApp:** `whatsappLink(orderMessage({ items, total, name, city, key }))`, or `requestMessage(...)`. Each item is
`{ name, qty, choices }`; `choices` is one text such as "Red, AB", never a phone, address or email.

A server `message` is plain text: `textContent` or a JSX child, never HTML. Send only the fields of the type: a
bag line also has a name and a price, which do not belong in `items`.

## Measured (23 Dec, this laptop)

- After fix round 1. Unit: 1,366 pass, 2 skipped. `npm run test:uat`: 71 pass, 0 fail, 10 marked "todo" from before.
- 48 limits, codes and characters of the reply check broken one at a time: a test failed for each.
- Size, minified and gzipped: 4,428 bytes for everything, 3,591 without WhatsApp. Aim was 4 KB (ruling 16).
- Build, types of the new files and all eight checks pass.

## Not verified

- **Whether a browser may read Google's reply (CORS).** That is the F-6 spike. The tests use Node, which has no
  such rule. If browsers refuse, every call gives `OFFLINE`, although the order is saved.
- How long Google takes, so whether 15 seconds is enough. A phone or a real browser, `sendBeacon` in one.
- Whether WhatsApp takes 1,499 characters of Marathi: the link is then about 13,000 characters long.
- `sendBeacon` always sends Google's cookies, unlike `fetch` here. Only events go that way.

## For the lead

- `PUBLIC_API_URL` and `PUBLIC_BUILD_ID` must be set in the build; the `.env` files are owner-only. Without the
  address nothing is sent and every page shows WhatsApp.
- `later`: nothing turns script errors into `client_error` events yet. The form checks of LLD-05 §4a have no
  shared helper yet. The checkout page still uses `src/lib/order.ts`.

- Tailwind reads comments too: the word for "cannot be seen" in one of mine added an unused CSS class to every
  page. A comparison of `dist` before and after showed it.

## Lesson for the lead

**Concept:** "No answer" is not "it failed". The order may be saved, so the page keeps the key, shows no payment
details and sends the same bytes again.
**What to check:** on every screen that uses this module, payment shows only after `ok: true` with status `Placed`.
**Mistakes made:** commit `2f6fa41` went in with one red test. My check script ended in `grep`, whose success hid
the failed test run. The next commit repairs the test, and the script now stops on a failure (`set -eo pipefail`).
The test itself was weak: it hit the "1 more item" case only by luck of the text length.

### Observation
kind: check-caught
skill/agent: tk-data
what happened: a check script piped `npx vitest run` into `grep`; the pipe gave 0 although one test failed, so `&& git commit` went on.
what should change: start any script that guards a commit with `set -eo pipefail`.
evidence: commit `2f6fa41`; `tests/unit/whatsapp.test.ts`, "one left out is 1 more item"
