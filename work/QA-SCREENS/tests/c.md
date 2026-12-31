# QA-SCREENS part C: owner and forms (31 Dec 2026)

Branch `task/QA-SCREENS-c`, cut from ee6cee2. Model Opus 5.6, slot 26. The built pages with their real security policy, the real
`apps-script/*.gs` in the stand-in of `tests/gs/harness.mjs`, and the owner's menu in the same test. No real or test Sheet. No feature code changed.

**Result: 0 Blocker, 0 Major, 7 Minor, 4 Nit.** No order, amount or photo was lost or wrong in anything that ran.

## Findings

| # | Level | Finding | Steps and what was seen | Expected | Screens | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| C1 | Minor | After a publish, an open cart does not show how to pay | Open the cart, publish, press "Place order" (twice when the total changed). The order is saved, and the page says "Your order is saved. This page did not load completely." After "Load the page again" the amount is right, under "We can't tell from this page if you have paid". Cause: `Placed` is a file with a new name in each build, and is asked for only at the press (`CheckoutApp.tsx:54, 336`) | The pay screen, in one go. Fetching the file earlier would do | all; seen at 360 px and in WebKit | `c14` F1, fails on both |
| C2 | Minor | Two prices for the gift wrap | Tick gift wrap, publish 45 in place of 30, press. The box says "Gift wrap the order, ₹30", the sum says ₹45. The total (₹224) is right. Cause: `Details.tsx:88` keeps the settings of the page | One price | all; seen at 360 px and in WebKit | `c14` F2, fails on both |
| C3 | Minor | Nobody reminds the owner that a paid order has no address | The custom form does not ask for an address, so this is every custom request of the site. Quote, Mark paid, two mornings, Mark shipped: the only word about it is in the quote window | A line at Mark paid, or in the morning email | Sheet | `quiet.mjs` 3 |
| C4 | Minor | A declined request can still be paid | Quote, then set the **request** to `Declined`. The order stays `Placed`, its link shows the amount until its last day, and nothing says so. When the customer pays, Mark paid makes the request `Accepted`. The README tells the other way (cancel the order), not this one | A word to her, or the link closes | Sheet, `/pay/` | `quiet.mjs` 1, `c3` |
| C5 | Minor | Two paid orders for one request, without a word | Quote at ₹1000, again at ₹1200. The customer pays both. Mark paid for the new one, then for the replaced one: both only say "is Paid". The window names the other order only while that one is open | "The other order of this request is paid too" | Sheet | `quiet.mjs` 2 |
| C6 | Minor | The guides do not say that the new Settings tab is empty | Do the steps of GO-LIVE-SHEET. **Check** then names eight missing rows, two of them lists in JSON. LAUNCH-CHECKLIST step 11 says "Check finds nothing", and step 17 "Choose Publish once". Only `apps-script/README.md` has the table | A step in the guide, or the set-up fills in the values the site has now | Sheet | `golive.mjs`, `publish-chain.mjs` |
| C7 | Minor | ADD-CONTENT says that personalisation is not shown yet | "The questions are checked but not shown, so do not publish a piece that depends on an answer yet." The product page asks them, and the answers reach the cart, Sheet and email. STATE.md: each task replaces its "Arrives with" line; L3-1 did not | The guide tells what the shop does | guide | `c11`, `c8` |
| C8 | Nit | A collection: types and occasions are written without `type:` or `occasion:` | The guide lists only the long form. The check refuses it and names the right words | One example with a type | guide | first run of `guide.mjs` |
| C9 | Nit | `size` is "optional", but without it customers read "[OWNER: size]" | Add the first example of the guide | The guide says so. It goes when `showOwnerMarkers` is off | product page | `c11` |
| C10 | Nit | Marathi digits: "How many" takes them, "Phone" does not | Type `९००००००००१`. The message is clear | The same in both | forms | `c12`, first run |
| C11 | Nit | "Take orders on the site" agrees when there are no tabs yet | New Sheet, that item first. It only mentions the daily jobs | "Make the tabs first" | Sheet | first run of `golive.mjs` |

For the drawings (#128): at 2560 px the forms are a narrow column with much empty space beside them.

## What held

| Area | What was done |
| --- | --- |
| Forms, layout | both forms, three states, 18 sizes from 280x653 to 2560x1440 at 100%, seven sizes at 130% and 200%, Chromium; WebKit at 100% and 200%. Nothing beside the screen, no control under 44 px, one request each |
| Forms, bad line | random walks with lost answers, faults, double taps, turning, reload and Back: 11 custom and 5 bulk in Chromium, 5 custom in WebKit. Never more photos claimed than arrived, no photo twice |
| Photos | all eight camera turns upright in Drive, both engines; 12 megapixels; 9 files with 2 wrong ones: the first 5 good ones stay, and the page says why; no EXIF |
| Settings | dark, forced colours, calm motion, Instagram's user agent, no script (leads to WhatsApp), storage blocked, longer translated text, keyboard only |
| Script closed | requests off, or a changed first row: WhatsApp, and what she typed stays; one email about the fault |
| Request to parcel | quote, link, paid, shipped, status page; expired, replaced and cancelled quotes close their link; a sorted tab and a quote while photos arrive |
| Publish | the real chain: Settings, Check, Publish, `pull-site-data`, build, Is it live. Price up and down, sold out, own discount, delivery, wrap, offer, code taken away, free delivery: never saved at a total she had not seen, and each equals my sum. An open form and an open product page go on working |
| Broken setting | the window refuses `₹99`; a changed, cut or deleted row in Publish log stops the build; without an answer a build that is not on `main` takes the committed settings and says so. The rule for `main` (it stops) was only read. The finished site stays |
| Amounts | ten kinds of orders (set, choices, codes, offers, wrap, 25 pieces, Marathi, HTML in the gift message) in both engines: button, UPI link, Sheet, items, both parts of the email equal my sums (`sums.mjs`). Four off-site orders at 360 px: three against my sums (one with wrap), one at a typed price; none of them had an offer. The morning email lists each |
| Midnight | codes that end or begin at New Year with the cart open, in three time zones: the order counts by India time, and the new total is shown first. Wrong clock: a good code can be refused, but the total shown is the one saved. A request and an order of 23:59:58 whose answers were lost: one each, dated 31 December. Last day of a quote, 72 hours, "Needed by", festival cutoff and end |
| Guides | product, photos, set and personalised piece work as written; 20 typing slips: 18 stop with a message that helps, 2 are allowed rightly; video links; old orders tried and brought in |

## Not covered

- **Refused by the guardrail:** a command that wrote other festivals and collections into the throwaway copy. I did not try another way. So
  the guide's festival, season and big-picture steps, a festival that begins at New Year, and a corrected collection were not tried. The midnights were tested with the trial
  festival that the copy already has. An earlier run had put the guide's festival in, but the check stopped at the collection before it.
- Seen only by reading: what Cloudflare does with files of the build before. C1 takes it that they are gone, as in this test.
- Real phones, HEIC, camera and keyboard of a phone, screen readers, Firefox (not installed), WhatsApp's and Facebook's browsers, Samsung Internet.
- An off-site order with an offer. The case with that name in `c13` got none, by my sum as well.
- One WebKit crash ("Page crashed") in the bulk form at 200% text, after 2.8 minutes in one browser. The repeat alone passed. Cause not looked for.
- Bulk walks in WebKit, 130% text in WebKit, the turn of the phone while a photo is being made ready, a slow line in kilobits.
- Google itself. Cloudflare's hook was a stand-in.
- `c6` (publish) ran at 360 px only, and its case "code taken away" is covered by `c7`.
- Payment link, status page and checkout were only steps on the way; their layout belongs to PAY-DEVICE.

## How to run

`node work/QA-SCREENS/tests/c/build.mjs . c26`, then delete `uat-open.config.mjs`. Then `bash work/QA-SCREENS/tests/c/run.sh small c12`.
For `c6`, `c7`, `c8`, `c9`, `c11` and `c14`: `node scripts/uat/other-shop.mjs --make`, `node work/QA-SCREENS/tests/c/publish-chain.mjs <folder>`, and
`TK_SHOP=<folder> MADE=1` before `bash`. `c11` also needs a second copy in `TK_SHOP2`, after `guide.mjs` and `build.mjs <folder> G G`.

The specs stay here and not in `e2e/`: they need a build with the switches open. Many print what they see and are made to be read.
