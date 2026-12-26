# Launch sprint: R2 + R3 + R4 in one release (23–26 Dec 2026)

Written by Cowork on 23 Dec from the decisions log (D-01…D-133), BACKLOG 0.7, REQUIREMENTS, the
LLDs, SECURITY.md, the R2 plan and briefs in `work/R2/`, the PR #79 review and the kit history.
The lead owns this file from now on: it may reorder, split or add tasks (log changes in STATE.md),
but not drop a requirement without a DEFAULTS row saying why.

## How we got here (read once)

- **Oct:** requirements, HLD and seven LLDs approved (D-21…D-68). Tier 0 on purpose: static Astro +
  Apps Script + Sheet (D-01, D-31). Custom orders are requests, never priced on site (D-04).
- **Oct–Nov:** agent kits v1→v3: role scopes and hooks (D-69), Sonnet by default after Opus burned
  the limit (D-72), gated workflow (D-85).
- **Dec, kit v4:** owner tests releases, agents review code (D-92…D-100). R1 took about a week
  longer than needed because the lead drifted into photo edits and content (lesson → D-133 and kit
  v4.1's focus gate).
- **18–20 Dec pivots:** D-110 made R1 a preview without checkout; D-132 corrected it: V2 is about
  product variety; launch = R1 + R2 + all of R3; one release at a time.
- **22 Dec review of PR #79:** solid code; design drift from the mockups that no step caught; no CI.
  Fixed by the lead in R1-PARITY.
- **23 Dec, this kit:** the owner wants everything (R2, R3 **and** R4) finished before Saturday,
  one big release after #79, defaults instead of questions, Opus lead, test Apps Script pushed by
  the lead. Nothing goes to production through agents.

## Rules for this plan

- **Build the frameworks, not the content (owner, 23 Dec).** Combos, sets, collections, festivals,
  seasons, personalisation and any product grouping ship as **data-driven features** that a
  non-technical person turns on by editing `src/data/products.json` (or the config/Sheet a task
  names) and adding images, never by changing code (hard rule 3). Agents add **no real products,
  combos, sets or festival line-ups** (D-133). Each feature must:
  1. work from data alone: a new combo/collection/festival entry appears on every page it belongs to
     (listing, filters, landing page, sitemap, feed, structured data) after a build;
  2. hide cleanly when there is no data: no empty tile, page, filter chip, nav link or sitemap entry
     until at least the minimum exists (e.g. combo pages need ≥ 3 products, D-54 R-3);
  3. be proven by **test fixtures** (in `tests/` or `e2e/fixtures/`), not by entries in the real data;
  4. fail the build with a plain-English error when an entry is wrong (`npm run check:content`:
     "combo `diwali-set` includes `abc`, which is not a product slug");
  5. be documented in the owner guide (CONTENT-FW) with a copy-paste example.

- Branch `release/launch` from `v2` after #79 is merged. Every task PR targets it.
- **O** = run the worker on Opus (`model: "opus"`). Others use their own model.
- **Testers** (D-112, kept): UI = device + look; money/data/security/Apps Script = all five + tk-qa;
  release pass = everyone, 2 wildcard rounds each.
- **Files:** tasks in the same wave must not edit the same files. Where they might, the note says
  who goes first.
- Every UI task: mockup exists or tk-design draws one first (lead approves, DEFAULTS row), then
  parity check before PR. Every risky task: threats from `work/release-launch/THREATS.md` listed in
  its brief, a test per threat.
- Existing briefs in `work/R2/` are reused (correct paths first, see `work/R2/SPRINT-2-PLAN.md`).

## Wave 0 — set-up (lead, first hour)

| ID | Task | Who | Notes |
| --- | --- | --- | --- |
| LS-0 | Cut `release/launch`; create `work/release-launch/` STATE.md, DEFAULTS.md (seed below), LATER.md | lead | branch `task/lead-launch-setup` for the files |
| LS-GAP | Gap review: REQUIREMENTS (all Must/Should) and NFR-1…9 vs this plan; add missing tasks to Now | lead **O** | 30 min, not a report: output = new rows here + NOW.md |
| SEC-TM | Threat model for R3/R4: SECURITY.md T1–T15 mapped to tasks, new threats for uploads, pay links, status lookup, reviews, publish hook → `work/release-launch/THREATS.md` | tk-security **O** | docs only; blocks R3 risky briefs |

Seed DEFAULTS.md with: Q1 promo bar kept but one discount signal per card, ₹79 strike **dropped**
(shipping always free shows plain "Free"); Q2 checkout in scope (it is R3); Q3 home tiles follow the
mockup (Gifts & combos tile hidden until R4 combos exist); Apps Script stays plain `.gs`, no TS
build (D-29 spike skipped); collections for L1-4 = Rakhis + one per Type that has ≥ 3 products.

## Wave 1 — foundations (R2 start + R3 core)

| ID | Task | Who | Notes |
| --- | --- | --- | --- |
| R2-TESTISO | Late test orders leak into the next test (#78) | tk-qa | brief exists; first, every later run relies on it |
| L7-1 | OG previews, sitemap extension, structured data, UTM capture | tk-frontend + tk-data | brief exists; touches layout head |
| F-5 | Pricing engine + shared fixture: ₹89 shipping (D-06), threshold, tiers, codes, wrap, never stack (D-49) | tk-data **O** | `src/lib/pricing*` only; the fixture is the contract for Apps Script |
| CONTENT-FW | Owner content guide `docs/v2/guides/ADD-CONTENT.md`: add a product, a combo/set, a personalised product, put items in a collection, a festival/campaign and a season; field-by-field table, one copy-paste example each, image sizes and names, how to check (`npm run check:content`, `npm run dev`). Validator error messages in plain English for every field. Kept current by every task below that adds a data field | tk-docs + tk-data | starts in wave 1, each later task adds its section; DES-REL checks it is complete |
| DES-R3 | Mockups for screens with none: bulk request, order placed/pay, order status, `/pay` link page, policy pages, review form, sold-out/notify states | tk-design | follow existing mockup style; lead approves each |
| DEP-1 | Try the two Dependabot bumps, sharp 0.35 (#80) and @astrojs/sitemap 3.7 (#81), in one task. Keep if every suite passes, else LATER.md. The Dependabot PRs are not merged | tk-data | changes the lockfile: runs when no other task touches `package.json`; before L7-1 changes the sitemap |
| CTR-1 | Contract task (gap review): `src/lib/types.ts` and example requests and replies for every action in LLD-05 §3, used by both the client and Apps Script tests; pay-link token, personalisation, reviews with a display name, `site.export` | tk-architect **O** | before F-6 and API-1; examples live in `tests/contracts/` |

## Wave 2

| ID | Task | Who | Notes |
| --- | --- | --- | --- |
| R2-HARDEN | Guards so R1 fixes stay fixed (#77) | tk-qa + tk-data | after R2-TESTISO |
| L2-1 | Campaign config, festival page, countdown, cart warning: a festival = one config entry + `occasion:` tags on products | tk-frontend + tk-data | after L7-1 (layout); fixtures only |
| F-6 | Apps Script router, Sheet schema, idempotency, LockService, Log tab, rate limit + honeypot (NFR-4, T1/T14) | tk-apps-script **O** | uses F-5 fixture; includes a repeatable TEST-sheet migrate/reset (archive old tabs, create the new schema) that runs only when Script Property `ENV` = `test`; run it once before the first push of the new schema |
| API-1 | API client (LLD-05): POST JSON, readable replies (D-30), timeout + retry, WhatsApp fallback (D-26), save-before-send | tk-frontend **O** | `src/lib/api*`; no page edits |
| CI-E2E | The CI browser job is cancelled at its 20-minute limit on every PR (measured 23 Dec, three runs). Make the suite fit without editing the workflow (owner-only): a CI project set and parallel workers that each own a server slot | tk-qa | after R2-TESTISO; same files (`playwright.config.mjs`, `scripts/uat/`) |

## Wave 3

| ID | Task | Who | Notes |
| --- | --- | --- | --- |
| SEASON-1 | Season switch by data (one value) | tk-frontend + tk-data | brief exists; after L2-1; fixtures only |
| VIDEO-1 | Landing link per video | tk-frontend | brief exists |
| PB-1 | Build data pull (`site.export`), shared settings validator, fixtures, `/build.json` | tk-data **O** + tk-apps-script | build must still work with the Sheet unreachable |
| L3-1 | Cart + summary + coupons + gift message/wrap + T&C line; bulk pitch at the soft limit (CHK-12); free-delivery progress (CHK-13); one config switch to WhatsApp-only ordering (T14) | tk-frontend **O** | after F-5, API-1; mockup cart-checkout |
| L3-2 | `order.create` with total re-check; OrderItems; Customers | tk-apps-script **O** | after F-6 |

## Wave 4

| ID | Task | Who | Notes |
| --- | --- | --- | --- |
| L1-4 | Collection pages from tags (saved tag queries in config, CAT-8); hidden when empty | tk-frontend | after SEASON-1 (home tiles); fixtures only |
| L3-3 | Order placed screen + UPI pay + client error log (CHK-7/8) | tk-frontend **O** | after L3-1, L3-2 |
| L3-4 | Over-limit cart → quote request | tk-frontend + tk-apps-script | after L4-2 router action exists; else stub + follow-up |
| L4-1 | Custom-order form + photo compression + Drive upload (type/size checks, T7) | tk-frontend + tk-apps-script **O** | mockup custom-order |
| L8-2 | Shipping & Returns, Privacy, Terms (+ L8-2a AI-background wording, D-107); seller, customer-care and grievance details on contact and policy pages (PG-4), data retention and deletion request (T12) | tk-frontend; text by tk-content draft → tk-brand (D-52) | legal facts = [OWNER] markers |

## Wave 5 — owner operations

| ID | Task | Who | Notes |
| --- | --- | --- | --- |
| L4-2 | Bulk/corporate request (MOQ, quote, 10-day validity) | tk-frontend + tk-apps-script | |
| L6-1 | Log off-site order (Sheet menu) + payment-link generator + `/pay` (token, T3/T4) | tk-apps-script **O** + tk-frontend | |
| L5-1 | Order status page: ref + phone → status + tracking (NFR-3, T4) | tk-frontend + tk-apps-script **O** | no personal data in URLs |
| PB-2 | Publish menu: check, publish (deploy hook), live check, log, restore | tk-apps-script **O** | hook URL lives in Script Properties; agents never set the real one or call it |
| OPS-MENU | Owner Sheet menu and scheduled jobs from LLD-06 §6 and §7 that no other task had: Mark paid, Mark shipped (courier, consignment, tracking link from the courier template, OPS-3, OPS-8), Quote a request (+10 days), Request a review, expire unpaid orders after 3 days (K-7), daily digest, nightly sanity scan | tk-apps-script **O** | after F-6; not at the same time as L6-1 or PB-2 (same menu file) |
| L6-2 | Receipt and label PDFs (no GST fields, D-11) | tk-apps-script | |
| L6-3 | Dashboard per METRICS.md, with email-quota use (NFR-5) and visits from AI assistants by source (SEO-11) | tk-apps-script | |

## Wave 6 — R4 growth

| ID | Task | Who | Notes |
| --- | --- | --- | --- |
| L2-2 | Capacity remaining (CMP-4) | tk-frontend + tk-apps-script | |
| L1-3 | Combos/sets + personalisation framework (CAT-4/5, LLD-01 R-3): `includes: [slug…]`, combo price rule, contents shown and linked, personalisation fields per product, order line carries choices to the Sheet; Gifts & combos tile, type page and combo landing pages appear only when data exists | tk-frontend + tk-data **O** (+ tk-apps-script for order lines) | framework + fixtures only; real sets are owner content (D-133) |
| L5-2 | Reviews + customer photos, owner approval before publish (T6, T15) | tk-frontend + tk-apps-script **O** | no fake reviews, ever |
| L7-2 | Meta / Google product feed | tk-data | |
| SEO-A/B | Search-intent map; Type/Occasion landing pages; filter canonical/noindex; image alt text and duplicate-description checks (SEO-5, SEO-6); no product fact that needs JavaScript (SEO-11) | tk-seo + tk-frontend | |
| SEO-F | `robots.txt` per D-57 (allow AI search, block training) + "Good to know" blocks | tk-seo + tk-frontend | Cloudflare dashboard part is Suhas's |
| PST-3 | Loyalty tier-1 flag + reward codes | tk-apps-script **O** + tk-data | last (D-51) |

Moved to LATER.md by default: PG-3 playful items (Could), SEO-D guides (content needs owner
approval), SEO-E Search Console (owner), NFR-8 Prettier (not approved, IN-15), Lighthouse as a CI job (workflow is owner-only), SEO-9 monthly search matrix (owner, after launch).

## Wave 7 — hardening and release (all must finish)

| ID | Task | Who | Notes |
| --- | --- | --- | --- |
| SEC-REL | Whole-release security review: THREATS.md closed one by one, CSP/headers on every new page, `npm audit`, no personal data in logs or build, retention (T12), backup (T13) | tk-security **O** | blocks the release PR |
| ROB-1 | Robustness pass: every network call has timeout, retry, visible error and fallback; double-submit and offline tests; weekly Sheet backup, keep 8 (LLD-06 §7, T13); quota guard (NFR-5); owner menu item to erase one customer's data on request (T12) | tk-apps-script **O** + tk-qa | |
| NFR-PASS | Lighthouse mobile ≥ 90 (NFR-1), island size ≤ 15 KB gzipped, WCAG AA (NFR-2), 320–430 px matrix and screenshot baseline (NFR-9) on every page | tk-qa | |
| DES-REL | Mockup parity table for every page + `/unslop` audit-only + `check:ui` | tk-design | release-merge §3c |
| MIG-1 | Production migration kit for Suhas: Sheet schema migration script (dry-run first), Script Properties list, order of steps | tk-apps-script **O** | Suhas runs it; agents never touch production |
| LAUNCH-CHK | Owner launch checklist: production Apps Script, MIG-1, Cloudflare env vars and deploy hook, Search Console, AI Crawl Control, repo private decision, photos/content, `[OWNER]` markers, DEFAULTS review | lead | `work/release-launch/LAUNCH-CHECKLIST.md` |
| REL | Release pass (all testers), UAT.md, release PR into `v2` with the Cloudflare preview link | lead + tk-qa | stop: tell Suhas |

## Order rule when something blocks

Blocked task → write it in STATE.md, pick the next unblocked task in the same or next wave.
Never idle while a later wave has unblocked work; never start side work.
