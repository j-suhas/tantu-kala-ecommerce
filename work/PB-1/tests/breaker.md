# breaker: PB-1 (24 Dec 2026) · model Opus 5.6 · seed PB-1-breaker

Tested commit: 9a23d85. Rounds: core, edge, attack, then two wildcards: explorer (returning customer with an old
bag, Android 360x800, dark, reduced motion, fast wifi) and regression (Marathi name, iPhone 390x844, offline after
submit). Everything ran against servers on this computer with made-up values.

Open findings are `it.fails` in `tests/unit/pb1-breaker.test.ts`. After a repair, take `.fails` away.

## Findings

| # | Sev | Finding | Expected (source) | Actual and proof |
| --- | --- | --- | --- | --- |
| B1 | Major | Some commits can never be published. A commit number with ten digits in a row that start with 6 to 9 looks like a phone number to the last check | Publishing works for every commit (LLD-07 section 3) | 12 of the 767 commits in this repository do it (1.6%). Full build with the real commit 31bdacc67834: `BUILD STOPPED ... build.json: holds a phone number`. Building again gives the same number, so it stops again. For 2 of the 767 the short build ID alone is enough, which is also in `/pricing.json` |
| B2 | Major, lead decides | `freeAbove` 1, 5 or 59 passes: free delivery for everyone after one missing digit | R-48 names "free delivery from ₹1" as the harm to stop. LLD-07 section 4 allows 0 to 10,000, so the build follows the design | A piece of ₹99 costs ₹99 in all, not ₹188. No warning |
| B3 | Minor | A reply that holds the token puts it in the build output or the generated file | "never printed" (brief, point 4); R-47 | As `settingsVersion` it is printed in the "Site data" line and saved. As a review or a label it is saved. A token of letters only, sent back as a setting name, is in the stop message. The last check does stop a token in `dist/` |
| B4 | Minor | The live address with one letter as a percent code (`%4C` for `L`) counts as another script, in both checks | R-43 | A preview gets it for both carts, and `check-dist` finds nothing. With a line break or `/x/../` inside it, the first check is passed too, but the last one stops the build |
| B5 | Minor | The last check misses an unknown Google script when its address is coded: `%2F`, `&#x2F;`, `\u002F`, or with `:443` | Brief, point 9 | Four cases, each 0 problems. The live and the test script are still found by their ID |
| B6 | Minor | Phone numbers and emails in disguise pass the review check | R-47 | Three groups of digits, a dot, Marathi digits, wide digits, a joiner between digits, a wide @, a joiner before @. The Sheet side stops the first three of these that I ran through its rule, but not the joiner or the wide @. The other way round: a number with an en dash passes the Sheet side and stops the build |
| B7 | Minor | Labels that show nothing (only a joiner or an accent) or arrived damaged (U+FFFD, half an emoji) pass | The `line` rule of the contract wants a visible sign | A reply in Latin-1 gives "Caf\uFFFD 10% off" in the generated file |
| B8 | Minor, lead decides | Two cases that comparing addresses cannot see: main with the test script committed while `PREVIEW_API_URL` is not set, and a preview with a second deployment of the live script (each deployment has its own ID) | R-43: "only the two right pairs pass" | Both accepted without a line in the output |
| B9 | Nit | A 307 or 308 redirect sends the token on to any address, also http | R-47 | The second local server received it. A 302, which Google uses, does not send it |

## Smallest repairs

- **B1:** in `check-dist.mjs`, take the known commit number and build ID out of the text before the phone rule. Do not leave out `build.json` as a whole: a phone in `settingsVersion` must still be found (there is a test).
- **B2:** refuse a `freeAbove` from 1 up to and including `shipping.standard`, or a floor the lead picks, such as 100. 0 stays "never free". PB-2 needs the same rule.
- **B3:** in `ask()`, stop when the text of the answer holds the token, before `readReply`.
- **B4:** in `scriptOf`, read the address with `new URL()` and `decodeURIComponent` its path before looking for the ID.
- **B5:** in `check-dist.mjs`, also look at the text after decoding these four forms.
- **B6:** give the build the Sheet side's rule as well, with the dashes, U+200C, U+200D and U+FF20 added on both sides.
- **B7:** want one letter, digit or sign in a label, and refuse U+FFFD and half pairs.
- **B8:** a line in the build output on main when there is no `PREVIEW_API_URL` to compare with. For previews: give an address only with `PREVIEW_BUILD_TOKEN` set, because the live script refuses that token.
- **B9:** none needed while the address is Google's.

## What held

- **Numbers.** Text, NaN and Infinity forms, 1e400, fractions, negatives, lists, `true`, 501 and look-alike or hidden-character names are refused, `__proto__` and `constructor` too. `8.9e1` is 89 and `-0` is 0. A doubled key takes the last value.
- **Codes and dates.** Small letters, look-alike letters, hidden signs, a line break, doubles, 30 February and 29 February 2027 are refused. Year 2062 passes.
- **Engine.** Of 5,000 random settings, more than 1,500 passed the check. The engine took all of them, and the goods never cost less than half.
- **Replies.** Slow drip, redirect loop, 60 MB, broken gzip, UTF-16, two replies in one, deep nesting and a cut connection give the fallback. A BOM, gzip, HTTP 500 with a good body and success on the third try work. Busy and then a wrong token stops.
- **Time.** The real command against a server that never answers: 57 seconds, start included.
- **Token.** Odd characters are refused before sending. A full build with a known token and 500 hostile reviews: token not in `dist/` (plain or base64) or in the output, no review text in `dist/`.
- **Preview build.** Only the made-up test address was in `dist/`.
- **State.** Stopped half way: no old file. `npm run uat` after a Sheet build removes the file. All 3,261 unit tests passed with the Sheet file left behind.
- **Reviews.** 500 pass, 501 stop, one bad one is named.
- **Normal typing.** Marathi, hearts, family emoji, a pincode, a price and an order date pass. A Windows line break or a space at the end stops the build here; the Sheet side is meant to clean those first.

## Core and wildcards

| Run | Result |
| --- | --- |
| Core order, android-small and iPhone | passed: total shown = UPI amount = sheet amount |
| Wildcard 1, with the sample settings | old bag repriced: 3 x 162 + 225 = 711, 20% off, ₹569 on every screen and in the sheet, `Match?` YES |
| Wildcard 2, iPhone, with the sample settings | 15 inputs and the offline case passed |
| Regression | `test:uat`: 88 passed, 0 failed, 12 known "todo" |

## Not covered

- A sample of random commit numbers for B1: the guard hook refused that command and I dropped it. The 1.6% is from this repository only.
- Real Google replies, the real addresses and Cloudflare itself. `npm run dev` after a Sheet build was read, not run. `uat:sheet` was not run.
- The full Playwright suite and a full build of `main`. Reviews on a page (L5-2) do not exist yet.

## Later

- The live cart still takes delivery and offers from `site.mjs`, so a change in the Settings tab does not reach it before L3-1.
- The check does not compare a label with its percentage: "20% off" on a 10% offer passes.

Result: 0 Blocker, 2 Major, 6 Minor, 1 Nit
