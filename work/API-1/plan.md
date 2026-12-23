# Plan: API-1, API client
Brief: `work/API-1/brief.md`   Agent: tk-data   Model: Opus   Tests first in every step.

## Step 1: keys and envelope
Files: `src/lib/api.ts`, `tests/unit/api-envelope.test.ts`
Change: `newKey()`, the request envelope, one `send()` with fetch options, timeout and the four no-reply codes.
Verify: `npx vitest run tests/unit/api-envelope.test.ts`

## Step 2: reply checks
Files: `src/lib/api-guards.ts`, `tests/unit/api-guards.test.ts`
Change: one check per action against the field rules of LLD-05 §3 and §4a. The test takes each valid example, breaks one field at a time by a loop, and expects `BAD_REPLY`.
Verify: that test file

## Step 3: actions and retries
Files: `src/lib/api.ts`, `tests/unit/api-actions.test.ts`
Change: one function per action, the retry table, same key and same body.
Verify: that test file, with fake timers

## Step 4: events
Files: `src/lib/api.ts` or `src/lib/events.ts`, `tests/unit/api-events.test.ts`
Change: the queue, sending after the next reply and with `sendBeacon` when the page is hidden.
Verify: that test file

## Step 5: WhatsApp
Files: `src/lib/whatsapp.ts`, `tests/unit/whatsapp.test.ts`
Change: message for an order and for a request, the length limit, the short key.
Verify: that test file

## Step 6: a real network
Files: `tests/uat/api-client.test.mjs`
Change: the module against a small `node:http` server on 127.0.0.1 that follows the redirect Google makes, answers late, closes the line, sends HTML, or answers twice.
Verify: `npm run test:uat`

## Done when
- The acceptance list holds; `npm run build`, `npm test` and every `check:*` pass; size reported in the handoff. Committed with `handoff.md` and `rulings.md`. Not pushed.

Approved: lead, 23 Dec 2026
