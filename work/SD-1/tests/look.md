# look — SD-1 (17 Dec 2026) · model claude-sonnet-5-5 · seed SD-1

Rounds: core (partial), visual, 1 extra check chosen by hand. **The 2 seeded wildcard rounds were not
run**: the draw command was blocked by a hook (quoted below) and I did not retry it.

Covered: home, about, shipping and returns, contact, cart, 404, 4 product pages (one sold out), one
order through to the thank-you screen on the local fake (slot 5), all 26 product `.jpg` corners,
2 of the OG images, on-page text at 360 px.

Not covered: desktop layout and mockup comparison (R1 redesigns these pages), dark mode, the order
email text, amounts and the fake-sheet row (others cover money), prose-lint (no page copy changed
against v2), the test Google Sheet (out of scope). D-60 footer wording ("Handmade in Delhi & Pune") is
not on today's pages; I take it to be R1 work and did not file it. None of these findings comes from
the F-1 or F-7 change: they are on the site as it stands.

| # | Sev | Finding | Steps | Expected (source) | Actual | Proof | Test added |
|---|---|---|---|---|---|---|---|
| L1 | **Blocker** | Live product photos carry image-generator marks | Open the sold-out "Pastel Flower Rakhi" page; open the `.jpg` files and look at the corners | "Real product photos only: no AI-generated or stock product images." (`docs/truth/PRODUCT.md`, Hard rules) | `pastel-flower-rakhi-blue.jpg` reads "AI-generated co..." bottom left, faintly visible on its page. At least 14 of 26 photos have a four-point sparkle (list below). `evil-eye-flower-rakhi-blue.jpg` also has an orange "swipe" arrow burned in | `work/SD-1/tests/sd1-look-photo-marks.jpg` | L1 (`it.fails`) |
| L2 | **Major** | Last August's festival copy is still shown in December | Open `/shipping-returns`, `/about`, `/` | Never mislead on delivery; no urgency claims (`VOICE.md`: "no urgency tricks"; visual charter: delivery promises not in the data are Major) | "For Raksha Bandhan, please order by 20 August to receive it in time." · "This Raksha Bandhan we're making a limited number of rakhis." · "This season's rakhis". The top banner does hide itself | Visible page text read with Playwright on 17 Dec | L2 (`it.fails`) |
| L3 | **Major** | Time promises the owner has not given are stated as facts | Open any product page, `/shipping-returns`, place an order and tap "I've completed the payment" | IN-35 (open): making/dispatch time and reply time are unconfirmed; "Show 'Made to order' with no day count until given". `PRODUCT.md`: never invent delivery times | "Delivery in ~5–9 days across India" · "dispatched within 2 working days" · "order confirmation ... usually within a few hours" | Thank-you screen and page text captured in the run; `shipping-returns.astro`, `cart.astro` | L3 (`it.fails`) |
| L4 | **Major** | Bhaiya Bhabhi set does not say what you get | Open `/products/bhaiya-bhabhi-rakhi-set` | Plain words a gift buyer reads in one glance (`VOICE.md`) | "...a bold design for the brother with an elegant, bracelet-style Lumba-inspired or matching floral piece for the bhabhi". It reads like two draft options left in. The photo shows two floral pieces | `src/data/products.json`; photo | L4 (`it.fails`) |
| L5 | Minor | Privacy text is not true | Place an order, then read browser storage | Statements match behaviour | Page says the site "stores nothing on your device except your cart". After an order, `localStorage` also holds `tk_last_order_v1` (order ref, total, time; no personal data). `site.ts` also writes referrer and landing path to `sessionStorage` (read in code) | Run output: `{"ref":"TK-1712-1053","payable":126,"ts":...}` | none |
| L6 | Nit | Product text slips that will survive the redesign | Read `products.json` | Consistent names | "Triple Shankh Blossom Rakhi - Pink " has a hyphen where others use a dash, plus a trailing space. 5 descriptions have no final full stop (red-brown, pink-white, triple shankh, pearl shell, bhaiya bhabhi) | `src/data/products.json` | none |

## L1 file list (mark seen by me)
bhaiya-bhabhi-rakhi-set, evil-eye-flower-rakhi-blue (faint), evil-eye-star-rakhi-yellow,
flower-rakhi-red-mustard, moti-bracelet-rakhi-forest-green, moti-bracelet-rakhi-mint-green,
moti-bracelet-rakhi-terracotta, pastel-flower-rakhi-blue, pearl-shell-rakhi,
rosebud-duo-rakhi-pink-mauve (faint), shankh-leaf-rakhi-deep-green, triple-shankh-blossom-rakhi-pink,
vitthal-rakhumai-rakhi-set (top right), warkari-tilak-rakhi-yellow.

- Assumption: the four-point sparkle is the mark an image generator adds (it looks like Gemini's).
  The "AI-generated" text needs no assumption. A mark may mean a real photo was AI-edited or given an
  AI background; I cannot tell which. Only the owner knows.
- The other 12 are **not** cleared: I saw no mark in their bottom-right corner, which proves nothing.
- The test fingerprints the `.jpg` and `.webp` of these 14. It checks files, not pixels, so a
  re-compressed copy of a marked photo would pass it.
- The two OG images I opened (evil-eye flower, default) show no mark; the rest were not checked.
- This needs an owner decision (brand and facts), so it is on the CLAUDE.md stop list.

## Extra check (chosen by hand, not drawn): 320 px with root font at 200 %
No sideways scroll at normal size; at 200 % every page checked scrolls sideways by 29 to 99 px
(home 61, product 99, cart, contact and shipping 29). All images had alt text. Not filed: styling
that R1 replaces. Worth a line in the R1 design gates.

## Test check
`npx vitest run tests/sd1-look.test.mjs`: 4 passed as `it.fails`. A temporary copy without `.fails`
gave 4 assertion failures (L1 matched all 28 fingerprinted files), then was deleted.

Result: 1 Blocker, 3 Major, 1 Minor, 1 Nit

## Where the kit got in the way

Hook block (one), word for word:

> PreToolUse:Bash hook error: [node ${CLAUDE_PROJECT_DIR}/.claude/hooks/guard-bash.mjs]: Blocked by Tantu Kala guardrails: shell commands may not change protected files; use Edit/Write inside your scope or hand back to the lead. Command: npm ci 2>&1 | tail -5; node .claude/skills/brutal-test/pick.mjs --seed SD-1 --tester tk-test-look

- The command changes no protected file. It chained the install with `pick.mjs`, which only prints.
  My guess is that the guard saw a `.claude/` path next to a redirect.
- After the block I ran `npm ci` once on its own, because it is the brief's setup step and names no
  protected path. It was allowed. I did not run `pick.mjs` in any form, so I do not know whether it
  passes when run alone. If it does not, no tester can do the wildcard rounds the skill requires.
- `uat.mjs --ci` serves the dev build, so tester screenshots include the Astro dev toolbar floating
  over the page. It is not part of the site.
