# breaker: API-1 (2026-12-23) · model claude-sonnet-5-6 (the brief asked for Opus) · seed API-1

Code under test: `b596f9b`. No page uses the module, so there are no browser specs and the wildcard personas,
devices and networks could only shape which paths I tried.

Rounds: core (the module's own tests, then the whole suite), edge, attack, wildcard `regression` (careful
buyer, iPhone 390x844, Fast 3G), wildcard `flows` (bulk buyer, 25 pieces, custom colour, Android 360x800,
Slow 3G).

## Findings

| # | Sev | Finding | Steps | Expected (source) | Actual | Proof | Test added |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B1 | Minor | A phone pasted with invisible direction marks is not tidied | `createOrder` with phone `\u202a+91 XXXXX XXXXX\u202c` (also `\u200e`, `\u200b`, `\u2066`). `tidyRef` shares the gap for marks inside the text (read, not run) | R-36, "Hidden characters are removed, not refused" (LLD-05 §4a rule 1, written for text fields; rule 4 lists only +91, 0, spaces, hyphens) | Sent as typed, so the server's phone rule would refuse a number that looks right | `node --test tests/uat/api1-breaker.test.mjs` | yes, `todo` "B1" |
| B2 | Minor | The WhatsApp fallback drops colour, initials, size, gift wrap and offer code | `orderMessage` for two lines of one product in two colours, with gift wrap | LLD-04 §4 Failure: "Send this order on WhatsApp (pre-filled order text)" | Two identical lines "1 x Sample keychain" and a total that the owner cannot rebuild. Follows ruling 15 and LLD-05 §6, so it is a choice for the lead. A page can put the choice into `name` | run with `vite-node` | no (ruled behaviour) |
| N1 | Nit | Callers that break the types get odd results | `requestMessage` with `neededBy` holding a newline; `orderMessage` with `total` `undefined` or `NaN`; `logEvent(name, null)` | "a line break in a name makes no new line" (`whatsapp.test.ts`); "Never throws" (`api-events.ts`) | `neededBy` makes its own "Total shown" line and is not capped (5,000 characters give a 5,112 message); `undefined` throws, `NaN` prints "₹NaN"; `logEvent` throws | run | no |
| N2 | Nit | `savedNothing` trusts a field error that comes before the key lookup | Send, no reply (order saved), edit a field to a bad value, send | LLD-04 §4a: forget the send time only after "a refusal that proves nothing was saved" | By LLD-06 §2, step 4 (fields) runs before step 7 (known key), so this refusal proves nothing. The 3-day pay clock restarts on the phone. The code follows LLD-04; the sentence there needs the fix | read, not run: the server is not built | no |

Result: 0 Blocker, 0 Major, 2 Minor, 2 Nit

## For the pages and the lead (not findings against this task)

- A `request.create` or `review.create` reply with fewer upload tokens than `photoCount` passes (an empty
  list was run). L4-1 and L5-2 should compare the two before saying the photos are sent.
- The client does not compare `data.total` with `clientTotals.total`; a reply with total 1 passes. The
  contract does not ask for it. The server is what keeps them equal.
- A 307 reply is followed to another address with the whole body (run between two local ports). Only the
  script can send one. I did not check what the site's CSP does with it in a browser.

## What held

- Never "saved" for: an HTML page with status 200, a half reply, a reply twice in one body, redirect loops
  (302 and 307), junk or 30 MB replies, very deep JSON, `ok: "true"`, `__proto__` or `constructor` as data,
  another action's reply where the fields differ, a total that is text or `1e400`, an impossible time, a
  `javascript:` or `user@host` tracking link.
- A reply that drips or stalls ends as `TIMEOUT`: 32 s for an order, 28 s for a lookup, as in LLD-05 §5.
  Every retry sent the same bytes.
- Payloads that cannot be built (no customer, a cycle, a BigInt) send nothing and give `OFFLINE`, no throw.
- 100,000 keys, all different.
- Event queue with rubbish, blocked or full storage: no throw, at most 20 sent, no phone or email, no
  console line.
- WhatsApp: the worst request I generated is 1,492 characters.
- Vite build of the module: `PUBLIC_API_URL` and `PUBLIC_BUILD_ID` are replaced, and without them the
  address is empty and the build ID `dev`. 4,228 bytes gzipped without the site config, 4,717 with it.
- `npm test` passes (unit 1,312 and 2 skipped after a build; uat 67 and 10 todo, before my file). Build and
  `check:scope`, `deps`, `pii`, `csp`, `content`, `urls`, `seo` pass. No page imports the module.

## Not covered

- Whether a browser may read Google's reply (CORS), real Google response times, any real browser or phone,
  `sendBeacon` in a browser.
- Whether WhatsApp takes a long link (a Marathi order of 1,415 characters gave a 9,941 character link).
- Playwright: no page changed. The server side: not built.
- Opus: this run was Sonnet, and the brief asked for an Opus tester.
