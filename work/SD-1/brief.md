# SD-1 — shakedown brutal test of the code folded into release/r1

Written by the lead, 17 Dec 2026. Branch under test: `task/SD-1-shakedown` (same commit as
`release/r1`). Base for comparison: `v2` (e6ca946).

## Why

First run of the kit v4 test team. Two goals, both matter:

1. Test the folded code.
2. Test the test system itself: note every place where the kit's instructions, hooks or tooling
   got in your way. Quote hook messages word for word.

## What changed against v2

- F-1: `src/lib/types.ts`, `src/lib/types.test-d.ts` (types only, nothing imports them yet).
- F-7: `scripts/ci/check-{scope,deps,pii}.mjs`, `tests/ci/checks.test.mjs`, `vitest.config.mjs`,
  scripts in `package.json`.
- Lead fixes: `.gitignore` had hidden `scripts/uat/` and `tests/uat/` (now committed);
  `e2e/core-order.spec.mjs` and `playwright.config.mjs` (waits for the pincode lookup, one worker).

No page or Apps Script behaviour changed, so journey, device and look testers are testing the
site as it stands today (live v1 behaviour).

## Rules for this run

- Local fake only. The test Google Sheet is **not** in scope.
- Never use slot 0 (port 4321 belongs to the owner's dev server). Use `TK_UAT_SLOT=<your slot>`.
- Setup: `git switch -c task/SD-1-t-<angle> task/SD-1-shakedown`, then `npm ci`.
- Already known, do not report: Devanagari and Tamil names with vowel signs are rejected (fix is
  next); `format:check` calls Prettier, which is not installed (waits on IN-15).
- R1 will redesign the pages. On today's UI report Blockers and Majors; report a Minor only if it
  would survive a redesign (logic, data, copy facts).
- Time box: about 30 minutes of work. At most 8 findings, the most severe first. Read narrowly.

## Claims to verify (from the AI reviewer on PRs #28 and #29, not yet checked)

Treat each as a claim: confirm with proof or reject with proof. Contracts are in
`docs/v2/architecture/lld/LLD-05-API-CLIENT.md` and `LLD-04`/`LLD-06`.

F-1 types: (a) `order.claimPaid` has no ownership check; (b) `order.payInfo` payload has no
pay-link token; (c) free-form `props` / `source` can carry personal data; (d) a retryable write
can be sent without an idempotency key; (e) `made-to-order`, `sold-out`, `hidden` in the data are
normalised to `available` by `src/data/products.ts`, so unavailable products can be bought;
(f) `ApiRequest` without a type argument mixes actions and payloads; (g) `Awaiting quote` is
missing from `OrderStatus`.

F-7 scanner: (h) secrets in `.env.production` / `.env.example` never fail the check;
(i) base64 with two or more `/` is skipped; (j) URL-safe tokens escape; (k) unreadable files and
files with a NUL byte are skipped silently; (l) phone numbers written as two groups of five digits with a space between them pass.

Lead hypothesis, unverified: a customer address or note starting with `=` reaches
`sheet.appendRow` unescaped, and Google Sheets would run it as a formula.

## Who checks what

`tk-qa` assigns the claims and the hypothesis to testers in its plan.
