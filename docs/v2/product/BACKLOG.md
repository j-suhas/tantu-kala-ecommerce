# Tantu Kala v2 — Backlog

Version 0.7 · 18 Dec 2026 · Status: **draft**

Changelog: 0.7 (18 Dec): release order changed by D-110 (R1 preview storefront without checkout, R2 seasons, R3 checkout and requests, R4 growth); new rows for the sprint; state moved to the GitHub board (D-109). 0.6 (18 Dec): S-14 and DZ-2a marked Done (merged into `release/r1`); the R1 build tasks have no status column here, their state is in `work/release-r1/merges.md`. 0.5 — merged for release R1. 0.4 (21 Oct) — added "Brand & packaging" (PK-1 sticker, BR-2 tagline; D-73…D-78).
0.4 (22 Oct) — S-8 run by the owner; S-1b, S-2, S-3, S-6 marked Done (22 Oct). 0.3 — S-2/S-3 done by the owner by hand (`claude-code/INSTALL.md`); S-8 is now the
per-role smoke test; paths updated for the docs restructure. 0.2 — work grouped into **phase releases** (each one is a working, shippable site);
added guardrail setup (S-6); S-0 narrowed to Customers tab + dashboard on Suhas's existing log.

**State lives on the GitHub board "Tantu Kala v2" (D-109); this file is the scope list.** Statuses below are kept only where they were already written.

Statuses: `Blocked` · `Ready` · `In progress (<branch>)` · `In review (#PR)` · `Done`.
Only the lead edits this file. Timelines are deliberately not estimated yet: agents speed up
coding, but decisions, content, photos, the owner's reviews and real-phone testing don't speed up.

## Phase 0 — setup (owner + lead)

| ID   | Task                                                                                                                                                                                                                                           | Owner                                      | Depends on                           | Status                                                                                               |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| S-1a | Tag `v1.0.0` + Release                                                                                                                                                                                                                         | Owner                                      | —                                    | **Done**                                                                                             |
| S-1b | Tag ruleset `v*`; create `v2` branch; rulesets on `main` and `v2` (GIT-STRATEGY §1)                                                                                                                                                            | Owner                                      | S-1a                                 | **Done** — tag + `main`/`v2` rulesets, `v2` pushed |
| S-2  | Commit `docs/design/`, `docs/v2/`, `docs/README.md` to `v2` (never `docs/learning/`) — steps in `claude-code/INSTALL.md` §2                                                                                                                    | Owner (by hand)                            | S-1b                                 | **Done** — docs committed to `v2` (PR, 21 Oct) |
| S-3  | Install the agent kit on `v2`: `CLAUDE.md`, `.claude/{settings.json,agents,hooks,skills}`, `.github/{CODEOWNERS,pull_request_template.md}`, `.gitignore` lines — `claude-code/INSTALL.md` §3; owner reviews the permission model first (IN-19) | Owner (by hand)                            | S-2                                  | **Done** — agent kit on `v2` (PR #18) |
| S-4  | Confirm Cloudflare production deploys only from `main`; preview behaviour for other branches                                                                                                                                                   | Owner                                      | —                                    | Open                                                                                                 |
| S-6  | Test the hooks on the owner's Windows machine; enable "Require review from Code Owners"; add CI (`claude-code/ci.v2.yml`) once F-2/F-7 scripts exist                                                                                           | Owner + lead                               | S-3                                  | **Done** — hooks fixed and tested (PR #19); CI step waits for F-2/F-7 |
| S-7  | GitHub Projects board (columns, fields: Release, Role, Risk, Requirement IDs); repo-scoped token for agents; verify which token type can manage a user-owned project                                                                           | Owner + lead                               | S-1b                                 | Done: board exists (D-109); tickets filled 18 Dec |
| S-8  | Smoke-test every role: one dummy task per agent, confirm an in-scope edit works and an out-of-scope edit is blocked (`INSTALL.md` §5)                                                                                                          | Owner + lead                               | S-3                                  | **Done** — owner ran INSTALL §4 on 22 Oct ("done"); per-row results not itemised |
| S-9  | Formatting phase 2 (`FORMATTING.md`): pin Prettier + Astro plugin, baseline format commit + `.git-blame-ignore-revs`, `.vscode` settings, PostToolUse format hook, CI check                                                                    | Lead (owner approves the dev dependencies) | S-3                                  | Blocked                                                                                              |
| S-14 | Close the gaps in `scripts/ci/check-pii.mjs` found by the SD-1 breaker (tests marked `it.fails` in `tests/sd1-breaker-scan.test.mjs`): phone in the example env file, tokens with two slashes or `-`/`_`, and the rest listed there | qa | F-7 | Done (merged into release/r1, 18 Dec) |
| CI-1 | PR CI workflow (`claude-code/ci.v2.yml` + format check + SEO lint + CodeQL default setup) as required checks in the `v2`/`main` rulesets                                                                                                       | Lead (owner approves)                      | S-3, F-7                             | Blocked                                                                                              |
| CI-2 | Cloudflare preview builds for non-production branches wired to the **test** Apps Script; decide on Cloudflare Access for previews (CI-Q1)                                                                                                      | Owner + lead                               | S-4                                  | Blocked                                                                                              |
| CI-3 | Playwright E2E + Lighthouse on preview URLs                                                                                                                                                                                                    | qa                                         | CI-2                                 | Blocked                                                                                              |
| CI-4 | Post-deploy smoke test incl. UPI payee check; rollback rehearsal                                                                                                                                                                               | qa + owner                                 | CI-1                                 | Blocked                                                                                              |
| CI-5 | Scheduled workflows: nightly production health, monthly maintenance issues from `OPERATIONS.md`                                                                                                                                                | lead                                       | CI-1                                 | Blocked                                                                                              |
| BR-1 | `BRAND-VOICE.md` drafted by `tk-brand` from the design system + owner input; owner approves                                                                                                                                                    | brand + owner                              | S-8                                  | Blocked                                                                                              |
| DZ-1 | **Design audit:** `tk-design` reviews the full design plan (system + all mockups + design-change list) against UI/UX standards and the requirements; findings to owner before R1 build                                                         | design                                     | S-8                                  | Done (merged into release/r1, 18 Dec) |
| DZ-2a | **Design patterns sheet:** `tk-design` draws one shared sheet (header + mobile menu, footer, product card, chips, buttons, form field, notice, breadcrumb, stepper, empty/error/success/busy states, photo crops) with the owner's token and label choices, so every DZ-1 Must fix that lives in a shared piece is fixed once | design | DZ-1 | Done (merged into release/r1, 18 Dec) |
| DZ-2b | **Apply patterns to the 10 mockups:** `tk-design` redraws each mockup with the DZ-2a sheet; every unsourced fact becomes an `[OWNER: …]` gap; copy checked by `tk-brand` | design + brand | DZ-2a, IN-34 | Re-scoped (D-110): DZ-2b-lite (home and product) built; the other eight are redrawn just before their own task |
| S-0  | **Diwali tracking add-ons to the existing order log:** Customers tab (auto from orders), dashboard for the ₹1 lakh goal. No site change                                                                                                        | integration                                | owner shares the log's column layout | Parked: the shop is off (D-104) |

## Brand & packaging (outside the site releases)

| ID   | Task                                                                                                                       | Owner                         | Depends on         | Status                     |
| ---- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ------------------ | -------------------------- |
| PK-1 | Pack sticker for clear packs (round seal A; header tag B if pegs, IN-24); no QR for now (D-82); vector logo draft | design + brand                | D-79…D-83          | In progress (print PDFs; A approved, caps) |
| BR-2 | New tagline for site + packs (no material, no location): options → brand + SEO review → owner picks (IN-23); then `site.mjs` | content + brand + seo, data | IN-27 (site only)  | Packs: done (D-79). Site: waits for IN-27 |

## Release R1 → `v2.0.0`: preview storefront, new brand and catalog, no checkout (D-110)

| ID    | Task                                                                                                                                                                                                                                  | Req                              | Owner                   | Depends on  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ----------------------- | ----------- |
| FIX-1 | Order intake and checkout fixes: names in any script; no formula from customer text; bad order lines flagged; smaller checkout bugs from SD-1 (`work/FIX-1/brief.md`)                                                                                                                      | CHK-6, SECURITY T5               | apps-script             | —           |
| F-1   | Shared types (Product v2, Campaign, Collection, Cart, API shapes)                                                                                                                                                                     | ARCH §3/§6                       | data                    | S-3         |
| F-2   | Content validation (tags, includes, size class, minimal-product build)                                                                                                                                                                | NFR-6, CAT-1/4                   | data                    | F-1         |
| RT-1  | URL builders (`src/lib/urls.ts`), URL registry seeded from the **live** v1 sitemap, redirects generator → `_redirects`, build check; spike: `_redirects` vs trailing-slash precedence (`wrangler dev`)                                | LLD-01, SEO-2                    | data                    | F-1         |
| F-6S  | **Spike (blocks checkout):** prove the browser can read Apps Script replies; measure cold/warm latency and max request size; confirm `drive.file` scope covers the upload folder; confirm failed Cloudflare builds keep the live site | LLD-05 §1, LLD-06 B-6, LLD-07 §1 | architect + integration | S-3         |
| F-3   | Design tokens, self-hosted fonts, base layout                                                                                                                                                                                         | DESIGN-SYSTEM                    | frontend                | S-3         |
| F-4   | Shared Header + mobile menu + Footer                                                                                                                                                                                                  | PG-1                             | frontend                | F-3         |
| F-7   | Test harness + CI scripts (scope, deps, PII checks)                                                                                                                                                                                   | NFR, GUARDRAILS                  | qa                      | S-3         |
| L1-1  | Catalog + Type/Occasion filters                                                                                                                                                                                                       | CAT-2                            | frontend                | F-1, F-4    |
| L1-2  | Product page (gallery, tags, tweak vs custom, notify-me)                                                                                                                                                                              | CAT-3/6/7                        | frontend                | F-1, F-4    |
| SEO-C | SEO lint script + Lighthouse SEO in CI                                                                                                                                                                                                | SEO-8                            | qa + seo                | F-7         |
| L8-1  | Home, About (crochet + macramé + pipe cleaner), Contact, 404                                                                                                                                                                          | PG-1                             | frontend                | F-4         |
| C-1   | Tag existing + new products (Type, Occasion, pieces, size class). Part 1 (proposal) done; part 2 is C-1b                                                                                                                                                                      | CAT-1                            | owner + data            | F-2         |
| C-1b | Apply the 26 tags (lead's call, D-106); `shippingClass` stays open | CAT-1 | data | F-2 |
| ADR-007 | Record the Preact decision: packages, versions, rollback (D-111) | NFR | architect | none |
| PREACT-1 | Install Preact once (lockfile change, approved D-111); dependency check updated | NFR | lead | ADR-007 |
| CART-R | Restyle the cart in the new tokens and drop the V1 colour aliases (LLD-01 §3.2) | CHK-1 (display only) | frontend | F-3, F-4 |
| ENG-1 | Node 26 LTS pinned: `.nvmrc` and `engines` (D-115). Done 18 Dec | NFR | lead | none |
| POL-1 | Reword `PRODUCT.md` line 40 to match D-101 and D-107. Done 18 Dec (DOCS-sync) | D-107 | docs | none |
| WIRE-1 | Draft the CI workflow that runs tests, build and the `check:*` scripts | NFR | lead | F-7 |
| CI-0 | Owner adds the CI workflow file under `.github/` and sets required checks | NFR | owner | WIRE-1 |
| UAT-1 | Owner test checklist `work/release-r1/UAT.md` | release | qa + lead | R1 pages |
| VER-1 | Release verification pass: full tester team, `work/release-r1/verify.md` (D-112) | release | qa | R1 pages |
| REL-1 | Release PR `release/r1` into `v2`, merge commit (D-113) | release | lead | UAT-1, VER-1 |
| CLOSE-1 | After the merge: delete old task branches, cut `release/r2`. The eight folded PRs and Dependabot #9, #36, #38 were closed 18 Dec (D-113) | release | lead + owner | REL-1 |
| DEP-1 | Dependabot: alerts on, file change by the owner (`.github/` is owner-only); #17 left open | deps | owner + lead | none |
| DZ-2b-lite | Redraw home and product mockups (done 18 Dec, awaiting review) | NFR-2, NFR-9 | design | DZ-2a |

Done on `release/r1` by 18 Dec (merge facts in `work/release-r1/merges.md`): FIX-1 (#40), F-1, F-2, F-7, RT-1, SEO-C, DZ-1, DZ-2a, PH-1, S-14, C-1 part 1, ENG-1, POL-1; PK-1 PDFs merged, awaiting print approval.

## Release R2 → `v2.1.0`: seasons (D-110)

Goal: each video has a page to land on, and one data change switches the home page between seasons. The V2 shop opens after R3, and the landing link is attached to videos later (D-132).

| ID | Task | Req | Owner | Depends on |
| --- | --- | --- | --- | --- |
| L2-1  | Campaign config + festival page + countdown + cart warning                                                                                             | CMP-1…3     | frontend + data | F-4 |
| SEASON-1 | Season switch by data: home page and listing follow the active season; out-of-season state for items | CMP-1…3 (assumption) | frontend + data | L2-1 |
| VIDEO-1 | Landing link per video: a campaign page reachable by one URL, UTM captured | RCH-3 | frontend | L2-1, L7-1 |
| L7-1  | OG previews, sitemap, structured data, UTM capture                                                                                                                                                                                    | RCH-3/4, NFR-7, SEO-4            | frontend                | F-4         |
| L1-4  | Collections                                                                                                                                                                                                                           | CAT-8                            | data + frontend         | F-2         |
| SEO-A | Search-intent map → landing-page list, titles/descriptions plan                                                                                                                                                                       | SEO-1/3                          | seo + content           | Q-21, Q-23  |
| SEO-B | Type/Occasion landing pages + filter canonical/noindex rules                                                                                                                                                                          | SEO-1/2                          | frontend                | L1-1, SEO-A |
| L8-2a | Policy page carrying the AI-background wording (D-107) | PG-2, D-107 | frontend | POL-1, IN-05 |
| CONTENT-1 | First non-Rakhi line: products, photos, copy (owner supplies; none exist today) | CAT-1 | owner + content | OWN-VIDEO |

## Release R3 → `v2.2.0`: new checkout, requests and owner operations (was R2 and R3)

| ID   | Task                                                                          | Req          | Owner                  | Depends on |
| ---- | ----------------------------------------------------------------------------- | ------------ | ---------------------- | ---------- |
| PB-1  | Build data pull (`site.export` + build token), settings validator shared with Apps Script, fixtures for local/CI, `/build.json`, post-build checks                                                                                    | LLD-07                           | data                    | F-1, F-6    |
| PB-2  | Publish menu: check, publish (deploy hook), live check, Publish log + restore                                                                                                                                                         | LLD-07                           | integration             | PB-1        |
| F-5  | Pricing engine + shared fixture (₹89 shipping, threshold, tiers, codes, wrap) | CHK-1…4      | data                   | F-1, Q-18  |
| F-6  | Apps Script router, Sheet schema, idempotency, LockService, Log tab           | ARCH §5–6    | integration            | F-1        |
| L3-1 | Cart + order summary + coupons + gift options + T&C line                      | CHK-1…6, 11  | frontend               | F-5        |
| L3-2 | `order.create` with total re-check; OrderItems; Customers                     | CHK-1, OPS-6 | integration            | F-5, F-6   |
| L3-3 | Order-placed screen + UPI pay + client error log                              | CHK-7/8      | frontend               | L3-1, L3-2 |
| L3-4 | Over-limit cart → quote request                                               | CHK-10       | frontend + integration | L3-1, L4-2 |
| L8-2 | Shipping & Returns, Privacy, Terms pages                                      | PG-1/2, Q-19 | frontend               | owner text |

### R3, part 2: requests and owner operations

| ID   | Task                                                        | Req          | Owner                  | Depends on |
| ---- | ----------------------------------------------------------- | ------------ | ---------------------- | ---------- |
| L4-1 | Custom-order form + photo compression + Drive upload        | REQ-1/2/4    | frontend + integration | F-6        |
| L4-2 | Bulk/corporate request (MOQ, quote, 10-day validity)        | REQ-3        | frontend + integration | L4-1       |
| L6-1 | Log off-site order (menu) + payment-link generator + `/pay` | OPS-1/2      | integration + frontend | F-5, F-6   |
| L5-1 | Order-status page (Speed Post consignment + tracking link)  | PST-1, OPS-8 | frontend + integration | F-6        |
| L6-2 | Receipt and label PDFs (no GST fields)                      | OPS-4/5      | integration            | F-6        |
| L6-3 | Dashboard (full METRICS spec)                               | OPS-7        | integration            | L3-2, L6-1 |

## Release R4 → `v2.3.0`: growth

| ID    | Task                                                                                                                                                   | Req         | Owner                  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | ---------------------- |
| L2-2  | Capacity remaining                                                                                                                                     | CMP-4       | integration            |
| L1-3  | Combos + personalisation                                                                                                                               | CAT-4/5     | frontend + data        |
| L5-2  | Reviews + customer photos                                                                                                                              | PST-2       | frontend + integration |
| L7-2  | Meta / Google product feed (Google free listings now Should)                                                                                           | RCH-1/2     | data                   |
| SEO-D | Evergreen guides (3–5) + festival page refresh                                                                                                         | SEO-6       | content + seo          |
| SEO-E | Launch: Search Console + Bing Webmaster Tools, sitemap submit; first monthly search test matrix                                                        | SEO-7/9     | owner + seo            |
| SEO-F | AI crawlers: owner checks Cloudflare AI Crawl Control on the `embox.in` zone; robots.txt groups per AI-1; "Good to know" blocks; AI referral reporting | SEO-11/12   | owner + seo + frontend |
| PST-3 | Loyalty tier-1 flag + reward codes                                                                                                                     | PST-3, Q-10 | integration            |
| PG-3  | Playful "Keep" items                                                                                                                                   | PG-3        | frontend               |

Each release: QA acceptance pass → owner UAT on a real phone → PR `v2` → `main` → tag.

State and history live on the GitHub board (D-109) and in `work/release-r1/`.
