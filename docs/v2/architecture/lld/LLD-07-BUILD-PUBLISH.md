# LLD-07 — Build and publish

Version 0.1 · 12 Oct 2026 · Status: **approved** (owner, 13 Oct — P-1…P-5 accepted, D-68)

How owner-managed values (Sheet "Settings"), approved reviews and the repo's products/content
become the live static site. Covers D-24 (settings pulled from the Sheet at build time; products stay
in JSON), C-6 (reviews at publish), CX-4 case 6 (product added but not yet live), NFR-6, `CI-CD.md`.
Implemented by `tk-data` (build scripts, validation), `tk-apps-script` (export + Publish menu).

## 1. Facts checked (12 Oct 2026)

| Fact                                                                                                                                                                                                                                               | Source                                                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workers Builds supports **deploy hooks**: a secret URL, one per branch; a POST starts a build; no auth header (the URL is the secret); duplicate presses while a build is pending don't create a second build; rate limit 10 builds/min per Worker | [Cloudflare deploy hooks docs](https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/), [changelog](https://developers.cloudflare.com/changelog/post/2026-04-01-deploy-hooks/) |
| A failed build doesn't replace the live deployment (Workers Builds deploys only after a successful build)                                                                                                                                          | Cloudflare build behaviour — **confirm in task CI-2**                                                                                                                                        |
| Products live in `src/data/products.json`; images are pre-optimised and committed (`npm run optimize`)                                                                                                                                             | repo (v1)                                                                                                                                                                                    |

## 2. Two kinds of change, two paths

| Change                                                                                                   | Path                                                                 | Who                  | Reaches the live site                       |
| -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------- | ------------------------------------------- |
| Code, products, images, page text                                                                        | Git: task branch → PR → `v2`/`main` → Cloudflare build               | Agents + owner merge | On merge to `main`                          |
| Settings (delivery, fees, offers, cart limits) and approved reviews | Sheet → **Publish** menu → deploy hook → Cloudflare build pulls them | Owner only           | ~2–4 minutes after Publish (to be measured) |

Products stay in Git (D-24) so every product change is reviewed, versioned and covered by the
"add a product = one JSON entry + images" rule.

## 3. Build pipeline (`npm run build`)

```
1 pull       scripts/pull-site-data.mjs  → POST site.export to Apps Script (build token in the body; LLD-05 §3)
                                           → src/data/generated/site-data.json (git-ignored; pages read it through src/data/site-data.ts)
2 validate   products + taxonomy (LLD-03 §6) · settings schema (§4) · URL registry (RT-1) · env check
3 astro build → dist/: pages · /pricing.json · /build.json · feeds · sitemap · _redirects · _headers
4 post-check SEO lint · island size budgets · "production never points at test API" · no personal data in dist
```

- **A failure stops the build**; the current live site keeps serving (to confirm in CI-2). One exception: when the Sheet does
  not answer after three tries, the build uses `src/config/settings.mjs` and no reviews, warns, and `/build.json` says `source: fallback`.
  For `main` this holds only while the live site has nothing from the Sheet: the build then reads the `/build.json` that is
  online, and goes on only on a 404 or when its `source` is `fallback`, `defaults` or `sample`. `sheet`, another answer or none
  stops the build, so published prices stay online. The same holds when `BUILD_TOKEN` is missing at Cloudflare.
  A wrong token, a setting that is not allowed or an unknown field stops it.
- **What `site.export` gives:** the settings of the last publish that may have reached the site (its snapshot in the Publish
  log), never the open Settings tab. The script property `LAST_PUBLISHED` names that row and holds a hash of its settings.
  Only when the row says `Not sent` does the one before it count, proven in the same way. Before the first publish it answers `SERVER`, `retryable: true`, so the build takes the
  committed settings and no reviews (`source: fallback`). When its row is gone, copied, changed or not allowed any more, it
  answers `retryable: false`: the build stops, and the site does not go back to older prices. Reviews have no snapshot: every
  build takes the ones that are approved at that moment.
- **Which script (R-43):** `main` uses the committed addresses. Any other branch at Cloudflare uses `PREVIEW_API_URL` with
  `PREVIEW_BUILD_TOKEN`, or no address at all.
- **Local development and CI builds** have no token, so they never call Apps Script: they use the committed settings
  (`src/config/settings.mjs`) and no reviews. `SITE_DATA_FIXTURE=1` gives the sample data
  (`src/data/fixtures/site-data.sample.json`) instead; at Cloudflare it stops the build.
- `/build.json` = `{ buildId, builtAt, gitSha, settingsVersion, source, productCount }`. The build ID is
  also stamped on every page and sent with every API call (LLD-05). Another build ID only makes the server
  read `/pricing.json` again; it never refuses an order by itself. `PRICE_CHANGED` comes from a total that
  differs.

## 4. Settings: schema and validation (shared code)

One validator (`src/lib/settings-schema.ts`, pure TS) is used **both** by the build and by Apps
Script (written again in `.gs`, same test cases; LLD-06 §1), so the owner sees errors in the Sheet before anything is published.

| Key                                       | Rule                                                                                                                             |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `shipping.standard`                       | integer ₹, 0–500 (decided ₹89)                                                                                                   |
| `shipping.freeAbove`                      | integer ₹, 0 (never free) or more than `shipping.standard`, up to 10,000 (IN-06; R-48)                                                                                                      |
| `giftWrap.fee`                            | integer ₹, 0–500 (IN-07)                                                                                                         |
| `giftMessage.maxLength`                   | 500 (D-10)                                                                                                                       |
| `cart.bulkPitchQty`, `cart.quoteAboveQty` | integers, each 1–1,000 (the most pieces one order line can hold), pitch < quote (IN-08)                                                                                                  |
| `offers.auto[]`                           | `{ minGoods, percentOff 1–50, label }`, lowest minimum first, percentage never falling, no overlaps                                                                      |
| `offers.codes[]`                          | `{ code A–Z0–9 4–16, percentOff? \| freeDelivery?, minGoods?, validFrom?, validUntil? }` — exactly one benefit each; dates valid |
| `couriers[]`                              | In the Sheet, read by the script itself, **not exported**: `{ name, trackingUrlTemplate containing {number} \| trackingPageUrl }` (OPS-8)                                                   |
| campaigns                                 | **not in the Sheet and not exported**: `src/config/campaigns.mjs` (L2-1). Revenue targets stay in the Sheet only (R-21); capacity is owned by L2-2, on the server |
| `upi.vpa`, `upi.payeeName`                | **not in the Sheet** — kept in repo config under CODEOWNERS (T3)                                                                 |

The UPI ID deliberately stays out of the Sheet: changing where money goes must go through a
reviewed code change, never a spreadsheet edit.

## 5. Publish (owner, from the Sheet menu)

Plain Google windows, no sidebar (PB-2).

1. **Check:** runs the validator on Settings and approved Reviews and names each mistake with its row.
2. **Publish:** checks, shows what changes, and after Yes saves a row in the **Publish log** tab (time, version, JSON snapshot,
   result), then POSTs the deploy hook once: `DEPLOY_HOOK_PRODUCTION` in the live script, `DEPLOY_HOOK_TEST` in the test script,
   which builds the preview branch, so settings can be tried there first. A script that holds the property of the other one
   refuses. Not twice within three minutes. A publish that was surely not sent says `Not sent` and is never given to a build.
3. **Is it live?** (a menu item; no automatic check and no email): fetches the site's `/build.json` and `/pricing.json`. When
   version, source and settings match the log, the row says `Live`; otherwise a window says what the site shows and what to do.
4. **Restore settings:** copies a snapshot back into Settings, through the same check. It does not publish; that is the next step.

Orders are checked against `/pricing.json` of the live site (LLD-06 §3). So a publish that is not built yet, or that failed,
changes nothing for customers.

The site footer and the dashboard show "Last published: <time>" — the answer to "I added it, why
isn't it on the site?" (CX-4 case 6).

## 6. Security

- **Deploy hook URLs are secrets:** stored only in Script Properties (and Cloudflare); never in the
  repo, chat or docs. If one leaks, delete and recreate it in the Cloudflare dashboard. Worst case of
  a leak is extra rebuilds of the same code (rate-limited by Cloudflare), not a content change.
- **Build token:** `site.export` requires a token known to Cloudflare's build variables and Script
  Properties, so the export can't be used to hammer the Sheet. It returns only public data
  (settings, approved reviews with display names).
- **No personal data** ever enters the build: reviews carry a display name the reviewer chose, not
  phone or address; the post-check scans `dist/` for phone-number and email patterns.
- **Prices for checkout** always come from the **live site's** `/pricing.json`, never from unpublished
  Sheet edits, so customers always pay what they saw.

## 7. Tests

- Settings validator: valid sample passes; each rule in §4 has a failing case with a readable message.
- Build: a reply that is not allowed stops the build; without a generated file it uses the committed settings and does not fail;
  fixture mode builds without network.
- Publish: Apps Script unit tests with a fake hook (called once, snapshot written, live check states).
- Release smoke (CI-4): `/build.json` matches the commit and settings version just published.

## 8. Decisions (approved 13 Oct, D-68)

| ID  | Decision                                                                                                                    | Recommendation                                           |
| --- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| P-1 | Settings and approved reviews reach the site through a **Publish** button in the Sheet, which triggers a Cloudflare rebuild | **Yes** — no Git needed for everyday business values     |
| P-2 | Products, photos and page text keep going through Git and review (not the Sheet)                                            | **Yes** — keeps the product contract and history         |
| P-3 | The UPI ID never lives in the Sheet; changing it needs a reviewed code change                                               | **Yes** — protects where the money goes                  |
| P-4 | Test Sheet publishes to the preview site first; production Sheet to the live site                                           | **Yes** — try a new offer safely before customers see it |
| P-5 | Every publish keeps a snapshot so you can restore the previous settings in one click                                        | **Yes**                                                  |
