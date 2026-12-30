# NOW: what we work on (focus file)

Kit v5 launch sprint, 23 Dec 2026. Plan: `docs/v2/product/LAUNCH-SPRINT.md`.
The gate hook allows task branches only for IDs under "## Now", and only after approval. During
the sprint the lead may add IDs that serve the goal (CLAUDE.md, Launch sprint rule 8) and logs each
addition in `work/release-launch/STATE.md`.

Approved: Suhas 23 Dec

## Goal

R2 + R3 + R4 built, tested and merged into `release/launch`; one release PR into `v2` that Suhas
tests on its Cloudflare preview link. Safe, secure, robust, well designed. Nothing to production.

## Now

- LS-GAP gap review against REQUIREMENTS and NFRs
- SEC-TM threat model for R3/R4
- R2-TESTISO test isolation (#78)
- R2-HARDEN keep R1 fixes fixed (#77)
- L7-1 previews, sitemap, structured data, UTM
- L2-1 campaign config, festival page, countdown
- SEASON-1 season switch
- VIDEO-1 landing link per video
- L1-4 collections
- F-5 pricing engine
- F-6 Apps Script router, schema, idempotency
- API-1 API client
- CONTENT-FW owner content guide and plain-English content errors
- DES-R3 missing mockups
- PB-1 build data pull
- PB-2 publish menu
- L3-1 cart and summary
- L3-2 order.create
- L3-3 order placed and UPI pay
- L3-4 over-limit cart to quote
- L4-1 custom-order request
- L4-2 bulk request
- L8-2 policy pages
- L6-1 off-site orders and pay links
- L5-1 order status page
- L6-2 receipt and label PDFs
- L6-3 dashboard
- L2-2 capacity remaining
- L1-3 combos/sets and personalisation framework (fixtures only)
- L5-2 reviews and customer photos
- L7-2 product feed
- SEO-A search-intent map
- SEO-B landing pages and filter canonical rules
- SEO-F robots.txt and Good to know blocks
- PST-3 loyalty
- SEC-REL release security review
- ROB-1 robustness pass
- NFR-PASS performance, accessibility, phone matrix
- DES-REL release design parity
- MIG-1 production migration kit for Suhas
- LAUNCH-CHK owner launch checklist
- REL release pass and release PR
- FIX bugs found by reviewers or testers in this release
- DEP-1 sharp and sitemap version bumps (#80, #81)
- CTR-1 API contracts and shared types
- CI-E2E browser tests fit the CI time limit
- OPS-MENU owner Sheet menu actions and scheduled jobs
- HOME-HERO new home page hero, its own small release `release/hero` (D-143)
- PAY-DEVICE every fault on the way to paying, first of all the pay screen on iPads (#127, D-144)
- SHOP-FIX every control of the shop pages works on every device (#128, D-144)
- SCRIPT-FIX faults of the order script and the owner's Sheet menu (D-144)
- QA-SCREENS deep test of the whole shop on all kinds of screens (#130, D-144)
- DRAW-1 fresh drawings for computer, tablet and phone, and the playful touches (#128, #129, D-144)

Lead work without a task ID goes on `task/lead-<slug>` branches.

## Rule for grouping features

Combos, sets, collections, festivals and seasons are built as frameworks that a non-technical
person fills by editing product data, never code. They hide when empty and are tested with
fixtures. See LAUNCH-SPRINT "Build the frameworks, not the content".

## Not now

- Real products, product text, images, combo sets, festival line-ups (D-133): owner content only
- Anything that touches production: production Apps Script, the real Sheet, Cloudflare settings
- Redesigns beyond the approved mockups and DES-R3; extra docs, logs or status files

## Change log

- 23 Dec 2026: kit v5 version by Cowork (waiting for Suhas's approval line).
- 23 Dec 2026: frameworks-not-content rule and CONTENT-FW added (Suhas's request).
- 23 Dec 2026: DEP-1 (Suhas's request), CTR-1, CI-E2E and OPS-MENU added by the lead after the gap review; reasons in `work/release-launch/STATE.md`.
- 29 Dec 2026: HOME-HERO added. Task, image and layout approved by Suhas in chat (D-143).
- 31 Dec 2026: PAY-DEVICE, SHOP-FIX, SCRIPT-FIX, QA-SCREENS and DRAW-1 added. Suhas asked for them in chat (D-144).
