# device — SD-1 (17 Dec 2026) · model claude-sonnet-5-5 · seed SD-1 · slot 4

Rounds: core, devices, perf, a11y, wildcard 1 (regression · gift sender · desktop 1366x768 ·
offline after submit), wildcard 2 (edge · bulk buyer, 25 pieces · Android 360x800, dark, reduced
motion · backend delayed 5 s). Local fake only.

All UI findings are v1 behaviour. F-1 and F-7 changed no page.

## Findings

| # | Sev | Finding | Steps | Expected (source) | Actual | Proof | Test added |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D1 | Blocker (known v1 design, fix is R2) | With no connection the site says "Order placed" and "Thank you", but nothing is recorded | Fill cart and form, go offline, Place order, then "I've completed the payment" | "The cart is cleared only when the server confirms the order" and offline goes to `placeFailed` (LLD-04 §2); "Offline or slow: clear message plus the WhatsApp fallback" (MOBILE-UX-STANDARD §3); hard rule 5 | Pay screen with amount, cart emptied, thank-you screen. Fake sheet after reconnect: 0 rows, 0 emails. Same on desktop | probe1 `OFFLINE`, probe5 `GIFT` | `SD1-D1` (expected failure) |
| D2 | Major | Product page: clearing the quantity and typing 3 gives 13 | Product page, tap quantity, Backspace, type 3, Add to cart | 3. The cart page already guards this: "Snapping to 1 here is what previously made it impossible to type past 1" (`checkout.ts`) | Field snaps back to 1, then shows 13; cart holds qty 13 | probe1 `QTY` | `SD1-D2` (red) |
| D3 | Major | Big text cuts off cart controls; Remove cannot be reached | 360 px, one item, text 150 % or 200 % (root font size) | "Works at 200% text size without overlapping or cut-off text" (MOBILE-UX-STANDARD §3, NFR-9) | Remove visible: 61 % at 130 %, 0 % at 150 %. At 200 %: quantity box 12 %, name 51 %, phone 40 %. The card clips them, so no scrolling brings them back | probe4 `REACH` | `SD1-D3` (expected failure) |
| D4 | Major | Place order with one bad field looks like nothing happened | 360x640, name "U", other fields valid, tap Place order | "Errors appear next to the field and in a summary at the top; focus moves to the first error" (MOBILE-UX-STANDARD §3) | No error on screen (name error 414 px above the view), focus stays on the button, no summary, no `aria-invalid`. Related: City and State are still disabled when Tab leaves pincode, so Tab goes pincode, note, button and skips both | probe3 `SHORT`, probe2 `TAB`, `INVALID` | `SD1-D4` (expected failure) |
| D5 | Major | After "I've paid", reload or reopening Cart asks for payment again | Place order, tap "I've completed the payment", reload `/cart/` (or go home and tap Cart) | A placed, claimed order shows the thank-you state (LLD-04 §3, "Payment claimed"); "refresh never loses a placed order or resubmits it" (MOBILE-UX-STANDARD §3) | "Order placed. Pay ₹72 via UPI. Please pay exactly ₹72", while the sheet says CLAIMED PAID. Risk: the customer pays twice | probe3 `RELOAD`, probe1 `REOPEN` | `SD1-D5` (expected failure) |
| D6 | Major | Pasting a phone number with country code is cut short; one form records a wrong number | Paste into Phone: (a) the fake test phone with a +91 prefix and a space between the two groups of five digits (b) 91 followed by the ten digits, no plus or spaces; then place the order | The code strips a 91 or 0 prefix (`normPhone`), so both should give the ten-digit number; "autofill works" (MOBILE-UX-STANDARD §3) | `maxlength="10"` cuts the text first. (a), the two-groups-of-five form, "+91…" and "0…" forms show an error. (b) passes validation and the sheet records a wrong number (the 91 is kept in front of the ten digits) | probe1 `PASTE` | `SD1-D6` (expected failure) |
| D7 | Major | A screen-reader user gets no confirmation on the buying path | Add to cart; open Cart; Place order | Live region for cart updates, named fields (a11y charter; NFR-2 for WCAG AA) | Toast has no `role`/`aria-live`; the header link's `aria-label="Cart"` replaces the count (read in `Header.astro`); cart quantity box has no name; after Place order focus falls to `body` and nothing on the pay screen is a live region | probe2 `TOAST`, `CART ARIA`, `AFTER submit` | `SD1-D7a` (red), `SD1-D7b` (expected failure) |
| D8 | Minor | Claim (f) confirmed: `ApiRequest` without a type argument accepts another action's payload | Compile `ApiRequest` with action `order.claimPaid` and payload `{ events: [] }` | Each action has its own payload (LLD-05 §2, §3) | Compiles with no error; with `ApiRequest<'order.claimPaid'>` it is rejected. Nothing imports the type yet | `tests/sd1-device-types.test.mjs` | `SD1-D8` (expected failure) |

Result: 1 Blocker, 6 Major, 1 Minor, 0 Nit

## Claims

- **(f) confirmed** (D8).
- **(g) rejected.** `OrderStatus` has exactly the eight order statuses of LLD-06 §4. `Awaiting quote`
  appears in `ARCHITECTURE.md` (line 59) and `METRICS.md` (line 41), but the LLDs win, and LLD-04 §4
  sends a quote-only cart to a request with no payment (request statuses are a separate list). The
  two older documents should be corrected; that is a docs task, not a types bug.

## Core check

| Run | Subtotal | Coupon | Shipping | Total = pay screen = UPI `am` = sheet | `Match?` | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 2 pieces, Pixel 7 | 144 | none | free | 144 | YES | CLAIMED PAID |
| 25 pieces, wildcard 2 | 1,800 | -360 | free | 1,440 | YES | CLAIMED PAID |

Hand check from `/pricing.json`: 80 less 10 % = 72; 72 x 2 = 144 (under the 500 tier); 72 x 25 = 1,800,
less 20 % = 1,440. One row and one owner email per run (subject "New order #TK-1712-… — UAT Device",
with "(2 flags)"; I did not open the body). I tapped "I've paid" once; a second tap was not tried
(the button's view is hidden after the first).

## Other results

- `npm test`: 14 + 2 vitest pass; node tests 7 pass, 1 todo (the known Devanagari case).
- `npx playwright test`: 4 core pass, 6 expected failures, **2 red on purpose: `SD1-D2`, `SD1-D7a`**.
  Both are on the product page or base layout, which R1 rebuilds. If the lead defers them, mark them
  `test.fail`. `SD1_SHOW_FAILS=1` prints the errors behind the expected failures; I ran that once and
  all eight failed for the stated reason.
- All 31 page URLs I requested returned 200. Home, one product and cart each have one H1, a title and a
  canonical. With a 5 s backend the pay screen appeared in 65 ms (the site does not wait).
- Phone inputs are 16 px on the iPhone 14 WebKit profile, with no page errors.
- Built site, Chromium throttling, preview server without text compression:

| Page | Network | Largest paint | Full load | Images | Fonts | JS |
| --- | --- | --- | --- | --- | --- | --- |
| Home | 400 kbps, 2 s delay | 4.5 s | 56 s | 2,342 KB | 131 KB | 3 KB |
| Product | 400 kbps, 2 s delay | 5.5 s | 18 s | 459 KB | 189 KB | 4 KB |
| Home | 1.6 Mbps, 560 ms | 1.6 s | 9.6 s | 1,385 KB | 131 KB | 3 KB |

  Layout shift was 0.01 or less. Home images are 1024 to 1195 px wide and shown at 156 px. Not raised
  as a finding (cap of 8), but L1-1 should ship smaller sizes.
- Seen, not raised: a phone in landscape (800x360) gets no "tap to pay" button (width rule), only QR
  and UPI ID.

## Covered / Not covered

Covered: home, product, cart, pay and thank-you screens at 320, 360, 412 and 1366 px; iPhone 14
WebKit (cart only, plus the core test); text at 100 to 200 %; keyboard order on cart; paste; offline;
slow backend.

Not covered: real phones; Samsung Internet (not emulated); in-app browsers; on-screen keyboard over
the form; real UPI apps and the no-app case; how UPI apps read the `+` used for spaces in the intent
link; browser autofill; 4x CPU throttle; Lighthouse and axe (not installed); contrast (the palette is
being replaced); full keyboard and gallery pass outside cart; old-URL registry against the live
sitemap; `dist/` secret scan (my build pointed at the local fake on purpose).

## Evidence

Probe scripts: `work/SD-1/tests/sd1-device-probe1.mjs` to `probe5.mjs` (need the slot 4 server; probe3
also needs `astro preview --port 4363` of a build pointed at the fake). Screenshots are untracked in
`test-results-sd1/` in my worktree.

## The test system

Hook blocks (word for word; I did not retry any of them):

1. `PreToolUse:Bash hook error: [node ${CLAUDE_PROJECT_DIR}/.claude/hooks/guard-bash.mjs]: Blocked by Tantu Kala guardrails: shell commands may not change protected files; use Edit/Write inside your scope or hand back to the lead. Command: cat src/env.d.ts; ls .astro .github .github/workflows 2>/dev/null; cat .github/workflows/*.yml | head -60; ls work; grep -rn "tsc" work/F-1 docs/v2/product/BACKLOG.md 2>/dev/null | cut -c1-300 | head; grep -n "F-1 \|| F-1" docs/v2/product/BACKLOG.md | cut -c1-400`
2. `PreToolUse:Bash hook error: [node ${CLAUDE_PROJECT_DIR}/.claude/hooks/guard-bash.mjs]: Blocked by Tantu Kala guardrails: shell commands may not change protected files; use Edit/Write inside your scope or hand back to the lead. Command: node -e "const p=require('./src/data/products.json');console.log(p.map(x=>[x.slug,x.price,x.status,x.stock,x.image].join('|')).join('\n'))"; ls -l public/images/products | awk '{print $5, $9}'; grep -n "upi\|payeeName\|shipping\|freeAbove\|minSubtotal\|flat" src/config/site.mjs`
3. `PreToolUse:Write hook error: [node ${CLAUDE_PROJECT_DIR}/.claude/hooks/guard-files.mjs]: Blocked by Tantu Kala guardrails: C:\Users\suhas\AppData\Local\Temp\claude\s\863750391532\scratchpad\probe1.mjs is outside the repository. Propose the change in your handoff note instead.`

Blocks 1 and 2 stopped commands that only read. Afterwards I used Read and Grep, as the brief says,
for the facts I needed, and put the probes inside my write scope.

Kit problems:

- The session tells agents to put temporary files in the scratchpad, but `guard-files` blocks Write
  there (block 3).
- The shell guard blocks read-only commands (blocks 1 and 2).
- The a11y and perf charters ask for axe and Lighthouse "if installed"; neither is.
- `types.test-d.ts` says it is run by `npx tsc --noEmit`. That command exits 2 on this tree (no types
  for `qrcode`; also `import.meta.env` before the first build), and I found no `tsc` step in
  `package.json` scripts or `.github/`, so its assertions never run on their own.
- With four Playwright projects, a device test needs its own `test.skip` to avoid running four times.
