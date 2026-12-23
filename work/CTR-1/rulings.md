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
