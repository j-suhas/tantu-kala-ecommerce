# device — L3-1 part B (2026-12-24) · model Sonnet 5.6 · seed L3-1-b-device

Commit tested: `11f872f` (`task/L3-1-b-pages`). Builder's `serve.mjs` with slot 26: `'site'` 4581, `'whatsapp'` 4582,
local fake 9047. Google was never called. The pincode service was stubbed.

Rounds: core, devices, perf, a11y, wildcard 1 (explorer: gift sender, another city, festival date, gift note;
Android 360×800), wildcard 2 (regression: bulk buyer, 25 pieces, custom colour; 320 px at 200%; offline after submit).

Tests: `device.spec.mjs` in this folder (D1 to D3 fail on `11f872f` on android-small, iPhone and desktop: 9 of 9).

```
npx playwright test -c work/L3-1/tests/b/pw.config.mjs --workers=2
```

## Findings

| # | Sev | Finding | Steps | Expected (source) | Actual | Proof | Test added |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D1 | **Blocker** | A typed quantity is ordered at a total the page never showed | One ₹162 piece, details filled. Tap the quantity box, type 3, keep the box focused (Android: close the keyboard with Back), scroll down, tap "Place order for ₹251". android-small, iPhone, desktop | CHK-1: "Recorded amount = UPI amount = displayed total". CLAUDE.md hard rule 5: final total shown, then order recorded | The box is saved only when it loses focus. The tap on the button saves 3 and places the order in the same tap. Button and summary said ₹251; the fake sheet has ₹575 | `d1-shown-before-tap.jpg`; rows `[575]` on Chromium and WebKit | D1 |
| D2 | **Major** | After "Try again" nothing on a phone screen says that anything is being sent | Drop the connection, press "Place order", on "Your order is not confirmed" tap "Try again" on a slow line. android-small, iPhone; focus loss also on desktop | LLD-04 §2: `placing` "shows progress". WCAG 2.4.3 (focus order). Brief: what is seen when the connection drops | The whole form comes back, greyed, scrolled near the top. Spinner and "Please keep this page open" are at y≈1,900 px on an 800 px screen (664 on iPhone). Focus falls to `body`. This lasts up to about 32 s (two tries of 15 s and a 2 s wait, `api.ts`; read, not timed). The customer sees her bag again and can take it as "it failed" | measured in `D2`: 1936 px / 800, 1869 px / 664 | D2 |
| D3 | Minor | "Check 4 details" stays after all four are right | Press "Place order" empty, then fill everything. All devices | LLD-04 §2: errors describe what is wrong now; WCAG 3.3.1 | Field errors go away, the red box with its four links stays until the next press | `.co-err` count 0, `#co-problem` count 1 | D3 |
| D4 | Minor | A screen reader is told some total changes and not others | Tick gift wrap (₹251 → ₹281) on a fresh page, then press "+" | WCAG 4.1.3 (status messages) | Ticking or unticking gift wrap announces nothing; "+" announces "Total ₹413". City and state filling from the pincode is silent too. The "Please keep this page open" region is created together with its text, which many readers skip (that last part is not tried with a reader) | live-region recorder: `gift wrap on => []`, `one more => ["Total ₹413"]` | none |
| D5 | Minor | iPhone: a name in "Check N details" scrolls so that the field's label is off the screen | Press "Place order" empty, tap "Name" or "Pincode" in the red box. WebKit, iPhone 14 | LLD-04 §2; mockup state "form errors": the link leads to the field | The focused field is at top −14 px and its label at −44 to −70 px. Android shows label, field and error. Playwright WebKit only; real iOS Safari may scroll differently | measured boxes, both links | none |
| D6 | Minor | Bag pictures are downloaded at full size for a 72 px box | Open `/cart/` with three pieces | Brief: weight that is new or avoidable | 182 + 68 + 172 = 422 KB (1195×896, 1024×1024, 928×1152), no `loading="lazy"`. Slow 3G (2 s, 400 kbit/s): page usable at 13.0 s, pictures complete at 23.5 s. They do not block ordering. A small size needs an image step (none exists) | resource timing, `naturalWidth` | none |
| D7 | Nit | 320 px at 200% text: the link "Phone (WhatsApp)" in the red box breaks inside the word | Browser font 32 px, 320 px, press "Place order" empty | design Floor: readable at 200% | "Phone / (WhatsAp / p)" | seen in a full-page shot | none |

Result: 1 Blocker, 1 Major, 4 Minor, 1 Nit

## What held

- Core: 2 × ₹162 + ₹89 = ₹413, with wrap ₹443: page, button, "placed" screen and the fake's row agree. No personal
  data left in storage. (No pay screen and no "I've paid" yet: L3-3. The fake sent no email for this order.)
- Widths 320, 360, 390, 412, 1024, 1366, 1920, 2560; landscape 667×375, 800×360, 844×390 (WebKit); browser default
  font 20.8 and 32 px at 320 to 412: no sideways scroll, nothing cut, every control at least 44 px.
- Phone and pincode keyboards, autofill attributes, Tab order, Enter goes to the next field, no sticky bar. With a
  380 px high screen on Chromium, label, field and error of each linked field are visible.
- Contrast computed from the rendered colours: no failure in filled, errors, price changed, could not confirm, empty,
  `'whatsapp'` mode. Every control has a name, no broken `aria-describedby`, no duplicate id. Phone dark mode: the page
  stays light and readable.
- Layout shift on Slow and Fast 3G: 0. Loading screen: disabled button and a WhatsApp link. Without script: a
  clear message and WhatsApp. Fonts: the two Latin files only.
- Connection: reply lost after the server saved the order, then retry offline, then retry online: one row (₹4,050).
  Reload and Back in the middle: "not confirmed, don't pay yet", one row. Back to shop, Back and reload keep the
  details, gift message and wrap. Offline at the press: "not confirmed" after 3.3 s.
- Devanagari name and address, a phone and pincode with spaces: saved correctly (also with a Samsung Internet user agent).
- `npx vitest run`: 3,060 passed, 20 skipped, 1 todo. `tests/uat`: 100 tests, 88 passed, 0 failed, 12 todo.

## Later (not faults of this task)

- Gift sender (wildcard 1): one "Name" and one phone only, so the buyer can't tell who receives and who gets the
  updates. Nothing says where the gift message is written or whether the price goes in the parcel. No delivery time
  (decided, D-114). A product and policy question.
- City and State are not required by the contract but are not marked "(optional)".

## Not covered

- A real phone, TalkBack or VoiceOver, real Android or iOS keyboards, in-app browsers of WhatsApp and Instagram.
- **Autofill itself.** Chrome's autofill test command crashed in headless Chrome and Edge. The hidden "Company"
  field is a risk: if a browser fills it, the order is refused ("We can't take this order on the site just now")
  and only WhatsApp is left (that effect was tried: 0 rows). Whether a browser fills it is not known. Try on a phone.
- axe-core and Lighthouse are not installed; own checks were used instead. Forced-colours mode gave no usable picture.
- The old-site browser suite (`npx playwright test` in `e2e/`) and `compare-old.sh` were not rerun.
- The builder's three spec files were not rerun. The test Google Sheet was out of scope. CPU throttling not used.
- Slot 28 (given for other runs) was not needed. A read-only shell command that listed the product picture folder
  was stopped by the product-content guard; picture sizes were read from the browser instead.
