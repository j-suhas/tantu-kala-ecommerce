# data — FIX-1 (2026-12-17) · model Sonnet 5.5 · seed FIX-1 · slot 2
Rounds: core, data, owner-ops, wildcard 1 flows (careful buyer, Android 360x800 dark + reduced motion, Fast 3G),
wildcard 2 visual (impatient buyer, iPhone WebKit 390x844, fake delayed 5 s; looked at from the record side only)
Covered: Code.gs on the local fake (names, phones, every column, Match? states, IST stamps, claim-paid, owner
sort / added column / owner statuses), the cart page to sheet to email on 360 px Android and iPhone (two tiers,
25-line bag, same item twice, 1000 / 1001 quantities, emoji, Devanagari / Tamil / ZWJ / curly apostrophe,
2.7k-character note, formula-looking text, pincode API down, pasted phones, two tabs, double tap, reload).
Not covered: the test Google Sheet (not in scope), so real Sheets behaviour is unverified: number and date
auto-conversion of honest text (a note like `1/2`), the 50,000-character cell limit (length limits are out of
scope in the brief), whether `MailApp` accepts a line break in a subject, and the odd case of a column pre-filled
down the sheet pushing `appendRow` below the data. The Playwright runs were Android 360 px and iPhone only, not desktop.
Checked and fine: 10 discount percentages x 200,000 subtotals: floating-point ceil equals exact integer ceil every
time (0 differences); 495 and 504 rupee bags (just under and over the 500 tier) agree on screen, UPI link, POST, row and email;
IST stamps at 23:59 / 00:00 / noon and a bad `createdAt` (tagged "(server time)"); header written once and never changes;
owner status words (VERIFIED, SHIPPED, CANCELLED, REFUNDED) never overwritten; sorted sheet and an added right-hand column
keep claim-paid on the right row; README claims about `Match?`, `Status`, "row written before the email" match Code.gs.

| # | Sev | Finding | Steps | Expected (source) | Actual | Proof | Test added |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F1 | Major (rare: two tabs) | "I've paid" in one tab marks the other tab's order as claimed on the device. Order Two shows the thank-you screen and never the pay screen, while its row stays `NEW` | Same browser: tab 1 places order One (pay screen). Tab 2 places order Two. Tab 1 taps "I've paid". Open a third tab on /cart/ | FIX-1 brief: "I've paid" kept across reload, claim-paid on the right row only; CLAUDE.md rule 5 (the owner is told which order is claimed). `markStoredClaimed()` in `src/scripts/checkout.ts` flags whatever order is in storage, not `currentRef` | Server: One `CLAIMED PAID`, Two `NEW` (right). Device: thank-you for Two, pay button hidden, no way back to the UPI screen except "Order again" | `test-results/fix1-data-FIX-1-data-F1-ta-724e0-ther-tab-s-order-as-claimed-android-small/` (screenshots, trace) | `e2e/fix1-data.spec.mjs` "FIX-1-data-F1" (fails now) |
| M1 | Minor | Pasted phones the form cannot read: `0091 90000 00001`, `+91 (0) 90000 00001`, Devanagari digits `९०००००००००१`. The customer gets "Enter a valid 10-digit Indian mobile number" (honest, not silent) | Paste each into Phone, press Place order | FIX-1 AC11 (pasted numbers) | Error shown, order not placed. `normPhone` strips only `91` and one `0` | Playwright run, 3 failures with `ERROR SHOWN` | same file, three `test.fail` cases |
| M2 | Minor | `NAME_RE` allows `\s`, so a name can hold a line break or tab. The owner's email subject then breaks across lines (`New order #TK-0101-105F — Asha\n   Verified  ⚠ (2 flags)`). Unverified: what real `MailApp` does with it. The old rule had `\s` too, so not a regression | Direct POST with name `"Asha\n   Verified"` (the form's one-line input cannot produce it) | Name is "letters, space, dot, apostrophes, hyphen" (Code.gs comment) | Accepted, newline in sheet cell and email subject | `work/FIX-1/tests/probe-data.mjs` output | `tests/uat/fix1-data.test.mjs` (todo) |
| M3 | Minor (docs) | README table says the Test copy's `SITE_URL` is "empty or unset", but the paragraph under it says unset means the **live** price list is used, and every local-only product is then flagged | Read `apps-script/README.md` lines 19-26 | README and Code.gs comment: Test = `''` | Two readings; an owner who leaves it unset gets a MISMATCH on every new local product. Also unverified: whether Script Properties will save an empty value | README lines 22 and 24-26 | none |
| N1 | Nit | An honest note or address that starts with `'` loses it (`'Pastel' colours please` is stored as `Pastel' colours please`), because Sheets hides a leading apostrophe and `safeCell_` only adds one for `= + - @` and tab/CR | Note `'Pastel' colours please` | AC3 "Honest orders behave as before" (they did lose it before too) | Row shows `Pastel' colours please` | fake models the Sheets rule (`toCell`) | `tests/uat/fix1-data.test.mjs` (todo) |
| N2 | Nit | The address cell repeats city and state when the customer follows the form's own hint ("Flat/house, street, area, city, state"): `..., Pune, Pune, Maharashtra`. Pre-existing | Type an address that ends with the city | CHK-6 short form, one address | `fullAddress_` always appends city and state | probe output "@SUM(1,1) ... Pune, Pune, Maharashtra" | none |
| N3 | Nit | `payable` and `ref` are not checked as number / ref shape on a direct POST: `payable "0x166"` (or `[358]`) reads `Match? YES`, a repeated `ref` makes claim-paid flip both rows. Needs a hand-made POST, the site cannot send these | Probe | Hard rule 5 | Recorded as typed | probe output | none |

Result: 0 Blocker, 1 Major, 3 Minor, 3 Nit
