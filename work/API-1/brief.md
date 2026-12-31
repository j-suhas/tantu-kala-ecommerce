# Task brief: API-1, the client that talks to the order script

- Source: LAUNCH-SPRINT wave 2; CHK-8, NFR-3, NFR-4; decisions D-26 (WhatsApp fallback), D-30 (readable replies)
- Role: tk-data on Opus (all files are in `src/lib/`)   Release: R2   Risk: high (orders, personal data)
- Branch: `task/API-1-client`   PR base: `release/launch`
- Depends on: CTR-1 merged. Does not need F-5.

## Why

Today the page sends an order and cannot read the answer, so a customer may pay for an order that was never saved. This module gives every page one safe way to send, read the answer, try again without making a second order, and fall back to WhatsApp.

## What to produce

1. `src/lib/api.ts`: one function per action the browser uses (`createOrder`, `claimPaid`, `orderStatus`, `payInfo`, `createRequest`, `uploadPhoto`, `createReview`, `campaignRemaining`), `newKey()`, and the event queue. Each returns an `ApiResult` and never throws. `site.export` is not here: only the build calls it.
2. `src/lib/api-guards.ts` (or inside `api.ts` if small): hand-written checks of every reply. A reply that fails is `BAD_REPLY`.
3. `src/lib/whatsapp.ts`: the message and link for a failed order or request (LLD-05 §6).
4. Tests that run on the examples in `tests/contracts/`.

The contract is LLD-05 §2 to §8, §10 and §10a, LLD-04 §4a and `src/lib/types.ts`. If something is missing or unclear there, stop and ask the lead; do not add a field.

## Rules

1. The caller passes the script address in, or the module reads it from `SITE`; an empty address gives an `OFFLINE` result and no request.
2. A retry sends the very same bytes: the body is built once per press.
3. Nothing personal in a URL, `console`, `localStorage`, an event or an error. `newKey()` uses `crypto.getRandomValues`; if that is missing it fails closed and the page offers WhatsApp.
4. Message text from a server is returned as plain text. No HTML anywhere in this module.
5. No page, component or script is changed, and `src/lib/order.ts` stays: L3-1 and L3-3 switch the pages over.
6. No new dependency. The module must be small, because it ships to the checkout page: report its size, minified and gzipped (aim for under 4 KB with guards and WhatsApp together).

## Not in this task

- The "Test shop" banner and the check that a preview build never points at the production script (R-43): PB-1, at build time. Replies carry no `ENV` field.
- Photo resizing (L4-1), the pages (L3-1, L3-3, L4-1, L5-1, L5-2, L6-1), the server (F-6).

## Threats to close, each with a test

| Threat | Test |
| --- | --- |
| R-10 | 1,000 keys: all different, 22 characters, right pattern; `Math.random` replaced by a function that throws and it still works. The WhatsApp text holds the first 6 characters of the key and never the whole key |
| R-15 | `RATE_LIMITED` comes back at once, with no automatic retry, so the page can offer WhatsApp |
| R-27 | A server message, a broken reply and a thrown network error that hold a test name and phone: none of it reaches `console`, an event or `localStorage`. An event with an extra field loses that field |
| R-34 | A message with a script tag comes back as the same plain text; `src/lib/api*.ts` and `whatsapp.ts` contain no HTML writing |

## Acceptance

- [ ] Every example in `tests/contracts/` for a browser action: the request the client builds equals the example, and the reply gives the right `ApiResult`.
- [ ] Every reply with one field missing, of the wrong type or breaking its rule gives `BAD_REPLY`, for every action. An unknown extra field is ignored.
- [ ] Timeouts, retry counts and waits are those of LLD-05 §3 and §5, tested with fake timers; each retry has the same key and the same body.
- [ ] An ok reply that fails the check keeps the key (the result tells the caller so); a valid ok reply releases it.
- [ ] `HONEYPOT` on `ok: true` with empty data, no retry.
- [ ] The event queue holds at most 20, drops the oldest, is emptied when sent, and works when storage is blocked.
- [ ] The WhatsApp link stays under 1,500 characters of message with 50 long item names, emoji and Devanagari, and uses the number from config.
- [ ] Build, all tests and every `check:*` pass. The built pages are the same as before.

## Review

tk-security (Opus) and tk-reviewer; tk-test-breaker on Opus against a local server that answers late, twice, broken or not at all.

Needs from the owner: nothing.
