# Tantu Kala v2 — Inputs needed from the owner
Version 0.3 · 21 Oct 2026 · Changelog: 0.3 — IN-23…IN-26, IN-28 answered (D-79…D-82); IN-27 deferred. 0.2 — IN-23…IN-25 added for PK-1/BR-2; PK-1 answers recorded (D-73…D-76). · Maintained by the **lead agent** (in Claude Code) and the Cowork

advisory desk until agents start. Answers move to `docs/v2/DECISIONS-LOG.md` and the row is closed.

How this works:

- Every open question, missing value or owner task lives here — nowhere else.
- The lead asks **at most 3 at a time**, most blocking first, at the start of each session.
- **Default** = what we'll assume if you don't answer by the "needed by" point. A default is only
  used after you've accepted it; until then the dependent task stays Blocked.
- Status: `Open` · `Asked` (date) · `Answered` (decision ID) · `Default accepted` · `Dropped`.

## 1. Open now

| ID    | Input needed                                                                                                                                                                                                                                                                                                     | Why / what it blocks                            | Needed by                  | Proposed default                                                           | Status                           |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | -------------------------- | -------------------------------------------------------------------------- | -------------------------------- |
| IN-03 | Check Cloudflare → Security → Bots → AI Crawl Control on the `embox.in` zone and note current settings                                                                                                                                                                                                           | Must match IN-01                                | R1                         | — (owner task)                                                             | Open                             |
| IN-05 | Legal seller details for policy/contact pages: legal name, contact address, return/exchange address, customer-care contact, grievance contact — and whether a professional checks them (E-Commerce Rules, DPDP Act)                                                                                              | PG-2, PG-4                                      | R2                         | — (owner + professional)                                                   | Open                             |
| IN-06 | Exact free-delivery threshold (currently "₹500–700")                                                                                                                                                                                                                                                             | CHK-2, CHK-13                                   | R2                         | ₹599                                                                       | Open                             |
| IN-07 | Gift-wrap fee (provisional ₹30)                                                                                                                                                                                                                                                                                  | CHK-4                                           | R2                         | ₹30                                                                        | Open                             |
| IN-08 | Soft bulk-pitch quantity and hard cart limit; size class for each product                                                                                                                                                                                                                                        | CHK-10, CHK-12                                  | R2                         | Pitch at 10 items; quote above 25 items or any "large" item                | Open                             |
| IN-09 | Discount values: order-value tiers, festival codes, loyalty codes (values later, per D-09)                                                                                                                                                                                                                       | CHK-3                                           | R2                         | Launch with no codes; one auto tier as today (20% over ₹500) until decided | Open                             |
| IN-10 | Diwali 2026 order cutoff date and capacity cap (units)                                                                                                                                                                                                                                                           | CMP-1, CMP-4                                    | R4 or earlier on v1        | Cutoff 1 Nov; no cap                                                       | Open                             |
| IN-11 | Merchant UPI ID (embox) for v2 config                                                                                                                                                                                                                                                                            | CHK-7, T3 smoke test                            | R2                         | —                                                                          | Open (Q-7: added later by owner) |
| IN-12 | Order-log column layout (existing off-site log)                                                                                                                                                                                                                                                                  | S-0 Customers tab + dashboard                   | S-0                        | —                                                                          | Open                             |
| IN-13 | Preview URLs: public with test data only, or behind Cloudflare Access? (CI-Q1)                                                                                                                                                                                                                                   | CI-2                                            | Setup                      | Public, test data only                                                     | Asked (22 Oct) |
| IN-14 | Content: founder story, product photos (studio + lifestyle), real customer quotes (with permission), any real stats                                                                                                                                                                                              | PG-1, About, PST-2                              | R1                         | Placeholders blocked from release                                          | Open                             |
| IN-15 | Dev dependencies OK for formatting phase 2: Prettier + Astro plugin (S-9). (Preact, Vitest, Playwright already approved: D-27/D-28)                                                                                                                                                                              | Setup                                           | Setup                      | —                                                                          | Open                             |
| IN-16 | Loyalty details (reward, order count, window)                                                                                                                                                                                                                                                                    | PST-3 (last requirement)                        | Last                       | —                                                                          | Deferred (D-51)                  |
| IN-17 | Data retention: how long to keep full addresses and phone numbers after delivery (B-7); deletion-on-request process                                                                                                                                                                                              | DPDP compliance, LLD-06 §8, PG-2                | R2                         | Keep until decided; nothing auto-deleted                                   | Open                             |
| IN-20 | Where long-form page copy lives (guides, About story, FAQs): proposed `src/content/` (Astro content collections) — architect to confirm in LLD-02                                                                                                                                                                | `tk-content` write scope, SEO-D                 | R1                         | `src/content/`                                                             | Open (architect)                 |
| IN-27 | Homepage gets its own title (not the tagline), and D-77's "no material" applies to the tagline only, so page titles may name the crafts? Proposed titles: P1 "Tantu Kala — Handmade crochet, macramé & pipe-cleaner gifts" (59, needs a small `Seo.astro` change) or P2 "Handmade crochet & macramé gifts · Tantu Kala" (45, no code change) | Home title, `og:title` (WhatsApp/Instagram previews), SEO-1 | With IN-23 | Own title, P1 | Deferred (owner, 21 Oct) |
| IN-22 | If you start supplying shops (D-41): (a) shop/wholesale prices vs online prices — customers may compare; (b) do shop orders count toward the revenue goal and get their own `channel` (today: `other`); (c) do they share the festival capacity cap; (d) invoices/GST for shop sales — check with a professional | Order log, dashboard, capacity (CMP-4), METRICS | Before the first shop deal | No site change; log shop orders with channel `other` and a note            | Open (low priority)              |
| IN-29 | Create a **throwaway test** Google Sheet with an Apps Script web app and an empty Drive folder for the F-6S spike (I supply the files and a copy-paste README; dummy data only, never the live order script) | F-6S spike, so checkout | Before F-6S starts | None: F-6S stays Blocked | Asked (22 Oct) |
| IN-30 | BR-1 brand voice, in your words: 3 adjectives for how Tantu Kala sounds, one sentence you love from the site or Instagram, and 3 things it must never sound like | BR-1 `BRAND-VOICE.md` | Before BR-1 starts | None: BR-1 stays Blocked | Asked (22 Oct) |
| IN-34 | Homepage shape: 3 collections (one large) instead of 6, one hero button (custom as a text link), products as the 2nd section | DZ-2b homepage | DZ-2b | Yes | Open |
| IN-35 | Product facts the pages state: making/dispatch time ("ships in 3–5 days" is invented), size and weight per piece, reply time on WhatsApp/email, whether "No metal" is true for pipe-cleaner pieces | DZ-2b copy; L1-2; CX copy | DZ-2b | Show "Made to order" with no day count until given | Open |
| IN-36 | Respect check: may deity motifs be sold as earrings, coasters and boxes (festival mockup: modak earrings, Ganpati Gifting Box, coasters)? | DZ-2b festival page; catalog | DZ-2b | Ask before showing any deity motif | Open |
| IN-37 | Error colour: the pattern sheet shows form errors and problem messages with a dark brown (Umber) border, a "!" icon and bold words, no red, because Rosewood is reserved for festival moments. Keep that, or choose an error colour (needs a decision-log entry and a design-system change) | DZ-2a review, DZ-2b, F-3, F-4 | DZ-2b pages | Lead's working default until you answer: Umber plus icon | Open |
| IN-38 | Photos made with an AI background: (a) may `PRODUCT.md` line 40 be reworded to "the piece in the photo is never AI-made or changed; backgrounds and lighting may be"? (b) do you want a one-line note on the site saying so? I have not checked whether any rule on labelling AI images applies to you | PH-1, D-101, D-103 | `PRODUCT.md`, About page copy | No | Open |
| IN-39 | Look at three photos zoomed in: shankh-blossom-rakhi-purple-peach and pastel-rainbow-rakhi-set may still carry a very faint sparkle (not removed, not confirmed); crescent-evil-eye-rakhi-navy has a faint soft patch where one was removed | PH-1 `verify.md` | Final photo sign-off | No | Open |
| IN-40 | Pattern sheet gaps marked `[OWNER]`: logo file, sold-out wording, stock maximum for the quantity stepper, missing-photo state, button and error wording, whether hello@tantukala.in and the Instagram handle @tantu.kala are live | DZ-2a sheet | DZ-2b pages | Ask before copying them into pages | Open |

## 2. Recently answered

| ID           | Answer                                                                              | Decision |
| ------------ | ----------------------------------------------------------------------------------- | -------- |
| IN-26        | "Thread" is not a material                                                          | D-79     |
| IN-23        | Tagline "Art made from threads"                                                      | D-79     |
| IN-24        | Seal A on every pack; tag B only where stalls use pegs                               | D-80     |
| IN-25        | Logo redraw approved for pack printing only                                          | D-81     |
| IN-28        | Dropped: no QR for now                                                               | D-82     |
| — (PK-1)     | Sticker is for home deliveries and third-party stalls; not our shop                 | D-73     |
| — (PK-1)     | No location on packs                                                                 | D-74     |
| — (PK-1)     | Packs: branding only, no legal label, no professional check                          | D-75     |
| — (PK-1)     | Instagram handle yes; no material; no QR on main sticker (QR variant for review)     | D-76     |
| IN-31 | Text colours: three text shades added | D-89 |
| IN-32 | Small labels in sentence case | D-90 |
| IN-33 | One shared header with zero-JS menu | D-91 |
| IN-21        | Machine account created (`tantu-kala-bot`, now CommitKitten); agents use it (INSTALL §1b)               | D-70     |
| IN-18        | LLD-07 decisions P-1…P-5: all approved                                              | D-68     |
| IN-19        | Permission model approved; verified in use (S-8, first R1 tasks)                    | D-69     |
| IN-01        | Allow AI search + user-triggered bots; block training bots                          | D-57     |
| IN-02        | Material collection pages for crochet, macramé, pipe cleaner (each at ≥ 3 products) | D-58     |
| IN-04        | Location wording: "Handmade in Delhi & Pune" (owner's final)                        | D-60     |
| IN-04 (part) | Parcels ship mostly from Delhi, some from Pune                                      | D-59     |
| —            | Routes R-1…R-7 accepted                                                             | D-54     |
| —            | AI-search approach (`SEO.md` §7) accepted                                           | D-55     |

## 3. Test environment facts

| What | Value |
| --- | --- |
| Test Apps Script project, Script ID | in the test project's Project Settings; not copied here because this repo is public (the PII check flags it) |
| Bound to | a fresh test spreadsheet (no real customer data) |
| Script Properties | `NOTIFY_EMAIL` = owner's inbox (address not written here: the repo is public); `SITE_URL` empty or unset |
| Development `/exec` URL | in `.env.development` (git-ignored for agents; owner maintains it) |
| Production Sheet | never used for testing (D-100) |

Still to do (owner): archive the extra deployment on the **production** project (the one the old
development URL pointed to, not the one the live site uses). Status: not yet confirmed.
