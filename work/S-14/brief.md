# Task brief: S-14, close the gaps in the PII scanner

- Requirement IDs: NFR-5 and the public-repo rule (CLAUDE.md hard rule 6: never commit secrets or customer data)
- Owner role: qa (tk-qa; `scripts/ci/` is writable only by the lead and tk-qa)
- Branch: `task/S-14-pii-gaps` (already created from `release/r1`; you only `git switch` to it)
- Depends on: F-7 (Done: `scripts/ci/check-pii.mjs`)
- Files to edit: `scripts/ci/check-pii.mjs`, `tests/sd1-breaker-scan.test.mjs`
- Files NOT to touch: everything else (no `package.json`, no `.github/`, no env files, no docs). Do not add values that look like real phone numbers, emails or tokens anywhere (the tests build synthetic values at runtime; keep it that way).
- Model: agent default (Sonnet)

## Why

The repo is public. The scanner is the last check before customer data or a secret reaches it. The SD-1 breaker (a tester) proved nine ways to get past it. They are written as tests marked `it.fails` in `tests/sd1-breaker-scan.test.mjs`; those tests are the spec for this task.

## What to do

Make every `it.fails` test in `tests/sd1-breaker-scan.test.mjs` a normal `it` that passes, by changing `scripts/ci/check-pii.mjs` as little as needed. The gaps (from the test file; read it first):

- (h) The known-file exemption (`.env.production`, `.env.example`) hides NEW secrets and phone numbers. Ruling: those two files may keep reporting only what is already in them today (report-only); any phone, email, UPI ID or token that is not already there must fail. Find a way that does not store the values in the script (the script keeps hashes of allowed values; it holds no PII itself).
- (i) Tokens with two slashes, or with `-` or `_` (base64url), and GitHub-style prefixed tokens slip past the base64 rule. Catch them without flagging ordinary file paths and long identifiers in docs (run the scanner over the real tree and compare).
- (k) A file with a NUL byte, a UTF-16 file (PowerShell 5 writes these) or an unreadable file is silently skipped. Ruling: report each as a failing finding naming the file (never the content). Binary extensions already in the skip list stay skipped.
- (l) Phone numbers written with a space or a hyphen between the two groups of five digits, with or without +91, pass. Catch them without flagging dates, versions, prices or the lockfile.

## Lead rulings

1. A false positive on the existing tree is a failure of this task as much as a missed secret: after your change `node scripts/ci/check-pii.mjs` must still print "check-pii OK" on the current tree (the current `.env.production` and `.env.example` findings stay report-only exactly as today). If a real tracked file now fails, do not add its value to the allow list: stop and report it (it may be real personal data).
2. Output keeps printing rule name and file:line only, never the matched value.
3. No new dependency.

## Acceptance criteria

- [ ] No `it.fails` is left in `tests/sd1-breaker-scan.test.mjs`; every one of those tests passes as a normal test (read each test's name to be sure it still asserts what the breaker meant; do not weaken or delete an assertion).
- [ ] A new test for each rule above that proves it does NOT flag an ordinary file path, a date, a version number, a price and an `https` URL with a long path.
- [ ] `node scripts/ci/check-pii.mjs` prints OK on the real tree.
- [ ] `npx vitest run` passes.

## Out of scope

Wiring into CI (already done), changing the owner's allow list, scanning history (past commits), scanning images.
