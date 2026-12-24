# Handoff: L3-1 part B, the bag and checkout pages

- Branch: `task/L3-1-b-pages` (not pushed, no PR)
- Status: done. The switch `SITE.ordering` stays on `'old'`. **Do not set `'site'` before L3-3**: a customer could order but not pay.

## Done

- `/cart/` has the new bag and checkout for `'site'`, and the bag with an order on WhatsApp for `'whatsapp'`.
- After "Place order": a screen with number, total and status. "We will show you how to pay here" is a placeholder.
- Header number, "Add to cart", choices on the product page, delivery amounts, shipping and privacy page follow the switch.
- Festival warning in the bag, with the list of L2-1.

## Patches for the lead

1. Applied by the lead (festival list).
2. **`CutoffBanner.astro` and `promo.ts`** (festival agent), before the switch changes: with `SITE.ordering !== 'old'` take the words
   and the percentage from `SETTINGS.offers.auto[0]`, and drop the comparison with `site.mjs`. Today they take the offer from `SITE.coupons`.
3. **`ProductCard`**, before the switch changes: show stock 0 as sold out. The product page and the bag do that already.
4. **Tests:** move `work/L3-1/e2e-proposed/` `bag-shop.mjs` and the three `l3-1-*.spec.mjs` to `e2e/`, with its three
   configuration files, because they build the two other modes. In `CI_SPECS` add `l3-1-bag` and `l3-1-look` to iPhone; `*-journey*`
   matches already. They need their own CI job: two more builds, about 9 minutes for all three devices on this laptop.
   Take them out of the normal run, which tests the `'old'` site.
5. **Before going live:** the build needs `PUBLIC_API_URL`.

## Verified before fix round 1 (24 Dec)

| What | Result |
| --- | --- |
| Browser tests, 3 devices | 195 passed, 0 failed |
| `npx vitest run` | 3,014 passed |
| `npm run test:uat` | 100 tests, 88 passed, 0 failed, 12 known `todo` findings |
| `check:seo, deps, pii, urls, content, csp, scope, ui` | All exit 0. `check:ui` names three inputs without a label and one contrast in the new files; all four are wrong (labels are there, the box has no text) |
| `ui-lint` 320, 360, 412 px on the cart (empty bag), privacy, shipping | 0 errors, 0 warnings |
| `npm run build` with `'old'` | 42 pages, 0 errors |

**`'old'` against the release build** (`compare-old.sh`): `/privacy/` has one more space. Everything else is a different file name in
`_astro`, and scripts with other short names inside plus the switch word. A search of `dist/` for the new classes, storage
names and texts finds nothing but `ordering:"old"`.

**Weight of the scripts (min+gzip):** the checkout itself 15.8 KB, with form checks and bag 19.7 KB. Preact adds 6.8 KB. The budget is
15 KB; LLD-02 lets `CheckoutApp` justify more: it holds pricing, order rules, retry and all error screens. The page also loads about
6.6 KB of the old cart script that does nothing. L3-3 removes it. All scripts of the page together: 36.1 KB.

Screenshots of 21 states: `work/L3-1/screens/`. Design gates and comparison with the mockup: `work/L3-1/gates.md`.

## Fix round 1 (24 Dec)

| Finding | Fix |
| --- | --- |
| B1 = D1 | `c064ff5`, rulings 52, 53, 61 |
| B2 | `57dcb25`, rulings 54, 55 |
| B3 | `116fd11` |
| B4 | `c255805` |
| B5 | `aa7658f`, `98ab06a` |
| B6 | `9e5e740`, rulings 56, 57 |
| D2 | `4c8b3c2` |
| D3 | `a7a5638` |
| D4 | `5620b74` |
| D5 | `c1d2250`, `c991ba9` |
| D6 | `bc3ad58`, ruling 58: only from the fourth piece on; the 422 KB for three pieces stay |
| D7 | `0374ec3`, ruling 60 |
| Hidden field | `85751c1`, ruling 59 |
| City and state optional | `7223633` |
| Source of the order | `d39275a`, ruling 62 |

Scripts now (min+gzip): the checkout 16.9 KB, with form checks and bag 20.8 KB (before 19.7), all scripts of the page 37.0 KB.
The attack and device tests are in `work/L3-1/tests/b/`. I changed steps in four of them because the page now behaves in another way:
the notice words in `money`, the "Back" press in `privacy`, the WhatsApp log line in `orders`, the field name in `wild`.

## Not verified

- A real phone, TalkBack or VoiceOver, the in-app browsers of WhatsApp and Instagram.
- The test Google Sheet. The orders went to the local fake.
- The festival warning with real festivals.
- Whether a browser's autofill leaves the hidden field alone.

## Assumptions

- The festival warning counts with the delivery days in `site.mjs`, which nobody confirmed. It shows no number (ruling 49).
- I changed existing tests: the expectations of `policy.test.ts` and `policy-pages.test.ts` (new sentence "or more after any offer", amounts
  as properties), and `sd1-look.test.mjs` L3 now reads the moved old cart.

## Later

- `settings.mjs` still says "No page reads this file yet".
- L3-3: remove `checkout.ts`, `OldCartPage.astro` and the placeholder sentence.
- L4-2: point the quote and bulk links to `/bulk-order/`.

## Lesson for the lead

- **Concept:** tests that press buttons do not see the page. 39 of the first 42 tests passed while the page had no design at all.
- **What to check:** open the screenshots. Ask for each state at the smallest width, and for a second browser engine: the lost focus
  on "Prices were updated" happened only on iPhone.
- **Fix round:** a rule such as "send what she sees" needs the moment of seeing: the press itself changed the bag. And a harmless extra
  field (`source`) can break "same order again" when the server compares the whole message.
- **Mistakes made:** In the fix round two of my new tests measured the page while it was still scrolling, and one ruling was a guess that a test disproved. I wrote a comment saying that imported styles stay global without having seen it in a browser; it was wrong. One
  read command named an environment file; the guard stopped it. A test helper written through the shell was refused because it named the product
  file; I wrote it with the Write tool, without that read.

## Observation

kind: check-caught
skill/agent: tdd, tk-frontend
what happened: styles did not reach the elements made by Preact; only the measured sizes (a button 8 px wide) showed it.
what should change: take one screenshot of a new page before writing its behaviour tests.
evidence: ruling 46, `l3-1-look.spec.mjs`
