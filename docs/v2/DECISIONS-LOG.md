# Tantu Kala v2 — Decisions & Inputs Log

**Purpose:** a running, fact-only record of what Suhas has actually said/decided during the
v2 planning conversations (post-Rakhi-2026), for both of us to refer back to. This is not a
place for Claude's own suggestions or unconfirmed ideas — those stay in chat until Suhas
confirms them, at which point they get logged here. Anything marked **OPEN** is a known gap,
not yet decided.

Companion doc: `docs/PRODUCT-EVOLUTION.md` (the earlier, pre-v2 "season wind-down" plan —
still relevant, being superseded/extended by this conversation).

## Decision register (index for agents — newest decisions win)

Agents: quote the full entry below (not this summary) in task briefs. Status: D = decided,
P = provisional (owner said "for now"/intuition-based).

| ID   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Status   | Date                   | Affects                                                            |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- | ---------------------- | ------------------------------------------------------------------ |
| D-01 | v2 on tier 0 (static + Apps Script + Sheets/Drive); tier-1 functions = future expansion                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | D        | 6 Oct                  | ADR-001, all                                                       |
| D-02 | v1 frozen as tag `v1.0.0` + Release; v2 on its own branch, same repo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | D        | 6 Oct                  | ADR-002                                                            |
| D-03 | Two-facet catalog: Type (≥1) × Occasion (0+, none = Everyday)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | D        | Sep                    | CAT-1/2                                                            |
| D-04 | Custom orders = request, no price/payment on site                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | D        | Sep                    | REQ-1                                                              |
| D-05 | Request photos → Google Drive via Apps Script                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | D        | 6 Oct                  | REQ-2, ADR-003                                                     |
| D-06 | Standard shipping ₹89 (incl. packaging); free above ~₹500–700                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | D/P      | 6 Oct                  | CHK-2                                                              |
| D-07 | Over size class/cart limit → bulk/corporate quote (MOQ, private rates), quote valid 10 days                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | D        | 6 Oct                  | CHK-10, REQ-3                                                      |
| D-08 | Full advance payment; non-refundable unless not yet made or T&C allows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | D        | 6 Oct                  | CHK-11                                                             |
| D-09 | Discounts = auto order-value tiers + festival codes + loyalty codes; values later                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | D        | 6 Oct                  | CHK-3                                                              |
| D-10 | Gift message ≤ 500 chars; wrap fee ~₹30                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | D/P      | 6 Oct                  | CHK-4                                                              |
| D-11 | Not GST-registered; receipts, not GST invoices                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | D        | 6 Oct                  | OPS-4                                                              |
| D-12 | India Post Speed Post default courier                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | D        | 6 Oct                  | OPS-8                                                              |
| D-13 | Brand = art from threads: crochet, macramé, pipe cleaner                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | D        | 6 Oct                  | copy, tags                                                         |
| D-14 | Diwali goal ₹1 lakh pure product sales, 6 Oct–8 Nov, not a must                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | D        | 6 Oct                  | METRICS                                                            |
| D-15 | Built by parallel Claude Code agents; delivered in phase releases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | D        | 6 Oct                  | workflow                                                           |
| D-16 | v2 doubles as lead-engineer training; notes in git-ignored `docs/learning/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | D        | 6 Oct                  | workflow                                                           |
| D-17 | No payment gateway in v2                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | D        | 7 Oct                  | CHK-9                                                              |
| D-18 | Stamp-card loyalty deferred until must-haves ship                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | D        | 8 Oct                  | PST-3a                                                             |
| D-19 | Filter behaviour must handle all six "hidden product" cases (REQUIREMENTS CX-4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | D        | 8 Oct                  | CAT-2a/b                                                           |
| D-20 | Every task brief carries its context notes and quoted decisions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | D        | 8 Oct                  | AGENT-WORKFLOW                                                     |
| D-21 | High-level design accepted: 5-layer frontend, filters in URL, cart in localStorage, Apps Script as site backend re-checking totals via `/pricing.json` (v1 pattern kept)                                                                                                                                                                                                                                                                                                                                                                                           | D        | 9 Oct                  | SYSTEM-DESIGN                                                      |
| D-22 | Upgrade Astro/Tailwind during the redesign if a verification task shows it's manageable (H-2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | D        | 9 Oct                  | F-0 (new)                                                          |
| D-23 | Filters computed client-side over a build-time product index (H-3)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | D        | 9 Oct                  | CAT-2                                                              |
| D-24 | Settings pulled from the Sheet at build time; products stay in JSON for now (H-4 / ADR-005)                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | D        | 9 Oct                  | ADR-005                                                            |
| D-25 | Separate test Sheet + test Apps Script deployment for development (H-5)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | D        | 9 Oct                  | env setup                                                          |
| D-26 | WhatsApp fallback in the API client for any backend failure (H-6)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | D        | 9 Oct                  | integration                                                        |
| —    | H-1 island approach (plain TS vs Preact vs React) — **open**, under discussion                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | —        | 9 Oct                  | frontend                                                           |
| D-27 | L-1: Preact (TSX) for stateful islands, plain TS for tiny ones                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | D        | 9 Oct                  | frontend                                                           |
| D-28 | L-2: Vitest + Playwright, dev-only (ADR-006 to write)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | D        | 9 Oct                  | testing                                                            |
| D-29 | L-3: Apps Script written in TS, bundling shared `pricing.ts` (pending build spike)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | D        | 9 Oct                  | backend                                                            |
| D-30 | L-4: backend replies must be readable; retire v1 `no-cors` fire-and-forget (pending spike)                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | D        | 9 Oct                  | integration                                                        |
| D-31 | L-5: tier 0 reconfirmed for v2; design for Workers + D1 later                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | D        | 9 Oct                  | ADR-001                                                            |
| D-32 | L-7: device support = Android first (stakeholders use varied Android phones), Chrome/Samsung Internet + Instagram/WhatsApp in-app browsers; iOS Safari supported                                                                                                                                                                                                                                                                                                                                                                                                   | D        | 9 Oct                  | NFR, QA                                                            |
| D-33 | L-6: security owner-checklist run after HLD + LLD; threats/controls in `SECURITY.md` used as LLD design inputs                                                                                                                                                                                                                                                                                                                                                                                                                                                     | D        | 9 Oct                  | SECURITY                                                           |
| D-34 | All accounts owned by Suhas, mostly personal (B7)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | D (fact) | 9 Oct                  | SECURITY, runbooks                                                 |
| D-35 | ~~Claude Pro plan; usage-window limits acceptable; quality over consumption → role agents on strongest model, high effort (B5)~~ — **superseded by D-72 (21 Oct)**                                                                                                                                                                                                                                                                                                                                                                                                 | D        | 9 Oct                  | agents                                                             |
| D-36 | GitHub Projects board maintained by agents; lead plans/assigns within owner-approved release scope; owner watches the board (A6)                                                                                                                                                                                                                                                                                                                                                                                                                                   | D        | 9 Oct                  | workflow                                                           |
| D-37 | Add design-expert agent (`tk-design`); Claude added architect, security, docs and content roles (proposed)                                                                                                                                                                                                                                                                                                                                                                                                                                                         | D / P    | 9 Oct                  | workflow                                                           |
| D-39 | One formatting standard for owner, agents and Cowork; phase 1 config active (`.editorconfig`, `.prettierrc.json`, `.prettierignore`); phase 2 tooling on `v2` pending owner OK for dev deps                                                                                                                                                                                                                                                                                                                                                                        | D / P    | 9 Oct                  | FORMATTING.md, S-9                                                 |
| D-40 | Business goal: appear on relevant searches; SEO and content managed deliberately and verified across many query types (SEO.md, SEO-1…9, `tk-seo` agent proposed)                                                                                                                                                                                                                                                                                                                                                                                                   | D        | 9 Oct                  | SEO                                                                |
| D-41 | Location (Q-21): handmade by the founder (Suhas's sister) in Delhi; delivery only, no shop of its own; store run from Pune. **Amended by owner 21 Oct:** may later supply a few relevant shops to increase sales (stockists); this does not change the online store. No Google Business Profile (online-only brand = ineligible; stockists don't change that — they are third-party shops)                                                                                                                                                                         | D (fact) | 10 Oct; amended 21 Oct | SEO, CX-11, IN-22                                                  |
| D-42 | Domain (Q-22): stay on `tantukala.embox.in`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | D        | 10 Oct                 | SEO                                                                |
| D-43 | Languages (Q-23): English first; regional languages welcome only as real visible pages when demand is shown (SEO-10)                                                                                                                                                                                                                                                                                                                                                                                                                                               | D        | 10 Oct                 | SEO                                                                |
| D-44 | Agents are hired for years of maintenance, not just v2: new roles must map to recurring work (`OPERATIONS.md`)                                                                                                                                                                                                                                                                                                                                                                                                                                                     | D        | 10 Oct                 | workflow                                                           |
| D-45 | Roster + `OPERATIONS.md` approved: `tk-brand` (text + image reviewer) separate from `tk-content` (writer, incl. page/block text on request) and `tk-seo`; maintenance calendar                                                                                                                                                                                                                                                                                                                                                                                     | D        | 10 Oct                 | workflow                                                           |
| D-46 | Q-24: Tantu Kala = sister's business; Suhas owns embox and lends domain + merchant UPI/bank account; payee name shown to customers is embox's (CX-10)                                                                                                                                                                                                                                                                                                                                                                                                              | D (fact) | 10 Oct                 | legal pages, checkout                                              |
| D-47 | `CI-CD.md` approved for now; agents improve it as work starts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | D        | 10 Oct                 | CI/CD                                                              |
| D-48 | `SEO.md` approved for now; agents improve it as work starts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | D        | 10 Oct                 | SEO                                                                |
| D-49 | Q-18: discounts never stack (revisit only if a real case appears)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | D        | 10 Oct                 | CHK-3                                                              |
| D-50 | Q-20: sold-out products stay visible in filters                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | D        | 10 Oct                 | CAT-2a, CX-4                                                       |
| D-51 | Q-10: loyalty is the last requirement; v2 launches without it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | D        | 10 Oct                 | PST-3                                                              |
| D-52 | Q-19: T&C/policy text drafted by agents (content → brand), approved by Suhas                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | D        | 10 Oct                 | PG-2                                                               |
| D-53 | **HLD closed**; next phase = LLD                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | D        | 10 Oct                 | all                                                                |
| D-54 | LLD-01 routes approved: R-1 `jewellery`; R-2 permanent `/occasions/<slug>/` festival pages; R-3 occasion-first combo pages (≥ 3 products); R-4 material via collection pages (which materials: pending); R-5 sold-out live, discontinued/hidden → 301 to primary type; R-6 `/cart/` single checkout URL, noindex; R-7 keep `/shop/rakhis/` and `/occasions/raksha-bandhan/` with different content                                                                                                                                                                 | D        | 11 Oct                 | LLD-01                                                             |
| D-55 | AI-search approach accepted (`SEO.md` §7, SEO-11/12, T14/T15); crawler policy AI-1 still pending (IN-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                           | D        | 12 Oct                 | SEO                                                                |
| D-57 | AI-1: allow AI search and user-triggered crawlers; block AI training crawlers (robots.txt + Cloudflare AI Crawl Control)                                                                                                                                                                                                                                                                                                                                                                                                                                           | D        | 12 Oct                 | SEO-12                                                             |
| D-58 | R-4: material collection pages for crochet, macramé and pipe cleaner, each built only with ≥ 3 products                                                                                                                                                                                                                                                                                                                                                                                                                                                            | D        | 12 Oct                 | LLD-01                                                             |
| D-60 | Location wording (owner's final say): **"Handmade in Delhi & Pune"** on brand pages and footer                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | D        | 12 Oct                 | CX-11, footer, About                                               |
| D-61 | LLD-02 components approved: C-1 shared UI pieces in Preact rendered static by default; C-2 filters work on cards already in the page; C-3 checkout = one island/state machine; C-4 zero-JS menu/drawer/gallery/FAQ/effects; C-5 keep v1 image pipeline; C-6 approved reviews pulled at publish time                                                                                                                                                                                                                                                                | D        | 12 Oct                 | LLD-02                                                             |
| D-62 | LLD-03 filters approved: F-1 "Also good for…" group for any-occasion pieces; F-2 zero-result chips dimmed with a reason; F-3 featured = file order, optional `addedOn` for Newest; F-4 build fails on missing type/unknown tag, warns on no occasion; F-5 anonymous dead-end events; F-6 combo pages count explicit tags only                                                                                                                                                                                                                                      | D        | 12 Oct                 | LLD-03                                                             |
| D-63 | Mobile first and bug-free on every screen: `MOBILE-UX-STANDARD.md` (test matrix, rules); `tk-design` designs at 360 px first; screenshot regression at 320/360/412/768/1280                                                                                                                                                                                                                                                                                                                                                                                        | D        | 12 Oct                 | design, frontend, QA                                               |
| D-64 | LLD-04 checkout approved: K-1 wait for server confirmation before the pay screen; K-2 keep whichever offer saves more; K-3 order offers apply only to full-price items; K-4 gift wrap once per order; K-5 free delivery judged after the offer; K-6 form details remembered only for the open tab; K-7 unpaid orders expire after 3 days (owner WhatsApp reminder on day 1)                                                                                                                                                                                        | D        | 12 Oct                 | LLD-04, pricing                                                    |
| D-65 | LLD-05 API client approved: A-1 all calls POST with JSON body (nothing personal in URLs); A-2 save request text first, upload photos one by one; A-3 one automatic retry for writes with the same key; A-4 WhatsApp fallback on failed orders/requests; A-5 anonymous events batched in the background. Data-in-transit security section added (§10a) at owner's request                                                                                                                                                                                           | D        | 12 Oct                 | LLD-05                                                             |
| D-66 | LLD-06 backend approved (owner "ok next", 12 Oct): B-1 random order refs `TK-YYMMDD-XXXX`; B-2 minimal owner emails; B-3 random token on pay links; B-4 separate test/prod scripts deployed by owner via clasp; B-5 owner edits only status/tracking/notes columns; B-6 minimal OAuth scopes. B-7 retention → IN-17                                                                                                                                                                                                                                                | D        | 12 Oct                 | LLD-06                                                             |
| D-68 | LLD-07 build & publish approved (owner "I approve p1-p5 all", 13 Oct): P-1 settings and approved reviews reach the site via a **Publish** button in the Sheet that triggers a Cloudflare rebuild; P-2 products, photos and page text stay in Git with review; P-3 the UPI ID never lives in the Sheet — changing it needs a reviewed code change; P-4 test Sheet publishes to the preview site first, production Sheet to the live site; P-5 every publish keeps a snapshot for one-click restore                                                                  | D        | 13 Oct                 | LLD-07, PB-1, PB-2                                                 |
| D-67 | Docs restructure (owner request, 12 Oct): design files in `docs/design/` (`mockups/`, `concepts/`); v2 docs grouped into `product/`, `architecture/`, `standards/`, `process/`; this log moved to `docs/v2/DECISIONS-LOG.md`; superseded docs in `docs/v2/archive/`; v1 tracked docs unchanged                                                                                                                                                                                                                                                                     | D        | 12 Oct                 | docs, agent paths                                                  |
| D-69 | Per-agent permission model approved (owner, 13 Oct: "looks fine… not fully confident but trusting you"): default-deny write scope per role, read-only shells for reviewer/security/docs/SEO, owner-only rules files and install kit (AGENT-WORKFLOW §2, `policy.mjs`). Because many target folders don't exist yet, it is **verified in use**: S-8 smoke tests, then the lead reports every blocked edit during the first R1 tasks and proposes scope fixes to the owner                                                                                           | D        | 13 Oct                 | agents, hooks, IN-19                                               |
| D-70 | Agents act on GitHub as a separate machine account `tantu-kala-bot` (now **CommitKitten**, 22 Oct; owner created it, 13 Oct): collaborator with push access, classic token scoped `repo` + `project` only, no bypass on any ruleset; the owner reviews, approves and merges as himself. Token lives only in the git-ignored `.claude/settings.local.json`; hooks refuse GitHub commands when it isn't loaded and block printing it; only the lead updates the board                                                                                                                              | D        | 13 Oct                 | IN-21, guardrail #27, INSTALL §1b                                  |
| D-71 | Task branches are named `task/<task-id>-<slug>` (was `v2/<task-id>-<slug>`): git can't hold a branch `v2` and branches `v2/…` at the same time — found 13 Oct while testing the install. Integration branch stays `v2`. Proposed by Cowork; **confirmed by the owner 22 Oct**                                                                                                                                                                                                                                                                                                   | D        | 13 Oct                 | GIT-STRATEGY, ADR-002, INSTALL, hooks                              |
| D-73 | Packaging sticker (PK-1): one brand sticker for the clear product packs, used across the whole product experience: home deliveries **and** third-party stalls that choose to stock the products. Not our shop; D-41 ("no shop") still holds | D | 21 Oct | PK-1, CX-1, CX-11 |
| D-74 | Packs say nothing about where pieces are made. D-60 ("Handmade in Delhi & Pune") stays scoped to brand pages and footer | D | 21 Oct | PK-1, D-60 |
| D-75 | Packs carry branding only: no legal-declaration label, and no professional check of packaging; review is by the owner and the review agents. Scope: packaging only (IN-05, the website's legal pages, is unchanged) | D | 21 Oct | PK-1 |
| D-76 | Sticker content: Instagram handle `@tantu_kala_` yes; no material word; no QR on the main sticker. A separate website-QR variant may be proposed for the owner's review | D | 21 Oct | PK-1 |
| D-77 | New tagline (BR-2) replaces "Handmade crochet, knotted with love" on the website **and** packaging; it names no material. Wording: owner to choose (IN-23) | D | 21 Oct | BR-2, `site.mjs`, Footer, Seo, PK-1 |
| D-78 | No vector logo exists; it may be recreated as a vector redraw. A redraw becomes the official logo only after the owner approves it (IN-25) | P | 21 Oct | PK-1, `public/brand/` |
| D-79 | "Thread" is not a material under D-77 (IN-26). Tagline = **"Art made from threads"** (IN-23) | D | 21 Oct | BR-2, PK-1, D-77 |
| D-80 | Round seal A (40 mm) on every pack; header tag B only for stalls that hang packs on pegs (IN-24); band C dropped | D | 21 Oct | PK-1 |
| D-81 | Vector logo redraw + small mark approved **for pack printing only** (IN-25); before master use, the cords under the bands are redrawn | D | 21 Oct | PK-1, D-78 |
| D-82 | No QR on packs for now; revisit when the domain is permanent (CX-10) | D | 21 Oct | PK-1, D-76 |
| D-83 | **Seal A approved for print with the tagline in ALL CAPS** ("ART MADE FROM THREADS"). Header tag B kept on record for future use, not printed now. Deliverables: single-sticker PDF + A4 sheet PDF | D | 21 Oct | PK-1, D-80 |
| D-72 | Token budget (owner "go", 21 Oct — Opus on every agent was exhausting the usage limit): agents on Sonnet (reviewer/security high effort; builders, design, content, brand, SEO medium; docs low); `tk-architect` stays Opus/high; lead defaults to Sonnet/medium, Opus for planning/release sessions; the lead passes `model: opus` only for the Opus list (F-5, F-6S, LLD/contract changes, release security review, bug surviving two fixes) or on owner request; no Haiku; agents read the brief + named sections instead of whole docs; max two agents at once | D        | 21 Oct                 | agents, CLAUDE.md, AGENT-WORKFLOW §1, write-task-brief, TASK-BRIEF |
| D-84 | Test dependencies (ADR-006, owner 23 Oct: "I approve ADR-006 option A (Vitest now, Playwright later)"): Vitest is approved now as a dev-only dependency; Playwright is approved in principle (D-28) and is installed only with the first end-to-end task, after the preview setup (S-4 / CI-2) exists. Prettier (IN-15) and `typescript` / `@astrojs/check` are not covered. The owner regenerates `package-lock.json` (agents cannot run installs) | D | 23 Oct | F-7, testing, ADR-006 |
| D-85 | Kit v3 gated workflow (owner, 29 Oct): G0 brainstorm → G1 brief → G2 plan → G3 build → G4 verify → G5 review → G6 learn; `.claude/hooks/gate-check.mjs` blocks worker code edits until `work/<task>/plan.md` has `Approved:` and blocks `gh pr create` until `verify.md` says `Result: PASS` and `review.md` says `Verdict: approve`. Permission rules unchanged; 17 new in-house skills (PR #33) | D | 29 Oct | CLAUDE.md, AGENT-WORKFLOW, hooks, skills |
| D-86 | New agents (owner, 29 Oct): `tk-social` drafts to `marketing/` and never posts (owner fills `Approved:`); `tk-analyst` writes to `docs/v2/analysis/`, read-only shell, web research. Both on Sonnet (D-72). Board gets role options `social`, `analyst` | D | 29 Oct | agents, AGENT-WORKFLOW §2, board |
| D-87 | Truth files `docs/truth/PRODUCT.md`, `DESIGN.md`, `VOICE.md`, `VOICE-never.txt` **approved by Suhas, 29 Oct**: agents read them before whole docs. VOICE.md stays a placeholder until BR-1 | D | 29 Oct | docs/truth/, CLAUDE.md |
| D-88 | Instagram plugin `instagram-agent@instagram-agent-skill` (MIT, no hooks) is optional; if used, the owner installs it at **local** scope only. Playwright stays deferred (ADR-006/D-84, PR #31) | D | 29 Oct | INSTALL §7 |
| D-89 | Text colours (owner, 29 Oct, IN-31): add three text shades: muted `#6F6053` (5.48:1 on ivory, 4.68 on clay sand; replaces undocumented `#A08D7C` at 2.89), text terracotta `#9A4D2C` (5.48 ivory; white on it 6.05) and text sage `#56634A` (5.81 ivory). Brand terracotta `#B5603A` and sage `#6B7A5E` stay for buttons, bold ≥ 18.66 px text and accents. Ratios computed with the WCAG formula by the lead | D | 29 Oct | DESIGN-SYSTEM §1, truth DESIGN.md, DZ-2a |
| D-90 | Small labels (owner, 29 Oct, IN-32): sentence case, no letter-spacing, ≥ 12 px, emphasis by weight and colour. A design-system change, not a waiver (resolves the DZ-1 tracked-caps question) | D | 29 Oct | DESIGN-SYSTEM, truth DESIGN.md, DZ-2a |
| D-91 | One shared header on every page (owner, 29 Oct, IN-33): logo, a zero-JS menu button (D-61 C-4) and the cart, tap targets ≥ 44 px; drawn once in DZ-2a, built in F-4 | D | 29 Oct | DZ-2a, F-4 |
| D-92 | **Owner tests, agents review** (kit v4). Suhas doesn't review code; he tests each release locally with `UAT.md` and approves with the merge button on the release PR. `tk-reviewer` reviews every task PR, `tk-security` every risky one | D | 17 Dec | review-task, release-merge |
| D-93 | **Release branches** (option 2a). Task PRs go to `release/<name>`; the lead merges them there (local git, squash, one commit per task), resolves simple conflicts, returns logic conflicts to the owning agent, re-tests after each merge, then opens one release PR to `v2`. Hooks: only the lead pushes or switches to `release/*`; workers can't `git merge`; task PRs must target `release/*`; the release PR needs `work/release-<name>/verify.md` PASS + `UAT.md` | D | 17 Dec | GIT-STRATEGY §2a, hooks |
| D-94 | **Brutal-test team.** At least 5 testers per task/PR (`tk-test-journey`, `-breaker`, `-data`, `-device`, `-look`) plus `tk-qa` as test lead; each attacks the whole change from its charters plus 2 seeded wildcard rounds (`pick.mjs`, seed = PR number). The lead may add testers and choose model/effort, never below Sonnet. Up to 3 agents at once when only testers run (else 2, D-72). Fix rounds capped at 3, then the lead decides | D | 17 Dec | brutal-test, verify, agents |
| D-95 | **PR watch.** Check PR comments at ~10 min, ~30 min, ~2 h, then each session; triage AI-reviewer comments (Fix / Won't fix with rule / Ask Suhas); at most 2 bot rounds; humans are always answered | D | 17 Dec | pr-watch |
| D-96 | **Both backends.** Local fake (runs the real `Code.gs`; all attack testing) and the test Google Sheet (Suhas's UAT + one agent smoke run per release; at most 10 `UAT-` orders per run) | D | 17 Dec | testing, release-merge |
| D-97 | **Playwright now** (amends D-84 / ADR-006 option A, and the "stays deferred" note in D-88): Suhas installs `@playwright/test` + Chromium and WebKit | D | 17 Dec | testing, ADR-006, `e2e/` |
| D-98 | **The lead approves briefs and plans** inside the owner-approved release scope; Suhas is asked only for the CLAUDE.md stop list | D | 17 Dec | write-task-brief, write-plan |
| D-99 | **Fold the open PRs** (F-1, F-7, DZ-1, PK-1, ADR-006, R1 wave 1 briefs, status sync, DZ-2 briefs) into `release/r1`; Suhas closes the old PRs only after the release PR merges | D | 17 Dec | release/r1 |
| D-100 | **Test backend** is a fresh test spreadsheet with its own bound Apps Script project, not a second deployment of the production project. **Never use the production Sheet for testing** (builds on D-25) | D | 17 Dec | `.env.development`, UAT, `apps-script/README.md` |
| D-101 | **Product photos** (fact reported by Suhas, 17 Dec): the product in each photo is a real capture of the real piece and is untouched; an AI tool made only the background scene and the lighting. Whether `PRODUCT.md` "real product photos only" needs new wording, and what to do about the marks the tool leaves in the picture, is open | D | 17 Dec | `PRODUCT.md`, product images |
| D-102 | **Fix the smaller checkout bugs in R1** (SD-1 findings): product-page quantity, a cart changed in another tab, a stale or sold-out item in an old cart, "I've paid" lost on reload, pasted phone numbers, visible field errors, large text, screen-reader basics. Amends "checkout logic unchanged". Not included: an order that was not recorded still shows the pay screen (D-30, D-64, R2) | D | 17 Dec | CHK-6, `work/FIX-1/brief.md` Part B |
| D-103 | **Remove the AI marks from the product photos** (Suhas, 18 Dec): the four-point sparkle, the "AI-generated content" label and a burned-in arrow come off; no re-export needed ("I'm happy with the cleanup you do"). Done as task PH-1 on 16 photos, the lead's script on copies, the rakhis untouched. Settles the "marks" half of D-101. Still open (owner): wording of `PRODUCT.md` line 40 against D-101, and whether the site says AI made the backgrounds | D | 18 Dec | `work/PH-1/`, `PRODUCT.md`, product images |
| D-104 | **Live Apps Script stays as it is; the current shop is off** (Suhas, 18 Dec): the shop is Rakhi only and the season is over; no customers are served or promoted until the video content for several seasons and products is ready. The new `Code.gs` is not pasted into the live script. Risk left open on purpose: the live script still accepts a text that starts with `=` as a formula, and the public repo describes it. Suhas can paste the file at any time | D | 18 Dec | `apps-script/Code.gs`, `work/release-r1/MORNING-REPORT.md` |
| D-105 | **Fonts approved** (Suhas, 18 Dec): Fraunces for headlines and Karla for body text; the lead may download the font files and whatever relates to them (licence text) and self-host them. This settles IN-42 and the "Karla proposed" note in `docs/truth/DESIGN.md` | D | 18 Dec | F-3, `docs/truth/DESIGN.md` |
| D-106 | **Tagging is the lead's call** (Suhas, 18 Dec): the lead may put any product under sets, change a category, add a second category or make combos when applying C-1 part 2. This settles IN-41; every choice is listed in `work/C-1/` and can be reversed | D | 18 Dec | C-1 part 2, `src/data/products.json` |
| D-107 | **AI backgrounds are stated in the policies, not on the picture** (Suhas, 18 Dec): the wording that the backgrounds and lighting of product photos are made with AI (the piece itself is real and untouched) goes into the policy or terms pages, never onto an image. `PRODUCT.md` line 40 is to be reworded to match D-101. Settles IN-38 | D | 18 Dec | `docs/truth/PRODUCT.md`, L8-2 policy pages |
| D-108 | **Night work and limits** (Suhas, 18 Dec): the night mode may run past 08:00 when work remains; the lead redesigns the night rules from the logs and keeps them adaptive for two weeks. Until the weekly reset on Saturday 19 Dec (evening, local) the weekly budget is to be used, not held back. When Suhas says he works elsewhere, the lead's share of the 5-hour window stays under 70%; when he says nothing, the whole window may be used. For two hours from 09:00 on 18 Dec the limit of two agents at once is lifted (owner's rule D-72 amended) | D | 18 Dec | `work/release-r1/NIGHT-PLAN.md`, CLAUDE.md token budget |
| D-109 | **Track work on the GitHub Projects board and tickets** (Suhas, 18 Dec): tickets carry the detail, agents comment on their tickets, and the board replaces the status tables in documents over time. Existing docs are reused, no new heavy documents | D | 18 Dec | board, `board-update` skill |
| D-110 | **R1 is a preview storefront without checkout** (Suhas, 18 Dec, approved the lead's proposal): home, catalog, product page, about, contact and 404 in the new look. Moved out of R1: policy pages (L8-2, with the D-107 wording), SEO landing pages (SEO-A/B), the build-time data pull (PB-1), collections (L1-4), the SEO wiring task (L7-1). New order of releases: R1 preview storefront, then a seasons release (season switch, campaign page, video landing links, first non-Rakhi line), then checkout and custom orders, then growth. Reason: no customers are served until multi-season video content exists (D-104) | D | 18 Dec | BACKLOG |
| D-111 | **Preact is approved** (Suhas, 18 Dec; confirms D-27 and D-61) for the islands that need state (`FilterBar`, `AddToCart`, later `CheckoutApp`). ADR-007 records versions, size and rollback. The install changes the lockfile and happens once, on the first branch that needs it, with the lead running it | D | 18 Dec | ADR-007, LLD-02 |
| D-112 | **Lighter tests per task, full team once per release** (Suhas, 18 Dec; amends D-94): a page or UI task gets 2 testers (`tk-test-device`, `tk-test-look`) plus the lead's checks; tasks touching money, customer data or security keep the full 5-tester team; the release pass uses the full team with the 2 seeded wildcard rounds. Reason: a full team per task costs about one 5-hour window, about 12 weekly points. The text in `CLAUDE.md` is the owner's to update | D | 18 Dec | `AGENT-WORKFLOW` §5, brutal-test |
| D-113 | **Old PRs and bot PRs** (Suhas, 18 Dec): the eight open PRs into `v2` (#22, #23, #24, #28, #29, #30, #31, #35) are closed with a note that they are folded into `release/r1` (their branches stay until the release merges); Dependabot PRs #9, #36 and #38 are closed and #17 is left open; the release PR is opened when the pages are built and merged with a merge commit, not a squash. The release PR can only open once `verify.md` and `UAT.md` exist (hook) | D | 18 Dec | `work/release-r1/merges.md` |
| D-114 | **Defaults until confirmed** (Suhas approved the lead's list, 18 Dec): homepage with 3 collections (one large) and one hero button, products second (IN-34); the logo is a Fraunces wordmark (IN-40); product pages say "Made to order" with no day count and leave out size, weight and "No metal" (IN-35). Each shows as a visible `[OWNER]` placeholder; the owner's later answer replaces it | D | 18 Dec | DZ-2b, F-4, L8-1 |
| D-115 | **Node: the latest long-term-support release** (Suhas, 18 Dec). Read on 18 Dec from the Node release index: Node 26 ("Lithium", 26.15.1, 17 Dec 2026). `.nvmrc` says 26 and `package.json` `engines` says `>=26`. To check by the owner: the Cloudflare build must use Node 26 (build setting), or the live build can fail on `engines` | D | 18 Dec | `.nvmrc`, `package.json` |
| D-116 | **A scrum-master agent** (Suhas, 18 Dec): a fresh read-only agent outside the kit's list gathers working data from the board, logs and merges at scheduled times and proposes how sprints, daily check and reviews run from next week. Low priority; the board is the single place for state (D-109) | D | 18 Dec | board, `NIGHT-PLAN.md` |
| D-117 | **Two scrum schedules** (Suhas, 18 Dec, by voice in the session): a daily digest (about 08:44 local, read only) and a Sunday review (about 09:16 local, read only, one comment on ticket 63). They run only while the app is open and the computer is awake; a run that was missed runs at the next launch. Tasks `tantu-kala-scrum-daily` and `tantu-kala-scrum-weekly` | D | 18 Dec | Claude app scheduled tasks, ticket 63 |
| D-118 | **Sprints run Sunday to Saturday** and end at the weekly limit reset (Suhas, 18 Dec, by voice in the session). Sprint 1 therefore closes Saturday 26 Dec, not Thursday 24 Dec. The board milestone title and due date were changed to match | D | 18 Dec | board milestone, scrum schedules (D-117) |
| D-119 | **Owner answer hours** (Suhas, 18 Dec, by voice in the session): he is mostly available from 8 a.m. to 9 p.m. and may be busy with other work; questions can be posed at any time and he answers when he can. The lead batches questions and sends them in that window; a question without an answer does not stop the queue (a default is used and logged, D-114) | D | 18 Dec | `NIGHT-PLAN.md`, `OWNER-INPUTS.md` |
| D-120 | **First season and video line** (Suhas, 18 Dec, by voice in the session): the website is finished first; no video pipeline is ready, so the first video and season are picked later. Until then Rakhi is the season customers land on, and changing it must take one change in a data file (the seasons release, R2, is built for that). The lead does not wait for a video decision | D | 18 Dec | OWN-VIDEO (ticket 59), `L2-1`, `SEASON-1` |
| D-121 | **Owner is working elsewhere; back to normal limit use** (Suhas, 18 Dec about 10:45 local, by voice in the session): the burst of up to 15 agents is over; from now the standard rules of D-108 apply. The lead's share of the 5-hour window stays under 70% (no new agent at 70%), at most two agents at once, light work first, and the owner's use of the limit comes before the weekly target. He will say when he is free again | D | 18 Dec | `NIGHT-PLAN.md` (Mode now) |
| D-122 | **Slow down** (Suhas, 18 Dec about 12:45 local): the lead is using the limit too fast while he works elsewhere. No new agent starts and no tester pass until he says he is going to sleep or is free; one running agent may finish; the hourly tick only reads usage and reports. Supersedes the two-agent allowance of D-121 for now | D | 18 Dec | `NIGHT-PLAN.md` (SLOW mode) |
| D-123 | **Use the rest of this window** (Suhas, by voice, 18 Dec about 16:10 local, recorded after he said he would not use the limit for the last 20 minutes): spend the remaining part of the current 5-hour window on pending work without asking. Done: the shared device and look tester pass on `task/R1-pages-lead` (two testers, no wildcard rounds). Slow mode (D-122) applies again from the next window reset (about 16:30) unless he says otherwise | D | 18 Dec | `NIGHT-LOG.md` 16:15 |
| D-124 | **Slow until he says go** (Suhas, by voice, 18 Dec about 16:25 local): he is working on other things until the evening and needs the limit. After about 15 minutes from 16:10 (the window reset) no bursts: slow mode (D-122) applies. He will say when to start "powerfully" with many agents on all open work, which is when he feels sleepy. New work such as the cart restyle starts only after he sees a time and token estimate and agrees; the two running testers may finish | D | 18 Dec | `NIGHT-PLAN.md` (SLOW mode) |
| D-125 | **Pick pending work at slow pace** (Suhas, by voice, 18 Dec about 16:30 local, after seeing the cart restyle estimate): the big start (many agents at once) waits until he says go. Meanwhile, once the two running testers and their fixes and merge are finished, the lead may pick the next pending item itself if it fits slow mode: one agent at a time, light work first, no burst, none above 50% of the 5-hour window, testers one at a time. Cart restyle (#51) is the next such item; the negative-badge fix in `src/lib/cart.ts` is its own small task | D | 18 Dec | `NIGHT-PLAN.md` (SLOW mode) |
| D-126 | **Back to the default way of working** (Suhas, 18 Dec late evening, in chat): burst and night mode burn the weekly limit much faster than the hourly one, so the default design applies (one or two agents, the D-121 caps, light work first). The all-out night mode is used only when he says he is going to sleep, and only when he says so. Slow mode (D-122, D-124) ends; its small-steps habit stays the default. | D | 18 Dec | `NIGHT-PLAN.md` (Mode now) |
| D-127 | **Conventional commits everywhere** (Suhas, 18 Dec): every commit and PR title uses the conventional types (feat, fix, docs, test, chore, refactor, perf, ci, build, style), with a scope, so each release's notes can be built from them. Every notable change gets its own typed commit; release PR descriptions group changes by type. Merge commits are left out of the notes. At the last check 206 of 208 non-merge commits since `v2` already conform; the two exceptions are `wip(PH-1)` and one `docs+chore:`. A line for `GIT-STRATEGY.md` is proposed to the owner (owner-only file). | D | 18 Dec | `NIGHT-PLAN.md` (Mode now) |
| D-128 | **The owner controls the queue** (Suhas, 18 Dec): the lead ranks the backlog with a pick list (ticket #64 comment); the owner moves tickets to Ready; the lead picks only from Ready, one after another, when the current one is done. If something the owner did not pick blocks the work, the lead says so and may pick it. Nothing in Ready and nothing pending means nothing starts; work already running finishes at the normal pace. | D | 18 Dec | `NIGHT-PLAN.md` (Mode now) |
| D-129 | **Ticket health checks by the scrum agent** (Suhas, 18 Dec): the daily scrum digest now also checks the health of tickets moving on the board and sitting in the backlog (goal, acceptance criteria, size, priority, release, dependencies, owner inputs; stale tickets; Ready tickets that are not really ready). Read-only; it reports, the lead fixes. | D | 18 Dec | scheduled task `tantu-kala-scrum-daily` |
| D-130 | **Shared limit** (Suhas, 18 Dec): this project never gets 100% of the account limit; he runs other projects by day and by night. The lead watches both the 5-hour and the weekly window at every start and tick. Rule, numbers confirmed by him ("Keep 80%", 18 Dec): no new agent at 5-hour 70% or more or weekly 80% or more (it was 85%); if unsure, wait. | D | 18 Dec | `NIGHT-PLAN.md` (Mode now) |
| D-131 | **Ticket system and pacing** (Suhas, 20 Dec): he no longer moves tickets to Ready. The lead plans sprints with the scrum master and the relevant agents, decides from their input and the rulebook, creates and runs the tickets on the board, then does the work, after he approves the plan (a long-term weekly sprint plan comes first, before extra tickets). He uses none of the limit today, so the lead paces to use the 5-hour and weekly resets well. Subagents run Sonnet 5.5 on low, medium or high effort per task. Scheduled reports drop to at most once a day (the two-hourly tick is now daily at about 10:17). Work must resume after the machine goes offline: state in ticket comments, `work/<id>/progress.md` and `STATE.md`. Replaces D-128 once the plan is approved. | D | 20 Dec | `work/release-r1/SPRINT-PLAN.md` |
| D-132 | **Roadmap correction and launch plan** (Suhas, 20 Dec): D-104 and D-110 were the lead's reading of his 18 Dec words, and the part saying V2 waits for videos is withdrawn. The V1 site already ran for Rakhi. The aim of V2 is more product variety and categories (combos stay in R4), with the landing page ready so its link can be attached to marketing videos later. Launch as soon as the store is ready, within a month of 20 Dec. One release at a time, never in parallel: R1, R2 and all of R3 (he wants every R3 feature at launch so the team's work does not change), each merged into `v2`, then the next release branch is cut from `v2`; R4 after launch. Legal seller details, costing, address, discounts, offers and product facts are collected in a last step before launch. Weekly limit for this project this week: target about 60%, hard stop 75% if reached before Thursday 24 Dec and 85% from Friday 25 Dec (replaces the 80% of D-130 for this week; the 70% 5-hour stop stays). | D | 20 Dec | `work/release-r1/SPRINT-PLAN.md`, BACKLOG |
| D-133 | **Lead focus and owner-only content** (Suhas, 21 Dec): the lead is the senior head of the software team, not the store owner. Product text, descriptions, images, product lists and combo sets are never the lead's or the team's work, not even second priority. Priority order: the store code works very well and the design has no flaws. Any content, image or product-list change becomes a ticket labelled `owner:content` (with `role:owner`) and nobody works it until Suhas says so on that ticket. The scrum master and ticket bots must create such tickets and must not schedule the work. The five description rewrites already approved (#66) were applied once; open wording choices are in #74, #75, #76. | D | 21 Dec | #66, #74, #75, #76 |
| D-134 | **Launch sprint** (Suhas, 23 Dec): R2, R3 and R4 are built before his limit reset on Sat 26 Dec, in one release branch `release/launch` (replaces the "one release at a time, R4 after launch" part of D-132). One release PR into `v2`, tested by Suhas on the Cloudflare preview link. Nothing goes to production through agents | D | 23 Dec | LAUNCH-SPRINT.md, NOW.md |
| D-135 | **Defaults instead of questions** (Suhas, 23 Dec): a missing fact gets a safe default recorded in `work/release-launch/DEFAULTS.md`, reported at the end (replaces "a default is only used after the owner accepted it", D-114 and OWNER-INPUTS, for this sprint). Legal seller details, address, UPI payee, real reviews and photos stay `[OWNER]` markers. D-133 (content is owner-only) stays | D | 23 Dec | DEFAULTS.md, OWNER-INPUTS |
| D-136 | **Limits and tracking** (Suhas, 23 Dec): up to the full weekly limit; no token tracking, no board, no scrum agent, no checkpoint files this sprint (pauses the agent cap of D-72, D-109, D-116, D-117, D-129, D-130 and the limit stops of D-132). Status lives in `work/release-launch/STATE.md` | D | 23 Dec | STATE.md |
| D-137 | **Models and concurrency** (Suhas, 23 Dec): Opus lead; Opus workers for money, checkout, Apps Script, customer data, uploads and security; Sonnet for the rest; testers never below Sonnet 5.5. Up to 4 agents at night, 3 by day | D | 23 Dec | sprint-run |
| D-138 | **Test Apps Script** (Suhas, 23 Dec): the lead pushes the TEST script with the kit push script (hook-enforced, hash-checked to the test project). Production Apps Script, the real Sheet and Cloudflare stay with Suhas | D | 23 Dec | apps-script/, D-100 |
| D-139 | **PR #79 review answers, as defaults** (Suhas, 23 Dec): promo bar kept; one discount signal per card; the struck ₹79 shipping dropped; checkout is in scope (R3); home tiles follow the mockup, with Gifts & combos hidden until combo data exists. Suhas can change any of them in the DEFAULTS review. Default answer to IN-43, IN-44, IN-45 | D | 23 Dec | cards, cart, home tiles |
| D-140 | **Repository visibility** (Suhas, 23 Dec): public until launch, then private. Nothing in Apps Script depends on it | D | 23 Dec | launch checklist |
| D-141 | **Frameworks, not content** (Suhas, 23 Dec): combos, sets, collections, festivals, seasons and personalisation ship as data-driven frameworks that a non-technical person fills by editing product data; they hide when empty, are tested with fixtures, and are documented in `docs/v2/guides/ADD-CONTENT.md` (task CONTENT-FW). Agents add no real products or sets (D-133) | D | 23 Dec | L1-3, L1-4, L2-1, SEASON-1, CONTENT-FW |
| D-142 | **Final whole-code review** (Suhas, 23 Dec): external review happens once, at the end, not per task. From Friday 25 Dec afternoon at the latest: about 6 draft PRs from an empty branch, each one whole feature (under 300 files), for Sourcery only and never merged; in parallel an Opus whole-code review per area and the CodeQL alerts. One Opus triage agent marks every finding fix, later or reject, with a reason checked against this log, THREATS.md and the requirements, and replies on the PR. All Highs and cheap Mediums are fixed in at most 2 rounds; the triage table goes in the release PR. CodeQL Highs are fixed as they appear during the sprint | D | 23 Dec | release PR |
| D-143 | **New home page hero** (Suhas, 29 Dec): the picture of three yarn balls with a crochet hook, edge to edge from 1024 px with the text over its empty left side, and above the text on smaller screens with a closer phone crop. It is the default for every season; a season may have its own scene. This confirms the hero shape and the line "Art made from threads" (the hero part of IN-34). **AI scenes:** they may be used as home page atmosphere only, never as a product photo, and never showing a finished piece or a maker. The terms page says so. Adds to D-101 and D-107 | D | 29 Dec | HOME-HERO, `PRODUCT.md`, `DESIGN.md`, terms page, `src/config/seasons.mjs` |
| D-144 | **Function first, then fresh drawings** (Suhas, 31 Dec): every functional fault known so far is repaired and the whole shop is checked again, with Opus 5.6 for all agents and at most three at once, through the night. After that come fresh drawings, compared with the October ones, for Suhas to approve. The lead may read order emails in his Gmail, only read | D | 31 Dec | PAY-DEVICE, SHOP-FIX, SCRIPT-FIX, QA-SCREENS, DRAW-1 |
| D-145 | **Google may use our pages for its AI** (Suhas, 31 Dec, by voice): `Google-Extended` is allowed, so that the Gemini app can use and name our pages. Changes D-57 for this one name; the other AI training crawlers stay blocked. Google has one switch for both uses, so no condition can be set, and being named is not promised | D | 31 Dec | `robots.txt.ts`, SEO.md §7 |
| D-59 | Ship-from: most parcels ship from Delhi, some from Pune; one location-independent delivery estimate kept for now                                                                                                                                                                                                                                                                                                                                                                                                                                                   | D (fact) | 12 Oct                 | CX-11, shipping copy                                               |
| D-56 | The lead agent also acts as business analyst: validates every requirement and release, owns `OWNER-INPUTS.md` and asks the owner for missing inputs, supervises `tk-docs`                                                                                                                                                                                                                                                                                                                                                                                          | D        | 12 Oct                 | workflow                                                           |
| —    | ~~Proposed 12 Oct: "Handmade in Delhi · Run from Pune" (CX-11)~~ — superseded by D-60 (owner's final say). PG-4 legal seller details still open (IN-05)                                                                                                                                                                                                                                                                                                                                                                                                            | Closed   | 12 Oct                 | CX-11, PG-4 (IN-05)                                                |
| D-38 | Cowork = advisory desk + decision/doc keeper; repo docs are the shared memory (§11 protocol)                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | D        | 9 Oct                  | workflow                                                           |

Notes (9 Oct): Claude added `SECURITY.md` (proposed); fixed a bug in its own draft file-guard hook
(it blocked edits inside Claude-managed worktrees); set `worktree.baseRef: "head"` and
`isolation: worktree` on worker subagents after checking the current Claude Code docs.

---

## Timeline context (verified, not assumed)

- Raksha Bandhan 2026 (per the site's own `rakhiDateISO` config): **Friday, 28 August 2026.**
- This planning conversation is happening **after** Rakhi (session date: Tuesday, 1 September 2026) — the rakhi sales window is over; this is the v2 scoping phase, not a pre-festival
  push.
- No new deployments are in scope while this planning happens. The live site is unchanged.

## Business / payment facts

- **Clarified 10 Oct (Q-24):** the registered proprietorship under Suhas's name and PAN is
  **embox** (Suhas's business). **Tantu Kala is his sister's business**; Suhas lends the
  `embox.in` domain and embox's merchant UPI / bank account during its early stage.
- There is an **older business bank account**, tied to the same business the domain belongs
  to, usable for merchant payment purposes.
- That account already has **multiple UPI IDs created and actively in use**.
- Previously verified (web search, this session — not assumption): UPI merchant (P2M)
  onboarding does **not** require GST below ₹40L turnover; PhonePe for Business / Paytm for
  Business accept individual/sole-proprietor onboarding with just PAN + a bank account.
- **RESOLVED (partially):** Suhas confirmed many of his UPI IDs ARE merchant-registered — on
  PhonePe Business, GPay Business, Amazon Pay Business, etc. Merchant (P2M) VPAs are not
  subject to the ₹2,000 same-device tap-to-pay cap that was hit during Rakhi season.
- **STILL OPEN:** whether the specific VPA currently configured on the live site
  (`sushama.jaybhaye@oksbi` in `site.mjs`) is one of the merchant-registered ones, or a
  personal one — that's a distinct fact from "merchant VPAs exist on this account," and
  hasn't been confirmed yet. To be checked when payment work is picked up.
- **Discounting system — ideas raised (not yet decided):** different auto-applied codes per
  season/occasion; specific codes shared on different platforms (e.g. a code just for
  Instagram); or a visible list of coupon codes with stated eligibility criteria, rather than
  the current single silent auto-applied tier. Not scoped or chosen yet — logged as raised
  ideas for when this thread is picked up.

## Product scope — v2

The catalog expands beyond rakhis to:

- General crochet + pipe-cleaner arts and crafts.
- Decorative items — home decor, car decor, office decor.
- Gifting items and combos.
- Full custom orders, and minor/major customization of listed products.
- Festival-specific lines beyond Raksha Bandhan: Ganesh Chaturthi / Ganpati Bappa (flowers,
  garlands), Navratri, Diwali (gifting, combos).
- Jewelry: crochet earrings, jhumkas, latkans, bracelets.

**Hard material constraint (explicitly stated):** every item across the entire catalog —
jewelry and everything else — is wholly handcrafted using **either crochet (thread) or pipe
cleaner**. No other materials/mediums. Everything is handmade, under the Tantu Kala brand.

## Custom order flow — design decision

The custom order flow is explicitly **not** the existing cart → fixed price → pay-exact-UPI-
amount flow used for catalog products. Instead:

1. Customer submits a **request**, not a transaction — describing what they want in text
   and/or uploading reference images.
2. The request includes the customer's **contact details**.
3. The website's role stops at **capturing/posting the request** — no price is set and no
   payment happens at this stage.
4. The **team reviews the request internally**, then reaches out to the customer directly to
   discuss specifics (feasibility, price, timeline, etc.).
   **Decided (6 Oct 2026, design review — revised same day):** reference photos are uploaded
   through the form to **Google Drive via the existing Apps Script**, linked from the request's
   Sheet row, so text and photos stay together (Suhas: separate places could create conflicts).
   Supersedes the earlier "WhatsApp for now" call. Interpreted as Drive (free) rather than a
   Google Cloud Storage bucket (needs billing) — pending Suhas's confirmation.
   **Decided (6 Oct 2026):** standard orders carry a shipping charge; it can be waived by coupon
   code or above an order-value threshold. Shipping must be final before UPI payment.

5. That follow-up conversation can happen over **any channel** — website, email, phone call,
   WhatsApp, or others — not fixed to one.

## Catalog & category structure — decisions so far

- A product **can belong to multiple categories, or just one** — not a strict single-parent
  taxonomy. The exact primary category set is still being figured out (in progress, joint).
- **Material (crochet vs. pipe-cleaner) is explicitly NOT a browsable/filterable facet for
  customers, at least for now** — even though it's a real fact about every product (see
  material constraint above), it stays internal, not customer-facing navigation.
- Full custom orders **will not live inside the catalog** — reconfirmed; it's a separate flow
  (see Custom order flow section above), not a category customers browse into.
- **Two-facet model confirmed:** categories split into **Type** (what kind of thing it is)
  and **Occasion** (what festival/event it's for), assigned independently — a product can
  carry one or both.
- Both the Type list and the Occasion list are **explicitly extensible** — Suhas expects them
  to expand or merge over time, including during ongoing brainstorming, not fixed once.
- **Every product must have at least one Type.** Occasion is optional — if unset, it's treated
  as "Everyday" **by default/absence, not as an explicit tag a product carries.**
- **"Everyday" is not a tag a product carries** — it's the fallback interpretation in the UI
  for a product with no occasion tag set. Confirmed.
- **Starting lists confirmed** (extensible later, per above):
  - Type: Rakhis, Jewelry, Home Decor, Car Decor, Office Decor, Gifting/Combos.
  - Occasion: Raksha Bandhan, Ganesh Chaturthi, Navratri, Diwali (+ implicit Everyday).
- **Status: catalog/category structure thread settled** for now, at the brainstorming level
  (data schema / implementation not yet discussed).

## Design — scope, as stated by Suhas

This is explicitly a **whole-brand-identity exercise, starting fresh** — not incremental UI
tweaks. In scope: color palette (open to full redefinition), logo, overall website
structure, and **product photography rules** (a new requirement — guidelines for what kind of
photos get posted for products). The website structure specifically needs to **accommodate
any new category or festival** without being rebuilt each time — connects to the Type/Occasion
category decision above and the pre-existing `campaign` config idea in
`docs/PRODUCT-EVOLUTION.md`. Sub-topics and their order not yet decided.

## Brand direction (design)

Tantu Kala v2 is positioned as a **premium, modern brand** — premium handcrafted gifts,
customizable on request. Festival-specific vibes are allowed **but scoped to their specific
categories/occasions**, not the whole site's baseline identity — the general, default
identity should read premium, not festive. Reference point named by Suhas: **Ferns N
Petals** and comparable brands in the premium-gifting segment, to be explored for palette,
photography style, and layout patterns (not to be copied — a reference for the segment).

**Research done:** a subagent surveyed Ferns N Petals + 3 comparable premium brands (Chumbak,
Nicobar, The Gift Studio), then a second pass closed FNP-specific gaps (Luxe rendering,
precise `getComputedStyle` color extraction — corrected an earlier visual misread that Luxe
was dark/jewel-toned; it's actually pale/cream-toned). Full findings in
`docs/design/BRAND-RESEARCH.md`.

**Design direction — CONFIRMED** (Suhas: "agree to most of the points... nothing to push
back," with one clarification noted below):

- **Palette:** warm, muted, craft-rooted — not generic navy/gold luxury. Desaturate/simplify
  the current bright saffron/maroon festive palette into muted earthy tones (terracotta/rust,
  warm ivory/cream, one restrained gold/mustard accent), anchored on the existing logo brown
  `#4D3126` (a verified, already-premium-reading color) rather than inventing an unrelated
  palette.
- **Typography:** keep Fraunces (existing display serif — already reads premium per
  research) for headlines/logo-type moments. Whether the body font (currently Mukta) should
  change to something quieter is an open exploration, not yet decided — part of the design
  agent's job, not pre-decided.
- **Photography:** two registers — styled/editorial for hero/storytelling (leaning toward
  real-use context: a rakhi actually tied on a wrist, a garland on an actual mandap, earrings
  worn — Claude's judgment call, flagged as such, not settled fact), plain/consistent
  neutral-background studio shots for the catalog grid (needed for coherence across a very
  physically varied catalog — jewelry, car decor, garlands, etc.).
- **Catalog browsing:** cross-cutting filters (Type + Occasion, already decided) rather than
  separate category-silo pages — matches the strongest structural pattern from research
  (Nicobar, The Gift Studio) and directly satisfies "must accommodate any new
  category/festival."
- **Discounting/promo presentation:** avoid heavy stacked "% OFF" badge treatment (correlated
  with a less-premium feel in the research sample) — **CLARIFICATION from Suhas:** the
  current auto-coupon setup ("Extra 20% off over ₹500") was specific to the rakhi season: the
  discounting _system itself_ (not just its visual treatment) is open to being modified for
  v2. This is a separate, not-yet-scoped thread — the design work covers visual restraint on
  promo presentation only, not a redesign of pricing/coupon logic.

**Design system produced, then Suhas: "this looks good for now."** A design agent produced a
concrete palette (8 named hex colors), a body-font proposal (Karla, replacing Mukta —
Fraunces stays as-is), a detailed photography brief, and a visual moodboard. Full spec:
`docs/design/DESIGN-SYSTEM.md`. Rendered visual: `docs/design/moodboard.html`. **Status: approved as
the working direction to proceed with** — Suhas's "for now" is treated as green-lighting it
for use, not as a formality-only sign-off, but it's still open to revision as we build it out
further rather than treated as immutable/final.

**Figma:** a real file now exists — https://www.figma.com/design/vQ6wvtTUB8BU8mOSpE0UTm —
containing the palette and typography scale, screenshot-verified working. Product card/filter
mocks not yet built there (only in the HTML moodboard so far).

## Page-level design mockups — produced, pending review

Four parallel agents each produced a full HTML mockup for one page/flow, all built on the
approved design-system palette/type variables (verified consistent across all four — same 8
hex values, same Fraunces/Karla variable names as `docs/design/moodboard.html`). **Not yet
reviewed or confirmed by Suhas — status is proposal only, per this log's standing rule.**

- `docs/design/mockups/homepage.html` — hero, a theme-first "Shop by collection" grid (6 named
  collections spanning everyday + all four festivals), a secondary flat Type pill strip, a
  dark-Umber 3-step Custom Orders callout, one scoped Rosewood festive strip, a studio-register
  bestsellers grid, and a brand-story section.
- `docs/design/mockups/catalog-nav.html` — sticky header with two separate small Type/Occasion
  dropdowns (not one mega-menu) plus a standalone Rosewood "Custom Orders" pill kept out of
  both dropdowns; catalog page with Type/Occasion filter chips (with counts), an active-filters
  bar with per-filter removal + Clear all, and an in-grid dashed-border custom-order callout
  card as a second entry point.
- `docs/design/mockups/product-detail.html` — for a sample Jewelry + Ganesh Chaturthi product:
  multi-image gallery (main + thumbnails/dots), Type/Occasion tags, a low-weight "minor tweak"
  hint pointing to the existing checkout note field, and a separate heavier Clay-Sand "full
  custom order" card — deliberately distinct from the tweak hint to avoid confusing the two.
- `docs/design/mockups/custom-order.html` — no pricing/cart UI anywhere; a "How this works"
  3-step strip, an explicit "this sends a request, not an order" note, a material-constraint
  callout, description + reference-image upload + optional occasion/date + contact fields, a
  Rosewood (not cart-colored) submit CTA, and a WhatsApp alternate-channel link.

**Note on process:** the homepage agent's own summary briefly mentioned writing then removing
a stray file — verified via `git status --porcelain` immediately after that only the
intentionally-created docs files were present; no stray file was left in the repo.

**Five more page mockups added** (Suhas: "prepare the remaining pages designs as well" —
scoped against the real `src/pages/` inventory in the repo, plus one addition of Claude's own
judgment, flagged as such at the time):

- `docs/design/mockups/cart-checkout.html` — cart review, checkout form, and a distinctly
  separated "Step 2" order-confirmation screen + UPI payment panel (mobile button / desktop
  QR placeholder) — deliberately unmissable given the earlier unresolved production issue
  where a customer didn't clearly land on the order-placed state.
- `docs/design/mockups/about.html` — brand story, the crochet/pipe-cleaner material rule as a
  craft signal, a modest founder narrative (no invented biographical specifics).
- `docs/design/mockups/contact.html` — WhatsApp/email/Instagram channels plus a lightweight
  "form" that's honestly just mailto/wa.me links client-side — no backend, per the
  no-database/no-server hard rule.
- `docs/design/mockups/shipping-returns.html` — accordion-style policy page (shipping, returns/
  exchanges, custom-order terms, payment), explicitly and repeatedly marked as illustrative
  placeholder copy pending the owner's actual policy sign-off.
- `docs/design/mockups/festival-landing.html` — Claude's addition, not explicitly requested: a
  sample Ganesh Chaturthi campaign/landing page to demonstrate the extensible multi-festival
  concept, with the Rosewood festive treatment deliberately scoped to just the hero band and
  occasion tags (not a site-wide reskin), plus a cutoff-date callout and cross-Type product grid.

Re-verified via `git status --porcelain` after writing all five files — repo still shows only
the intentionally-created docs files, nothing stray.

**Status: all 9 mockups (4 original + 5 new) pending review** — not yet confirmed by Suhas.

## Sharing mockups with the team

Suhas asked how to get team/business-partner review on the mockups. Web research (this
session) described claude.ai's consumer "Publish artifact" feature — free on every plan,
produces a public link viewable without a Claude account. **That research turned out not to
apply to this session:** the only artifact tool actually available here (Cowork's
`create_artifact`) was tested and confirmed to just write a local HTML file to Suhas's own
machine (`C:\Users\suhas\Claude\Artifacts\...`) and open it in Cowork's sidebar — no public
URL, not shareable with anyone outside his own Cowork account. This was caught and corrected
in chat rather than left as a wrong claim. **Resolution:** Suhas will share the 9 mockup files
himself (WhatsApp/Drive/email) — no hosted link is being produced for now.

## Playful/creative exploration (separate from the 9 approved mockups)

Suhas asked for fun, playful creative ideas — e.g. a 404 page, small brand-voice touches —
**explicitly as separate files, not alterations to the 9 approved mockups.** Two exploratory
files were added, both clearly flagged in-page as concept-only / not wired into the real site:

- `docs/design/concepts/playful-404.html` — a "this thread got away from us" 404 page with a
  small CSS yarn-ball/unraveling-thread animation and a hover Easter egg ("we dropped a
  stitch too").
- `docs/design/concepts/playful-ideas-sampler.html` — six small hover/micro-interaction demos
  in the existing palette: a logo hover-wiggle, an illustrative "by the numbers" handmade-stats
  strip for About, a personality-touch empty-cart line, a thread-confetti order-confirmation
  concept (not added to the real cart-checkout mockup), a pulse-dot on the "current" festival
  pill, and a hover fun-fact on the material-rule callout.
  These are exploratory/optional — not decided, not part of the 9-page review set.

## Round-1 playful ideas wired in; round-2 brainstorm added separately

Suhas liked the round-1 concept files and said to wire those specific ideas into the real
mockups, while keeping any _further_ brainstorming in a new, still-separate, unwired page.

**Wired into the approved mockups (all 9 pages + new 404):**

- Logo hover-wiggle (the two words nudge slightly on hover) — added to the topbar on all 9
  approved page mockups and the new 404 page, for consistency across the whole set.
- "By the numbers" handmade stat strip + a hover fun-fact on the material-rule line — added to
  `docs/design/mockups/about.html`.
- An empty-cart alternate state (shown as a clearly labeled second screen, not the default) +
  a brief thread-confetti burst behind the order-confirmation checkmark — added to
  `docs/design/mockups/cart-checkout.html`.
- A pulse-dot on the "current" festival pill — added to
  `docs/design/mockups/festival-landing.html`.
- The 404 concept was promoted into a full page mockup matching the other 9 (topbar, footer,
  logo-wiggle included): **`docs/design/mockups/404.html`** — now effectively a 10th approved
  page, pending review like the rest.

**Round 2 — new brainstormed ideas, explicitly NOT wired in:**
`docs/design/concepts/more-playful-ideas.html` — seven new concepts, none implemented anywhere:
a lite CSS-animated "how it's made" mini storyboard, a scrolling fun-facts ribbon, a small
maker's-mark/piece-number stamp on product pages, thread-colour name stories (hover tooltip),
a festival order-cutoff countdown ticker, a corkboard of pinned customer thank-you notes, and a
"spot the handmade variation" hover pairing (ties into the Shipping & Returns variation note).
Clearly flagged in-page as round-2 exploration, separate from both the 9 approved pages and the
round-1 ideas that are now wired in.

## Round 3 — more ambitious interactive brainstorm, still not wired in

Suhas asked for an even more creative/innovative round, explicitly as a collection of new
ideas only (not full pages, not wired into anything) — `docs/design/concepts/round3-innovative-ideas.html`.
Seven working demos, all functional (not just static mockups) but scoped to this one sampler
page: a scroll-linked "unspool the thread" story reveal; a small working gift-box builder with
a live running total; a thread-trail custom cursor effect on hero-style sections; a time-aware
greeting banner that computes a real greeting + illustrative festival countdown from the
visitor's own browser clock; a "knit-in-progress" branded loading-state animation; a click-to-
design mini stitch-pattern tool that ends in a CTA toward Custom Orders (a playful lead-gen
idea, not just decoration); and a gift-combo card where hovering "unties the ribbon" to reveal
its contents. All still inside the existing 8-color palette and Fraunces/Karla type system.
Not decided, not part of the approved page set.

## Working model (operational — how this project runs from here)

Suhas wants Claude to act as the orchestrator: exploring the repo, writing scoped prompts
for sub-agents (design research, building, testing, live-site review, etc.) rather than
doing every task directly. Documentation status: each thread's findings/status should be
captured in durable docs (this log, plus thread-specific docs as they're created), not left
only in chat. See chat for Claude's accuracy caveats on what this actually means
mechanically (sub-agents are task-scoped, not persistent; "continuous" monitoring is
realistically a scheduled recurring check, not real-time) — logged here as the intent, not
yet as a finalized mechanism.

## Sequencing note

Suhas wants to **finalize the product catalog/category structure first**, then move to the
**design/visual aspect** next. Flagged explicitly so the conversation doesn't drift into
design before catalog structure is settled.

**Reconfirmed:** design (including page/flow-level design, not just the palette/type/photo
system) happens fully **before** any changes to the actual product catalog/data/code —
"before we make any changes to the actual product catalog I would like to get the design
flows visually." No catalog/schema work until design is further along.

## Discussion threads

| Thread                                                                  | Status                                                       |
| ----------------------------------------------------------------------- | ------------------------------------------------------------ |
| Custom order flow                                                       | Decided (design above) — implementation not yet discussed    |
| Catalog & category structure                                            | **In progress** (current discussion)                         |
| Design / visual direction                                               | **In progress** (current discussion)                         |
| Payment / merchant VPA                                                  | Open, deferred                                               |
| Tooling & data leverage (ops dashboard, QA agent, entry-source rollups) | Noted as interesting, not yet scoped                         |
| Portfolio value of this project                                         | Noted as a factor Suhas cares about, not a design constraint |

---

_Log entries below this line will be appended as later decisions are made._

## Architecture tier for v2 (6 Oct 2026)

- **Decided:** v2 is built on **tier 0** (static Astro on Cloudflare + Apps Script + Sheets/Drive).
  Run the upcoming festivals (Navratri, Diwali) on it and measure business signals before scaling.
- **Standing instruction:** tier-1 Cloudflare serverless functions (Workers + D1/KV, free plan)
  are **in scope for expansion**. Claude should recommend them whenever Suhas talks about
  expansion or "needing a server". A full server (tier 3) is not planned.
- **Deferred:** inventory management (almost everything is made to order; the few ready-made
  pieces are tracked manually).
- **Rakhi 2026 facts (from Suhas):** ~20–30 orders, 100+ products sold (target was ~500).
  Most orders came via WhatsApp, Instagram or in person, not the website. Matching UPI payments
  manually was easy at this volume.
- **Next:** finalize v2 system requirements from Suhas's 14-point feature list, then design an
  orders-Sheet dashboard tab to track the scaling signals.

## v2 documentation set and development process (6 Oct 2026)

- **Clarified:** the Rakhi "500" target was **rakhi units** (product count), not orders.
  Suhas does not want units as the default measure and asked Claude to define a practical
  system → proposed in `docs/v2/product/METRICS.md` / ADR-004 (revenue, orders, units counted at Paid;
  festival = revenue target + unit capacity cap). **Proposed, not yet confirmed.**
- **Decided:** v2 will be developed in **Claude Code by multiple parallel agents**, not Cowork,
  following a standard documented process.
- **Decided:** docs are living drafts; Claude keeps them and this log updated as brainstorming continues.
- Created `docs/v2/`: README (index), REQUIREMENTS, METRICS, ARCHITECTURE, AGENT-WORKFLOW,
  BACKLOG, `adr/` (001 tier 0 — accepted; 002 versioning — proposed; 003 Drive photos —
  accepted with Q-1 open; 004 metrics — proposed), `templates/`, and `claude-code/`
  (draft v2 CLAUDE.md + 5 subagent definitions, to install on the `v2` branch).
- Suhas's 14 points were consolidated (4+5 = one WhatsApp notify feature; 7+8+9 = one bulk/
  corporate request feature) and mapped to requirement IDs. Features Claude added (off-site
  order logging, payment-link generator, capacity cap, personalisation, privacy/terms,
  customers tab, UTM capture, product feeds) are in REQUIREMENTS as **proposed**.
- Open questions Q-1…Q-7 listed in `docs/v2/product/REQUIREMENTS.md` §8.

## Answers to Q-1…Q-7 and v1 tag (6 Oct 2026)

- **Q-1 Decided:** request photos → Google Drive via Apps Script (ADR-003 accepted).
- **Q-2 Open:** discount policy still under brainstorming.
- **Q-3 Decided:** standard orders pay **₹89 shipping + packaging**; custom and large orders get
  shipping calculated after packing; free-shipping threshold ~**₹500–700**, will change.
  "Standard order" = within some size, price and other norms (exact norms open, Q-9).
- **Q-4:** gift message max **500 characters** (decided); wrap fee **~₹30** on standard orders (provisional).
- **Q-5 Provisional:** loyalty tier 1 = **≥ ₹2,999 total order value** (single or multiple orders)
  **or 4–5 orders in a year**. Intuition-based, not final.
- **Q-6 Decided:** target **₹1,00,000 revenue by Diwali (8 Nov 2026)**, including Navratri and
  **macramé** items (now added to the product list).
- **Q-7 Decided:** v2 uses a new UPI ID; Suhas adds it to config later.
- **Done:** tag `v1.0.0` (commit `10cde35`) and Release published on GitHub — verified via the GitHub API.
- **Flagged by Claude:** macramé conflicts with the earlier hard rule "crochet or pipe cleaner
  only" (Q-8); v2 can't launch before Diwali, so the target runs on v1 (Q-16, proposed S-0).

## Second round of answers + process decisions (6 Oct 2026)

- **Correction:** "33 days" earlier was the calendar gap from 6 Oct to Diwali (8 Nov), not a
  build estimate; Claude's sentence blurred the two. No build-time estimate has been made.
- **Decided — material rule (Q-8):** macramé is part of the brand. Tantu Kala = "art made from
  threads": crochet, macramé and pipe cleaner. Supersedes the earlier crochet/pipe-cleaner-only rule.
- **Decided — Diwali goal (Q-11):** ₹1 lakh of pure product sales, from 6 Oct to 8 Nov 2026,
  all channels. A goal, not a must.
- **Decided — non-standard orders (Q-9):** size class + cart limit as owner-managed columns;
  above the limit = bulk/corporate quote with MOQ and special rates shared privately;
  negotiated quote + payment link; **quote valid 10 days**.
- **Decided — payment terms (Q-12/13):** full advance on every order; non-refundable unless not
  yet made or T&C allows. Detailed T&C later (Q-19).
- **Decided — discount types (Q-2):** loyalty codes, time-limited festival codes, auto
  order-value tiers across ranges; values entered later. Stacking rule open (Q-18).
- **Decided (Q-14):** not GST-registered; no "GST invoice" — receipts only.
- **Decided (Q-15):** India Post Speed Post by default; another courier when needed.
- **Decided:** off-site orders are already logged by Suhas; Customers tab is an add-on, later
  filled automatically by v2.
- **Decided — delivery:** build quickly with Claude Code agents, in phases of working releases.
- **Decided — teaching:** v2 doubles as lead-engineer training. Agents add "Lesson for the lead"
  to handoffs; notes kept in `docs/learning/` (git-ignored via `.git/info/exclude` now; to be
  added to `.gitignore` on `v2`).
- **Proposed by Claude (not decided):** `SYSTEM-DESIGN.md`, `GIT-STRATEGY.md` (strict),
  `AGENT-GUARDRAILS.md`, guardrail hook drafts (tested against sample commands), CODEOWNERS and
  CI drafts, ADR-005 (Sheet-managed settings, Q-17), releases R1–R4.
- **Open:** Q-10 loyalty details, Q-17 settings location, Q-18 discount stacking, Q-19 T&C text.

## Stakeholder meeting feedback (reported by Suhas, 7 Oct 2026)

- **Decided:** **no payment gateway in v2** (CHK-9 moved to "Not in v2").
- **Raised, proposed answers in REQUIREMENTS v0.4 (not yet decided):**
  1. Filters hiding products → explicit any-of/both rules, counts, no-dead-end state,
     "good for any occasion" flag, tag audit in the build (CAT-2a/b).
  2. Quantity cutoff to pitch bulk orders → soft, non-blocking bulk pitch (CHK-12), separate from
     the hard quote limit (CHK-10).
  3. "Add ₹X more for free delivery" progress in cart/checkout (CHK-13).
  4. Digital stamp-card loyalty, rewards mostly discounts (PST-3a) — feeds into Q-10.
  5. CHK-6 explained (short checkout form; phone is the key identifier).
  6. Order status with courier tracking link from a URL template; courier SMS to the customer's
     mobile (OPS-8). Speed Post deep-link format not yet verified.
- **Decided (8 Oct):** stamp card (PST-3a) **deferred** until most must-haves are delivered;
  revisit together with accounts/login vs phone-number identity.
## Packaging sticker and tagline (owner, 21 Oct 2026)

Context: the owner asked for a small brand sticker for the clear product packs (PK-1). Answers
given in the lead session on 21 Oct, recorded as said:

- **D-73:** the sticker is part of the overall product experience: packs delivered at home or
  picked up from "a few shops who decided to keep our product on shelf". These are other people's
  stalls ("Not my shop, some other stalls selling my product"); the sticker is made "irrespective of
  it". The site still never suggests a shop of our own (D-41, CX-11).
- **D-74:** "packs should not say anything about where they are made."
- **D-75:** "for these items I don't care about the legal issues… we will mostly focus on branding
  on that label and nothing else." No professional check: "just me and review agents". Recorded for
  packaging only; IN-05 is unchanged.
- **D-76:** "we can also think of adding instagram handle on the sticker"; "without mentioning
  material"; "I don't want a QR yet", but a separate website-QR proposal may be shown for review.
- **D-77:** "let's get the tagline updated for both website and actual product branding like this
  sticker", without mentioning material. Wording: owner chooses from drafted options (IN-23).
- **D-78 (P):** "I don't have logo as vector file, if needed we might need to recreate it." A
  redraw is official only once the owner approves it (IN-25).
- **D-79…D-82 (later on 21 Oct):** the owner accepted the review agents' first five recommendations
  ("I accept the first 5 recommendations"): "thread" is not a material; tagline "Art made from
  threads"; seal A on every pack, header tag B only where stalls use pegs; the logo redraw approved
  for pack printing only; no QR for now. The homepage title (IN-27) is deferred: "we will discuss
  the title later if needed". Until then the website tagline is not changed, because `Seo.astro`
  builds the homepage title from the tagline.
- **D-83 (21 Oct):** "I'm finalising the option A round sticker for now with all caps tagline, but
  also keep the fold over in our records for future as it's good as well." Asked for a single-sticker
  file and an A4 sheet filled with stickers, both print-ready.


## Owner amendment — stockist shops (21 Oct 2026)

- **What Suhas said (edited D-41 himself):** "can plan to provide the products to few relevant shops to increase sell but this would not impact the online store". Recorded as a _possible future channel_, not a decision to start.
- **Consequences agreed by the docs (no site change now):** CX-11 still never implies Tantu Kala has its own shop; Google Business Profile stays ineligible (Google requires in-person customer contact by the business itself and lists brands/artists/online-only businesses as ineligible — guideline re-checked 21 Oct); a "Where to buy" stockist page is out of scope until a shop agreement exists.
- **Open (IN-22, before the first shop deal):** shop prices vs online prices, whether shop orders count toward the revenue goal and get their own `channel`, whether they share the festival capacity cap, and invoices/GST for shop sales (professional check).

## Token budget and model policy (21 Oct 2026)

- **Why:** a design session with every agent on Opus at high effort used up the plan's usage window early and blocked work.
- **Decided (D-72, owner "go"):** match the model to the job — see AGENT-WORKFLOW §1 for the table and the Opus list. Agents stop re-reading whole docs: briefs carry the quoted requirements, acceptance criteria and decisions, plus at most three named doc sections. Supersedes D-35 (9 Oct, "quality over consumption").
- **Review point:** after the first R1 wave, check `/usage` (subagent share) and any quality problems; move a role up to Opus only with evidence.


## Agent kit v3 (29 Oct 2026)

- **Decided (owner, from `docs/learning/HANDOFF-kit-v3.md`):** D-85 gated workflow, D-86 `tk-social` and `tk-analyst`, D-87 truth files approved, D-88 Instagram plugin optional at local scope.
- **Decided (29 Oct, mockup review):** D-89 text colours, D-90 sentence-case labels, D-91 one shared header. Owner chose "patterns, then pages" for the mockup fixes (DZ-2a, DZ-2b).
- **Open:** remove merged task IDs from the `policy.mjs` GATES exempt list (owner edit).

## Agent kit v4 and test backend (17 Dec 2026)

- **Decided (owner, "approved in Cowork"):** D-92 … D-99, proposed in the kit v4 handoff and
  confirmed by Suhas to the lead on 17 Dec.
- **Test backend (D-100, facts reported by Suhas):** the old development `/exec` URL was a second
  deployment of the **production** Apps Script project (same Sheet, real data). Suhas created a fresh
  test spreadsheet with its own bound Apps Script project, deployed `Code.gs` there unchanged, set
  `NOTIFY_EMAIL` to his own inbox and pointed the development environment file at its `/exec` URL
  (confirmed working by him; agents cannot read that file). Script ID: see `OWNER-INPUTS.md` §3.
- **GitHub (fact):** Suhas created the `release/*` ruleset (block force pushes, restrict deletions).
- **Decided (owner, in chat, 17 Dec):** D-102, after the SD-1 shakedown. **Fact (owner):** D-101, the
  product photos. **Open:** the wording of the photo rule, and the AI marks left in the pictures.
