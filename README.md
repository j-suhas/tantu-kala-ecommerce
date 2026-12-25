# Tantu Kala — website

A mobile-first, handmade-crochet catalog with on-site order booking and **UPI** payment.
Built with **Astro + Tailwind + TypeScript**. Static output, ₹0 to host.

> New here? Read `MVP-SCOPE.md` for what this is (and isn't), and `CLAUDE.md` for the rules.

---

## Run it locally

```bash
npm install
node scripts/make-placeholders.mjs   # only needed until you add real photos
npm run optimize                     # builds .webp + OG images
npm run dev                          # http://localhost:4321
```

Build for production:

```bash
npm run build      # outputs to dist/
npm run preview    # preview the built site
```

---

## The 4 things you'll actually edit

### 1. Add / change a product — `src/data/products.json`

Add one object, drop one image in `public/images/products/`. That's it.

```json
{
  "slug": "rose-rakhi", // URL + filename id (no spaces)
  "name": "Rose Rakhi",
  "price": 189, // rupees, number only
  "image": "rose-rakhi.jpg", // file in public/images/products/
  "shortDescription": "One line for cards & previews.",
  "description": "Full paragraph for the product page.",
  "status": "available", // available | made_to_order | sold_out
  "stock": 20, // optional
  "leadTimeDays": 4, // optional, for made_to_order
  "discountPercent": 15, // optional, % off price (shown discounted, rounded up)
  "tags": ["floral"] // optional
}
```

Then run `npm run optimize` (makes the webp + social-preview image) and rebuild.

- **Sold out?** set `"status": "sold_out"` — the card greys out and Add-to-cart disappears.
- **Made to order?** set `"status": "made_to_order"` and a `leadTimeDays`.

### 2. Add / replace an image

Put your original photo — any size, common format (JPG/PNG/WebP; export iPhone HEIC to
JPG first) — in **`image-masters/<slug>.<ext>`** (that folder is local-only, git-ignored, and lives
_outside_ `public/` so masters never bloat the build). The `image` field in
`products.json` should be `"<slug>.jpg"`. Then run `npm run optimize`.

For every product the script regenerates, from the master, into `public/images/products/`:

- **`<slug>.jpg`** — a compressed JPG fallback (~100–250 KB), even if the master is a PNG,
- **`<slug>.webp`** — what modern browsers actually load (via `<picture>`),

plus **`public/og/<slug>.jpg`** (1200×630) for WhatsApp/Facebook link previews.

It never ships PNGs (huge for photos) and auto-deletes stale/orphan images. Idempotent —
always re-derived from the master, so re-running never degrades quality. Use a roughly
square photo for best results in the grid.

### 3. Change the WhatsApp number, UPI ID, contact, cutoff — `src/config/site.mjs`

- `whatsapp`: international format, digits only (e.g. `919812345678`).
- `upi.vpa` + `upi.payeeName`: your UPI ID and display name.
- `orderCutoffISO` / `rakhiDateISO`: drives the countdown banner.
- `ordering`: `'site'` means customers order and pay on the site. `'whatsapp'` keeps the cart and the totals, and the
  customer sends the order on WhatsApp. To go back to WhatsApp only, for example while the order script is down, change
  this one word and publish.
- `shipping`, `coupons`: do not change these. No page uses them. `/pricing.json` still sends them to the order script of
  version 1, which checks orders from pages that were left open.

Delivery, gift wrap, offers and bulk limits are in `src/config/settings.mjs`.
- `url`: set to your live domain before deploying (used for social previews & sitemap).

Security headers (incl. a Content-Security-Policy) ship in **`public/_headers`** and apply automatically on Cloudflare Pages / Netlify. If you add a new external script/style/font/API domain, add it to the matching CSP directive there.

### 4. Turn on order recording (Sheet + email)

Follow `apps-script/README.md`. The site gets the address of the order script when it is built, as `PUBLIC_API_URL`.
While `ordering` is `'site'`, a build without that address stops, so a site that cannot save orders never goes online.

- Live site (branch `main`): `PUBLIC_API_URL` and `PUBLIC_ORDER_WEBHOOK_URL` in the committed production settings file.
- Preview links (every other branch): the build variable `PREVIEW_API_URL` at Cloudflare, with the address of the
  **test** script. Without it the cart of a preview leads to WhatsApp.
- On your own computer: `npm run uat` needs nothing. It brings its own test sheet. To run `npm run build` yourself, set
  `PUBLIC_API_URL` first.

---

## Deploy (free)

Any static host works. Recommended: **Cloudflare Pages** or **Netlify**.

**Cloudflare Pages:** connect the repo → Framework preset **Astro** → build `npm run build`,
output `dist`. Set your custom domain (optional) in the dashboard.
Add free **Cloudflare Web Analytics**, copy the token into `site.mjs → cfAnalyticsToken`.

After deploy, set `SITE.url` in `site.mjs` to the live URL and redeploy so social-link
previews and the sitemap use the right domain.

---

## Payment note (v1)

Direct UPI, ₹0 fees. Payment confirmation is **manual**: match the incoming UPI credit to
the order number (`TK-…`) in the Sheet, verify the amount, then ship. Automated confirmation
via Razorpay is a planned fast-follow (start KYC early — see `MVP-SCOPE.md`).

## Project map

```
src/config/              ← all settings you edit (site.mjs, settings.mjs, legal.mjs)
src/data/products.json   ← the catalog
src/pages/               ← index, products/[slug], cart (checkout), about, etc.
src/lib/                 ← cart, prices, form checks, upi, order messages
apps-script/             ← Google order recorder (sheet + email)
scripts/                 ← image optimization + placeholders
```
