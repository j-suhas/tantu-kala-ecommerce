# breaker — REL (2026-12-26) · model Opus 5.6 · seed REL

Branch `task/REL-breaker` from `origin/task/NFR-PASS-measure` (69deebb), slot 17, local fake Sheet only.

Rounds: core, edge, attack (the five seams of the brief), wildcard 1 = flows + returning customer with an old cart and another
phone + desktop 1366x768 + Fast 3G, wildcard 2 = devices + careful buyer who checks the total twice + 320 px, text 200% + Slow 3G.

## What was done

| Seam | What ran | Result |
| --- | --- | --- |
| 1 price list, page, script | `src/lib` (checkout, bag, prices) against the real `.gs` files. 2,500 random stories once, 150 in the kept test: builds with other prices, offers, codes, delivery, wrap, quote limit, pieces sold out or removed, before and while the order is on its way; site down or answering nonsense; lost answers and repeats | Held. 1,806 saved, each for the total on the button. The rest got "prices were updated", a piece that is gone, a quote, or WhatsApp. Never two rows. Two scripts broken on purpose were both caught |
| 2 build and switches | `npm run build` as on a laptop and as a preview without an order script; the choice of addresses on main | Preview: "Test shop" on the home, cart, 404 and product pages; no order address. One gap: REL-B |
| 3 one order through its life | Real `.gs`: order, claim, Mark paid, Mark shipped, status, both daily jobs, backup, export for a build, erase, late claim; hostile name, address, city, state, note, gift message | Held. Only the city is in the email, by design (D-66), without a link. Nothing in replies, Log, console, properties or file names. After the erase nothing in the Sheet |
| 4 a stranger | Reading of the router and limits, and a day without any email left | See REL-C. New orders are kept and listed on the next good day |
| 5 check-pii, check-dist | About 45 ways of writing a phone, an email and a UPI ID in a built page; 7 in a review on its way from the Sheet | See REL-A. The way from the Sheet is stricter: it stopped the four contacts in digits or with @; words such as "at gmail dot com" pass |

Core order (android-small, iphone, desktop): total on the page = button = UPI link = QR code = row in the Sheet, then "I've paid" on the same row.
Wildcard 2, by eye in `test-results/rel-w2-pay.png`: 315 for the pieces, 89 delivery, 404 in all places.

## Findings

| # | Sev | Finding | Steps | Expected (source) | Actual | Proof | Test added |
| --- | --- | --- | --- | --- | --- | --- | --- |
| REL-A | Minor | A stranger's phone, email or UPI ID gets into the built site when it is written another way. Only text typed into the repository (products, pages) can do that; nothing there is wrong today | Put a phone as 3-3-4, with 0091, behind a full stop, with `&nbsp;` or in the text of a WhatsApp link into a page, or an email with `&#64;` or `%40`, or any UPI ID | "no personal data" (the words of check-dist; THREATS R-47) | `check-dist OK` | Run through `distProblems` | `tests/unit/rel-breaker-build.test.ts`, 8 `it.fails` |
| REL-B | Minor | The two addresses of the live site swapped, and BUILD_TOKEN forgotten: the first live build is green | On main: `PUBLIC_API_URL` = old script, `PUBLIC_ORDER_WEBHOOK_URL` = new one, no token, live site without `/build.json` | "missing or swapped addresses … nothing wrong goes online" (brief, seam 2) | Built, without a warning. From reading the old script, not run: it refuses the new messages, so no order could be placed; no wrong amount | `pullSiteData` run with a local stand-in for the live site | same file, 1 `it.fails` |
| REL-C | Minor | The old order script has a public address, no limit, and an email to two people for each order. It stays on for 7 days or more after the launch (LAUNCH-CHECKLIST 22). About 50 junk orders there use up the emails of a day, so the new shop sends none | Quota 0 in the harness, one new order, the morning job | The owner hears of each new order (LLD-06 §7) | Order saved, marked `no-email`; the morning email fails too, and lists the order on the next day with emails left | Harness. That both scripts share one Google account, and Google's limit of 100, are assumptions | `tests/gs/rel-breaker-life.test.mjs` (passes: it shows that no order is lost) |
| REL-D | Minor | With an unpaid order on this phone, every refresh of the cart shows that order again, also after "Back to your cart" | Order, do not pay, fill the cart again, "Back to your cart", fill in the form, refresh | Cart and form survive or fail honestly (charter flows) | "Your last order" with its pay code stands in front. The page says that the cart is not part of it, and what she typed is still there | Playwright | `e2e/rel-wild.spec.mjs` W1 (goes through it) |
| REL-E | Nit | A preview may be indexed by search engines: `robots.txt` allows all and only 4 of its 42 pages have `noindex`. Its canonical links point to the live site | Build as a preview, read `dist` | — | — | Output of the build | none |

Smallest repairs:
- REL-A: `scripts/check-dist.mjs:72`: look at `text` and at `plain`, let `decoded` also read the space, `&nbsp;` and `&commat;`, report the rule `upi-id` too, and use `holdsPhone(normal())` of `scripts/site-export.mjs` on the visible text of each page. Tried on the real site of today: no false alarm.
- REL-B: `scripts/pull-site-data.mjs`, `if (!token)`: on main stop without BUILD_TOKEN. LAUNCH-CHECKLIST 14 asks for the token anyway, and with it a wrong script is noticed.
- REL-C: in the live copy of the old script take out the line `sendEmail(order, expected);` on launch day. Row 22 has the owner look at the old Sheet each day.
- REL-D: keep in `sessionStorage` that this order was left, `src/components/checkout/CheckoutApp.tsx`, `leaveOrder`.

## Covered / not covered

Covered: shop, product, cart, form, pay screen, "I've paid", return, Sheet rows, owner email, Log, properties, backup file, erase, `dist/`.

Not covered:
- Anything at Google or Cloudflare: real quotas, real run times, deploy hook, preview link, headers as served.
- Real phones, real UPI apps, Samsung Internet. Slow network only in Chromium.
- The pages for requests, status and payment links in a browser: they are switched off and not built.
- The archive step was not run again; the 70-day story in `tests/gs/attack-story.test.mjs` has old tabs.
- Share pictures: no photo in `dist/` holds camera data today, and no check looks for it.
- The whole test suite was not run, only the new tests, the core order and the tests next to them.

Result: 0 Blocker, 0 Major, 4 Minor, 1 Nit
