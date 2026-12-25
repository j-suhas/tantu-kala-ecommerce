# Plan: ROB-1, part A

Brief: `work/ROB-1/brief.md`   Agent: tk-apps-script   Model: Opus
Tests first; a commit after each step.

1. What exists: limits, the nightly job, how photos and folders are found. A short list in `rulings.md`
2. The backup: write, read back, remove old ones, the warning, "Back up now"
3. Erase: find, show, confirm, blank, photos, last window
4. The rest of the script with blanked rows: nightly check, totals, lookups, repeats
5. README, patch, `handoff.md` with the steps for Google

At the end: vitest and every `check:*` after a build, `test:uat` alone.

Approved: lead, 25 Dec 2026

# Plan: ROB-1, part B (`task/ROB-1-b-pages`, tk-qa, Sonnet)

Prove, for every network call of the site, a time limit, what happens at a fault, and the way out for the customer. Tests, no page code: a fault goes to the lead with the smallest repair.

1. A table in `work/ROB-1/network.md`: every call in `src/` (order, "I've paid", custom and bulk request, photo, status, payment link, events, pincode, `/pricing.json`, `/search.json`, parts of script that load later), its time limit, retry, message, way out, and the test that proves it. First what exists; most is there.
2. What no test proves gets one in `e2e/rob-1-network.spec.mjs`: no network, no answer, answer cut off, 500, HTML instead of JSON, slow (Fast 3G), network back again, page left and opened again. For each form once a double tap and Enter held down: one order, one request.
3. A scan in `tests/unit/`: a new `fetch(` in `src/` without a time limit turns it red.

Approved: lead, 26 Dec 2026
