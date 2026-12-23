# Rulings: API-1, the client for the order script

| # | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- |
| 1 | The address comes from `PUBLIC_API_URL` (LLD-05 §9), read in `src/lib/api-send.ts`, not from `SITE`. `SITE.orderWebhookUrl` is never used | That is the v1 script, which must not get v2 messages (R-59). A new field in `SITE` would also change the built checkout script now | One line |
| 2 | Three files: `api-send.ts` (one message), `api-events.ts` (queue), `api-guards.ts` (checks). Pages import `api.ts` and `whatsapp.ts`; a page that only notes events can import `api-events.ts` (1.5 KB gzipped) | The filter page needs no checks | Move code |
| 3 | `newKey()` gives `null` when the browser has no safe random source. An order with `null` is not sent and gives `OFFLINE` | "Fails closed". The page then shows Retry and WhatsApp | One code |
| 4 | An address that is empty gives `OFFLINE` with `retryable: true`, at once | The type says only `HONEYPOT` is false | None |
| 5 | `{ ok: true, data: {} }` is always `HONEYPOT`, also for actions whose reply has one field. The acceptance line "one field missing gives `BAD_REPLY`" cannot hold there | LLD-05 §2 and §5 define it by the empty `data`. `serverTime` must still be right | None |
| 6 | Only the listed fields come back from a check; others are dropped, not just ignored | A page cannot use a payee from a reply (R-05) | None |
| 7 | A code that is not for the action, or a `retryable` that does not fit the code, is `BAD_REPLY` | LLD-05 §4 | A server mistake shows as "no usable reply" |
| 8 | A message may hold tags: 1 to 200 characters of any text. The contract's own check refuses `<` in what the server sends | R-34 asks that it comes back as the same plain text | None |
| 9 | The client tidies a phone and a reference only when the result has the right shape. Anything else goes as typed | The example "not a reference at all" sends `hello` unchanged | None |
| 10 | The client does not check fields before sending; that is the form's job (L3-1, L4-1, L5-1) | There is no result code for "not sent, field wrong", and the examples send bad fields | A small helper later |
| 11 | `savedNothing(result)` tells the page when it may forget the first send time (LLD-04 §4a) | The rule is easy to get wrong and pays out on the pay screen | One function |
| 12 | An event keeps its build ID in the queue; it is left out of the message when it is the build that sends | Matches the examples | None |
| 13 | Events wait when a call had no usable reply | "After the next reply" | None |
| 14 | WhatsApp text says "I did not get a confirmation", not "it failed" | After a timeout the order may be saved; the owner must look before making a second one | Text only |
| 15 | The WhatsApp message has no phone, address, email or engraved text | LLD-05 §6 lists the parts | A few lines |
| 16 | Size 4.27 KB gzipped (4,372 bytes) with checks, events and WhatsApp; the aim was 4 KB. Not squeezed further | The rest are the patterns of the contract; looser ones would let more through | 276 bytes |
