# Rulings: CTR-1, API contracts

Every difference from the approved LLDs, and every choice made. "Lead" means the brief had already
decided it. Rows marked **confirm** go further than the brief.

## Money and orders

| # | Ruling | Before | Reason | Cost if wrong |
| --- | --- | --- | --- | --- |
| 1 | `order.create` returns `claimToken`; `order.claimPaid` needs it | ref only | Lead, R-06 | One field |
| 2 | **confirm** `order.payInfo` returns `{ amount }` only | also payee name and UPI ID; the pay-link mockup says they come from the reply | R-05: one source, `SITE.upi`, and the page ignores a payee in a reply. A field nobody may use is a risk. The payee is also a person's name | Two fields back |
| 3 | **confirm** A pay link for an order in `Payment claimed` answers `ALREADY_PAID` | LLD: "must be unpaid" | Paying twice is worse than one WhatsApp message. The claim is not checked yet, so "already paid" can be wrong for someone who tapped "I've paid" too early | One line in the handler |
| 4 | **confirm** A different build ID alone never refuses an order; the server reloads the price list at most once a minute, then compares totals | LLD-05 §4: "totals or build ID" give `PRICE_CHANGED` | Each publish would refuse every open checkout with unchanged prices, and refuse new pages while the server's copy is up to 5 minutes old | One line |
| 5 | The key is looked up before prices are checked | order not stated | A retry after a lost reply must not get "prices changed" for an order we already have | Order of two steps |
| 6 | A repeated message returns the current status, not always `Placed` | "original result" | A late retry must not show the pay screen for a paid order | One line |
| 7 | Same key, other message: `INVALID_FIELD` with `field: "key"`, own message, WhatsApp route | Lead, R-10; the field name is mine | "Check this detail" would send the customer looking for a mistake that isn't there | One text |
| 8 | **confirm** The client keeps its key until a reply is ok, even when the form is edited | not stated | After a timeout we do not know if the first message was saved. A new key could make two orders | Client only |
| 9 | Stock is not checked and not in the price list | LLD-06 §3: qty ≤ stock | `types.ts` calls stock informational, pieces are made to order and the F-5 engine has no such reason | One new reason |
| 10 | An offer code that no longer works gives `PRICE_CHANGED` with `codeStatus`, no code of its own | not stated | The customer confirms the new total either way. All seven F-5 code results fit | One code |
| 11 | Order of refusals: `SERVER`, `INVALID_FIELD`, `UNAVAILABLE`, `QUOTE_REQUIRED`, `PRICE_CHANGED` | not stated | Both sides need one answer when two things are wrong | Reorder |
| 12 | Every personalisation field a product defines must be filled in; at most 5, 60 characters each, 20 when the product sets no maximum | not stated | The combo mockup treats both of its fields as needed. We cannot make a piece from half a choice | L1-3 adds "optional" to the type |
| 13 | A cart has at most 50 lines, a line at most 1,000 pieces | not stated | R-17; 1,000 is the engine's own maximum | Two numbers |
| 14 | `CustomerInfo` has no email | optional email | CHK-6 lists the fields and says no others; the Orders tab has no column | One field |
| 15 | `source` is six named fields instead of free pairs; the browser signals of v1 (user agent, screen, time zone, fill time) are gone | free `Record` | R-27, and LLD-06 B-2 keeps the owner email small | Add fields |

## Codes and replies

| # | Ruling | Before | Reason | Cost if wrong |
| --- | --- | --- | --- | --- |
| 16 | New codes `ALREADY_PAID` and `CLOSED`, for pay links only | none | Lead | Two codes |
| 17 | **confirm** A filled hidden field gets `{ ok: true, data: {} }`; `SPAM` is a Log code and is never sent | `SPAM` was both an error code and "looks like success" | A fake success with a made-up reference could let a real person, whose browser filled the field, pay for an order that does not exist. Empty data fails the client's check and leads to WhatsApp | One reply |
| 18 | No extra code for "ordering is off"; it is `SERVER`, `retryable: false` | not stated | The page does the same thing for both | One code |
| 19 | Bad JSON, unknown action, other version, v1 message, too long: one reply | `INVALID_FIELD` or `SERVER` | R-41 asks for the same error; nothing can be told apart from outside | None |
| 20 | Lookups, reviews and `site.export` give `NOT_FOUND` for a bad shape too | `INVALID_FIELD` possible | R-23, R-30 and the brief ("every refusal is the same"). A review with 501 characters would show the wrong sentence, so the page must check first | One line per action |
| 21 | A v1 message is refused but adds a Log row with action `legacy` | R-59: "writes nothing" | Without a trace nobody would notice old pages at the wrong address. No order row, no personal data | Drop the row |
| 22 | Messages in replies are fixed text; the page prefers its own | "shown as text" | R-27. The texts are a fallback, not approved copy | Texts only |

## Requests, photos, reviews

| # | Ruling | Before | Reason | Cost if wrong |
| --- | --- | --- | --- | --- |
| 23 | **confirm** Review photos use `request.uploadPhoto` with the review's ID; no new action | none | "The same upload rules" in the brief. One handler to secure. Count reviews apart by the `RV-` prefix (R-15) | A second action name |
| 24 | **confirm** `request.create` takes an optional delivery address | no address | The "needs a quote" screen of the cart mockup asks for it so the price can include delivery; without the field L3-4 cannot send it | One optional part, four columns |
| 25 | `description` may be missing for a bulk request with a cart | needed | The same screen has no description field | One rule |
| 26 | Sold-out pieces in a request's cart are accepted | not stated | The owner answers by hand | One check |
| 27 | A used token with another photo, an expired token and a wrong index: `NOT_FOUND`; a bad file with a right token: `INVALID_FIELD` | not stated | The page can say "choose another photo" only in the second case | One code |
| 28 | The Drive folder is made with the first photo | LLD-06 and the brief make it with the request | R-38: 100 requests without photos make 0 folders. "Finish what is missing" on a retry still holds for the rest | One step |
| 29 | `site.export` has no review photos | not stated | R-39 wants them copied into the build. Up to 1.2 MB a review does not fit in one reply. L5-2 needs its own contract edit | L5-2 waits for it |
| 30 | `uploadToken` instead of `token`; replies `requestId`, `reviewId` as `RQ-`/`RV-YYMMDD-XXXX` | `token`; no format | Three kinds of token now exist and a mix-up should not compile | Names |

## Limits, growth, documents

| # | Ruling | Before | Reason | Cost if wrong |
| --- | --- | --- | --- | --- |
| 31 | Keys and tokens are 22 characters of base64url | "random" | 16 bytes, 128 bits. 32 hex characters would trip `check:pii` in every example | One rule |
| 32 | Tokens can be an HMAC with `PAY_TOKEN_SECRET`; without it no order is taken | R-23 stops link making only | A repeat must return the same token; this way none is stored. **F-6 decides**, the contract only needs the shape | F-6 only |
| 33 | Text that starts like a formula is accepted and stored as text, not refused | same | People write "- blue please" | None |
| 34 | Hidden characters are removed, not refused; the two Marathi joiners stay | not stated | R-36, for all text and not only reviews | One pattern |
| 35 | Limits nobody had set: address 300, city, state, budget, occasion and personalisation 60, company 100, message 100,000, photo message 600,000 characters | none | R-17. The two message sizes are not measured on Google's side | One number each |
| 36 | `unitsRemaining` is 0 to 10 or `'plenty'` | a number | Lead, R-21. One field, so the old type use still compiles | One type |
| 37 | `revenueTarget` is removed from `Campaign`, LLD-07 and ARCHITECTURE | optional | R-21; L2-1 already treats it as an error. No other field of Campaign, Collection or Product changed | One line |
| 38 | Events have named fields only | free `props` | R-27 | Add fields |
| 39 | `/pricing.json` also gets `includes`, `personalisation`, `pieces` and `tags` | brief: settings, shipping class, build ID | The server cannot check a combo or an initials field, or fill the OrderItems tab, without them | Four fields |
| 40 | Sheet schema: new columns, a small Uploads tab, `quoteValidUntil` on Orders | LLD-06 §4 | R-09, R-10, R-30, R-38 need them | F-6 |
| 41 | `contract.json` holds the limits for both sides' tests, and a test compares it with the LLD tables and the types | table only | Two agents read one source | One file |

## Process

- The scope hook refused `tests/contracts/legacy.json` ("outside tk-architect's write scope"). The files
  are in `work/CTR-1/`, as the plan says. `src/lib/types.test-d.ts` is outside the scope too, so I did not
  try it.
- A shell command was blocked because it copied F-5's settings file and named `src/config/` next to a
  redirect. I dropped the copy and read the file in memory instead.
- The first change to `src/lib/types.ts` was made by a small script in the session's scratch folder, before
  I knew that the role may not write outside the repository. After the hook said so I kept to `work/CTR-1/`.

## Lead's answers, 23 Dec

- Confirmed: 2, 3, 4, 8, 17, 23, 24. The rest stands as written.
- 3: the page text must also help someone who tapped "I've paid" too early: "We have this order as paid, or we are checking it. Please do not pay again. If you have not paid yet, message us on WhatsApp." It replaces the sentence in LLD-05 §4 for `ALREADY_PAID`.
- 9: every product has an empty `stock` today, so nothing is lost. The note "check stock" for L3-2 in STATE.md is dropped. If Suhas starts to fill in stock, the server needs a rule for it: DEFAULTS row 33.
- 29: L5-2 decides how review photos reach the build and edits this contract first.

## Fix round 1 (security review), 23 Dec

Row numbers are those in `review.md`. "Mine" marks a choice the review left open.

| # | Row | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- | --- |
| 42 | 1 | A claim on `Expired` or `Cancelled` returns that status and stamps `claimedAt`. Mine: only when it is empty or older than `statusAt`, and the digest lists orders with `claimedAt` later than `statusAt`, for 7 days | An order that was claimed first and cancelled by the owner later would otherwise look like a late payment | One condition |
| 43 | 1 | The pay screen closes at 72 hours, also in a tab that stayed open, and has no "I've paid" button either; WhatsApp only | The lead's rule. Someone who paid on day 2 and never tapped reaches a person instead of a button | One button |
| 44 | 1 | A phone clock earlier than the order time counts as more than 3 days | We cannot know the age, and WhatsApp is the safe side | A few customers with a wrong clock pay by WhatsApp |
| 45 | 1 | Page texts are written out in LLD-04 §4a as drafts. They promise to check, not a refund or that the order is still on | A promise about money is for Suhas | Texts only |
| 46 | 1 | Mark paid works from `Expired` and `Cancelled`; expiry takes the lock and touches only `Placed` | Otherwise a late payment cannot be recorded, or a claim at 9:00 is lost | One check |
| 47 | 2 | Items first, Orders row last, flush, release. A repeat makes a full new order; leftover items are ignored and listed by the nightly scan | The key is on the last row, so "key found" means "complete". Finishing a half order needs more code in the lock | A few stray item rows |
| 48 | 3 | Token compared before the counters and the Sheet. Wrong tokens: 30 in 10 minutes for each action, then `RATE_LIMITED` for wrong ones only | Nobody can lock out a customer with the right link. 128 bits need no limit; the count only cuts noise | One number |
| 49 | 3 | Right tokens have no limit of their own, except the daily photo total. Mine | Only a real customer has one. A customer who hammers with it can make the script read the Sheet | Add a count for each reference |
| 50 | 4 | 3 an hour for one phone and 30 (orders) or 20 (requests) an hour for all only mark; 300 orders or 100 requests a day refuse. `check` holds `phone` or `many`. The 30 and 300 are from THREATS, the rest is mine | R-14, R-15 | Numbers |
| 51 | 5 | 5 failed tries in 10 minutes for one reference or one phone hash, shared by `order.status` and `review.create`. Refused tries do not make the wait longer | LLD-06 §2a gives the sums. Longer blocks hurt the customer who mistypes | Two numbers |
| 52 | 5 | A review refused because the order is not delivered or already has one also counts | If it did not, the sixth reply would show that reference and phone match | None |
| 53 | 5 | Accepted: someone who knows a phone can keep its status lookup blocked. Mine | Letting right details through a block would make the block useless against guessing | WhatsApp is on the page |
| 54 | 6 | Log caps: 200 rows a day for refused messages, 1,000 for other messages that save nothing; then counters, one for `legacy`. Mine: the second cap | Failed lookups add rows too, so one cap would leave the same hole | Two numbers |
| 55 | 7 | Personalisation names follow the `slug` rule, 1 to 40 characters. `field` names the part, never the name that was sent | A reply may not repeat what was typed (R-27) | L1-3 must use such names |
| 56 | 8 | Fixed lists `REPLY_FIELDS` and `ERROR_FIELDS` in `tests/contracts/guards.mjs`, next to `replyProblems` | The review asked for the list inside the test; in the shared file F-6 gets the same guard for real replies | Move the list |
| 57 | 10 | The lead's sentence in LLD-05 and the example; the longest message a reply may have goes from 120 to 200 characters | The sentence has more than 120 | One number |
| 58 | 11 | `order.create` adds a customer row, only Mark paid changes one | R-29 | None |
| 59 | 12 | Two size steps, `maxBody.beforeParsing` and the limit of the action; both give the same reply | From outside nothing can be told apart (R-41) | None |
| 60 | 13 | Removed as well: U+115F, U+1160, U+2800 and U+FFA0. A value needs one letter, digit, punctuation mark or symbol, else it is empty. Mine: the four extra ones | They look empty too and are letters or symbols to a pattern | One pattern |
| 61 | 14 | Dates and times must exist, checked in the contract test too; plain text in the Sheet is for F-6 to show on the test Sheet | A fake Sheet cannot show what Google does with "1/2" | F-6 |
| 62 | 15 | Look up the key, fetch and compute without the lock; look up the key again inside it | Two copies of one message can pass the first check | None |
| 63 | token | A secret shorter than 32 characters is refused. Mine: the number | "Short" needed a number; 32 is easy to make in the setup step | One number |

### For the lead: THREATS.md rows whose words no longer fit

I did not change that file.

- **R-05:** "with a mocked reply naming another payee": the reply has no payee field now; the test still holds.
- **R-06:** "A claim on Paid, Shipped, Cancelled or Expired changes nothing": for Cancelled and Expired the
  status stays, `claimedAt` is noted and the owner is told.
- **R-10:** "returns `INVALID_FIELD`": for a review it is `NOT_FOUND`.
- **R-13:** "replies as if fine": the reply is `ok: true` with empty `data`, and the page leads to WhatsApp.
- **R-14, R-15:** "limit per phone" marks and never refuses; wrong tokens and lookups have counts of their own.
- **R-17:** two size steps, before and after parsing.
- **R-19:** the daily caps are 2,000 event rows, 200 refused messages and 1,000 others.
- **R-22:** the count is shared with `review.create`; "the 6th failure" is the 6th try after 5 failures.
- **R-23:** "No secret set": a secret that is too short too; `order.create` stops as well.
- **R-59:** "A v1 message writes nothing": no order, item or customer row; one Log row `legacy`, inside the cap.

## Lead's answers to fix round 1, 23 Dec

- Confirmed: 43, 49, 50, 53, 54, 63. The rest of 42 to 62 stands, except 44.
- 44 replaced: the age of an order is measured on the phone's own clock, from the moment the phone saved it. As written, a phone that runs one minute slow would lose its pay button right after ordering, and such clocks are common. The screen closes only when the clock was set back by more than 1 hour, because then the age is unknown. L3-3 tests a phone 10 minutes slow and 10 minutes fast.
- The THREATS.md rows named above are updated on this branch.

## Fix round 2 (security leftovers S1 to S6, code review rows 1 to 14), 23 Dec

"Mine" marks a choice the reviews and the lead left open.

| # | Row | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- | --- |
| 64 | 1 | One expiry rule in LLD-06 §4. An order with a quote date expires after that day, never by hours. The reminder after a day, the pay link, the pay screen and Mark paid follow it; `/pay/` ignores the 72-hour screen rule | A quote valid for 10 days would have closed on day 4 | One condition |
| 65 | 1 | The hours count from `statusAt`, not `createdAt`. Mine | The same mistake once more: an order the owner revives would have expired again the next morning | One column |
| 66 | 1 | "Quote a request" makes the order at once and `Accepted` means paid. Mine; before, the order came with acceptance | A pay link needs an order reference, and the link goes out with the quote | L6-1 and OPS-MENU build it differently |
| 67 | 2 | Any of the five numbers in `clientTotals` that differs gives `PRICE_CHANGED` | Two mistakes can cancel out in the total | One comparison |
| 68 | 3 | A missing or bad `key` is refused like a reused one; a bad `buildId` counts as another build; `hp` missing or empty is fine, anything else is filled | Only a broken client sends a bad key, and WhatsApp is then the way out | One reply |
| 69 | 5 | Couriers and campaigns are not exported by `site.export`. LLD-07 said they were | No page needs couriers; campaigns are repo config (L2-1) | Two lists back |
| 70 | 6 | Automatic offers: 1 to 50% everywhere in the contract, as in the approved LLD-07; codes stay 1 to 99. Saved codes in capitals (rule `savedCode`); customers may type either | A typed 80 instead of 8 should not pass the check at publishing. F-5's engine and the comment in `settings.mjs` allow 99 and are not changed here | One number |
| 71 | 9 | `ORDERS_OPEN` is checked after the key lookup | A customer whose order is saved must get its reference | One Sheet read for each refused order |
| 72 | 11 | The key goes only after an ok reply that passes the check | The order may be saved | Client only |
| 73 | 12 | The lead's answers, plus codes for "no usable reply" (`OFFLINE`, `TIMEOUT`, `BAD_REPLY`, `HONEYPOT`) and the type `ApiResult`. Mine: a reply that is not JSON is retried like a timeout | Google answers short faults with an HTML page | One line |
| 74 | 13 | `BUILD_TOKEN` is the property and the Cloudflare variable. Setup list in LLD-06 §1; no property has a default | The lead asked for the name | A name |
| 75 | 13 | `capacityUnits` leaves `Campaign`, LLD-07 and ARCHITECTURE. `campaign.remaining` answers `NOT_FOUND` until L2-2 | The lead: no half-defined field. The L2-1 brief still lists it and `revenueTarget` as accepted | One line |
| 76 | 14 | `contract.json` holds `limits` and `numbers`; the test compares them with two tables in LLD-06 §2a. The text uses the names. LLD-05 §10 says what is not compared | A wrong 72 in one place caused row 1 | None |
| 77 | S1 | Every write reads first without the lock and answers when nothing changes. Replaces the reason in ruling 49: a right token does not prove a real customer | Repeats must not keep the lock busy | One extra read |
| 78 | S2 | Photo row first with an empty `fileId`, file under a fixed name, then the row is filled in; a retry finishes it | A lost photo would have used up its token | L4-1 |
| 79 | S4 | The last good price list is in a tab `PriceList`. Mine: a tab, because one Script Property is probably too small for the list | A flood can empty the cache | Another place |
| 80 | S4 | With an old list, another build ID and other totals, the reply is "try again", not `PRICE_CHANGED`. Mine | We would show old prices as new ones | One condition |
| 81 | S5 | The 72 hours count from the first time the phone sent the order with that key; the time is stored with the key | The lead's rule | One value |
| 82 | gaps | Found by reading as F-6 and as API-1, all mine: what each cell holds, times in India, `onEdit` keeps `statusAt`, hash over the payload before cleaning, a third `check` value `no-email`, `LAST_DIGEST`, 20 emails kept back, the event queue as its own message, `PUBLIC_BUILD_ID` | Each was a place to guess | Small each |

### For the lead: words that no longer fit elsewhere

- **THREATS R-16:** "checked before any work": it is checked after the key lookup, so a saved order still answers.
- **THREATS R-38:** "each token works once": the same photo may be sent again to finish it.
- **`work/R2/L2-1/brief.md` lines 15 and 21:** `capacityUnits` and `revenueTarget` are not in the type any more.
- **`src/config/settings.mjs` (F-5):** the comment says automatic offers go to 99; publishing will allow 50.
- **The build** must set `PUBLIC_BUILD_ID` and write the same value in `/pricing.json` (lead, then PB-1).

## Lead's answers to fix round 2, 23 Dec

- Confirmed: 66, 70, 75, 80. The rest of 64 to 82 stands.
- 70: the engine keeps accepting up to 99, so an odd setting can never stop orders. Publishing refuses more than 50 (PB-1). PB-1 also corrects the comment in `settings.mjs`.
- R-16 and R-38 in THREATS.md are updated on this branch.
- `PUBLIC_BUILD_ID`: the lead adds it with the LLD-05 §9a fields after F-5 merges.

## Fix round 3 (code review, second look), 23 Dec, done by the lead

| # | Ruling | Reason |
| --- | --- | --- |
| 83 | Quoting again with another price cancels the old order and makes a new one; with the same price it renews the date | Hard rule 5: a recorded total never changes. A customer with the old page open would pay the old amount |
| 84 | A list counts as old only when the last fetch failed or gave a bad list | Otherwise a tab left open since a price change could never order |
| 85 | With an old list, `UNAVAILABLE`, `QUOTE_REQUIRED` and personalisation refusals become "try again" too | The customer would be told to remove a piece that is on sale |
| 86 | The phone forgets the first send time after a refusal that proves nothing was saved | Else an order that goes through days later loses its pay button at once |
| 87 | A revived quote past its date needs Quote a request again | It would expire the next morning |
| 88 | A photo that has its row can be finished after the daily total is reached | It adds no row |
