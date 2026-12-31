# Later (not in this sprint)

- PG-3 playful items (Could)
- SEO-D evergreen guides (content, owner approval)
- SEO-E Search Console and Bing (owner, at launch); SEO-9 monthly search matrix
- NFR-8 Prettier baseline (IN-15 not approved)
- Lighthouse as a CI job (`.github/` is owner-only); NFR-PASS measures it locally
- PST-3a stamp card (D-18)
- Dependabot #81, `@astrojs/sitemap` 3.7.8: the build fails because it needs a newer Astro than 4.16. Take it together with an Astro upgrade (owner decision).
- A non-breaking `npm audit fix` for 13 build-time packages (list in `work/DEP-1/handoff.md`).
- One `sharp` version: an override would remove Astro's own older copy. This site does not use that copy.
- CI-E2E (Sourcery, PR #90): close the fake sheet to other devices in `uat:phone`; reserve test slots; device name in screenshot names. For Suhas: a time limit on the browser install step in `ci.yml`, so a slow download fails fast
- `scripts/make-placeholders.mjs` makes no `.webp`, so its placeholders fail the content check (CONTENT-FW)
- Two tests pin today's offer and fail with other products (`money-decisions`, `promo-and-tiles`; found by `scripts/uat/other-shop.mjs`, FIX content)
- `/pay/`: when the first script file is lost, "Loading" stays and the key stays in the address; the WhatsApp link and a reload work (L6-1)
- Cart icon: a dot while an unpaid order is kept on the phone, so she finds the pay screen the next day (L3-3 J9)
- An old page left open in a second tab after go-live: its "Place order" does nothing until it is loaded again, the pieces are safe (L3-3 F9). No safe repair on our side; it can only happen in the first days
- Rules written twice in the page code: order reference pattern, phone rule, 7 days, `MAX_LINES` (review area 2, point 11)
- "I've paid" with a weak connection: the button is off for 7.5 seconds without a word (L5-1 N2)
- `minDays` and `rakhiDateISO` are read by nothing; the box about an order of the old shop can go some days after go-live
- About ten tests compare dates loosely; a test of the bulk page that comes back from memory is skipped
- Photos: a JPEG that ends before its picture data does is taken in (R-37)
- Checkout: the link to the terms opens in the same tab (the bag and details stay)
- Page code shares little: `clean` twice, the styles `rq-` and `co-`, the height of the header as a number
- Off-site orders: the look for a twin happens outside the lock. A quote cancelled by hand leaves its request at Quoted
- Receipts and labels (L6-2) must be deleted by Erase too
- The order script no longer asks India Post: show the owner a hint for a place without delivery
- The check for an old `Code.gs` could also run in the daily job
- "Add to cart" does nothing when the main script file itself did not load
- Retire the old order address (`PUBLIC_ORDER_WEBHOOK_URL`) and `f5-data-parity.test.ts` together with the old script
- "Filter and sort (1)" counts the topic of the page itself; contact and 404 stand left on a wide screen (DES-REL)
- Screenshots compared in CI: Windows and Linux draw fonts differently (NFR-9)
- The browser tests take 15 of their 20 minutes at GitHub: split the job in two (`.github/` is owner-only)
- Order status page: when its script does not load, the button is dead without a word; only WhatsApp is there (ROB-1 B2)
- The QR code library loads on phones before somebody asks for the code, 9.6 KB (NFR-PASS)
- No script checks the TypeScript types; by hand it names 10 errors, 3 of them in `src/` (NFR-PASS)
- The browser tests of the closed pages (requests, status, payment link) run only by hand: into `e2e/` before a switch opens
- Cart with an unpaid order: remember "Back to your cart" for this visit, so a reload does not show the order again (REL-D)
- Checkout: tell somebody who sends a gift whose phone number to give (REL J-4, the owner's wording)
- "Add to cart" tapped twice fast adds two (REL)
- The backup and "Erase a customer" read every tab: try them once with a chart on a sheet of its own (OPS-MENU B)
- "Your cart is saved on this phone" also shows on a computer: say "on this device" (`CheckoutApp.tsx:625`, also `Placed.tsx:206`, `bulk-form.tsx:111`) (Suhas, 26 Dec)
- `taps.ts`: remember presses by `pointerId`; with two fingers, or a key pressed while a finger is held, an early press can still count (REL, very rare)
- Marathi digits in the phone and pincode fields of the site (QA-SCREENS C10). Today she reads "using 0 to 9". `LLD-05` §4a rule 4 says a digit is never changed, so the contract, `form-checks.ts` and its test change together.
- **Before `PAYLINK_OPEN` is switched on:** when the first script of `/pay/` does not load, the key of the payment link stays in the address, and so in the history of a shared phone (PAY-DEVICE ruling 7, R-24). Needs a small file in `public/` or a second inline script with a security review
- Try Hindi digits in the quantity box once on a real Android phone (SHOP-FIX round 2)
- With JavaScript off, a filter chip on a topic page shows the number for both topics but opens the whole other topic ("3" opens 26). Marked `test.fail` as N4 in `shop-fix-device` (SHOP-FIX round 2)
- `/shop/` with an occasion, sorted "Featured": a sold-out piece can stand before a buyable piece for any occasion (D-50); only `src/lib/filters.ts`
- **Before `REQUESTS_OPEN` is switched on:** the custom form test "a day … typed halfway" failed once on desktop (no message after Send) and then passed 8 of 8. Cause unknown (`work/SHOP-FIX/tests/qa.md`)
- **Translated pages outside the cart:** the filter bar of the shop and the custom and bulk forms (Preact) can keep showing old numbers when the browser translates the page. No money is involved. The cart has `fresh.ts` for it; load it there too before `REQUESTS_OPEN` (PAY-DEVICE, F1)

## After the launch: being found in AI answers (Suhas, 31 Dec)

`docs/v2/standards/SEO.md` §7 has the rules and what is built already. Google says that this is still normal SEO, without special files or markup.

- [ ] **Bing, at launch (Suhas, SEO-E):** add the shop to Bing Webmaster Tools. It can take the site over from Google Search Console. Bing feeds Copilot and, by most reports, also ChatGPT search and DuckDuckGo. Its "AI Performance" report shows which of our pages Copilot and Bing's AI answers name, and for which questions; no clicks, and not ChatGPT
- [ ] **IndexNow:** tells Bing at once when a page is new or changed. Check if Cloudflare can do it for us without cost ("Crawler Hints"), before anybody builds it
- [ ] **Brave Search:** has its own index, and is reported to stand behind Claude's web search. See if our pages are in it
- [ ] **AI answers check, monthly:** ask ChatGPT, Gemini, Google's AI Mode, Microsoft Copilot, Perplexity and Claude the same 15 questions a customer would ask. Note if we are named, if a link leads to us, and if the facts are right (SEO-9)
- [ ] **Answers on the pages:** short, true answers to real questions about size, weight, care, delivery and custom orders. The operations team gives the facts (SEO-6)
- [ ] **Google Merchant Center:** free product listings from a product feed (RCH-1, RCH-2)
- [ ] **Gemini:** `Google-Extended` is allowed (D-145). See in the monthly check if the Gemini app names us; if not after three months, ask Suhas again
- [ ] **Cloudflare:** see that its AI Crawl Control says the same as `robots.txt` (Suhas)
- [ ] **Mentions elsewhere:** real reviews, and the same name and one-line description everywhere. Nothing bought or made up
- [ ] **Google Business Profile:** check first if a shop that sells only online may have one
- [ ] **Watch, do not build:** shopping by AI agents (Universal Commerce Protocol, Agentic Commerce Protocol, NPCI's planned protocol for agents that pay by UPI). Parked with D-17; look again every six months

## Cart: a press that misses the moving button (Minor, 31 Dec)

- She types a new number of pieces and presses "Place order" at once. When the new total brings an extra line (the offer), the button moves down under her finger and the press hits nothing. Nothing is ordered, the button shows the right new total, but no words say why nothing happened. A press that still hits the button does say "Your total is now ...". Idea: keep the place of the button still until the finger is up, or show the message on such a press too. Seen in `l3-1-money.spec.mjs`, finger, 4 pieces.
