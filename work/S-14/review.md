# Review: S-14 (security)

Verdict: changes requested

Reviewer: tk-security (18 Dec 2026), read-only; the shell blocked `node`, so every regex result comes from reading the code, not from running it. Fix round 1 is open (the lead's list is below). This file keeps the verdict "changes requested" until the lead re-reads the fix and re-runs the scanner on the merged tree.

## Answers to the six questions

1. The four gaps (h, i, k, l): closed for the shapes the tests use. Leftovers: Major 2 (gap h) and Minor 3 (gap l shapes).
2. False positives: unverified beyond the lead's run; likely future CI breaks are Minor 4 to 6.
3. Hash exemption by hash: sound. The two webhook hashes hold nothing recoverable (high-entropy id, 64-bit truncated SHA-256). See Minor 9 about the phone and email hashes.
4. The output never shows a value: pass for every code path, including the two new findings.
5. Performance: mostly linear. The old email and UPI rules are quadratic on one very long line (Minor 8).
6. Reword the Script ID out of the public file instead of allow-listing: sound. A Script ID names the project (like a Drive file ID); running or editing needs the deployment URL or Drive permission. Assumption, not verified: the test project is not shared as "anyone with the link"; if it is, unshare it. The old value in earlier commits needs no action.

## Findings

### Major

1. `check-pii.mjs`: `git ls-files` is called without `-z`. Git quotes paths with non-ASCII or special characters, so a harmless accented image name now fails as `unreadable-file` (a false positive on a normal change). Fix: `git ls-files -z`, split on NUL; test with a name containing a quote or newline.
2. `check-pii.mjs` (gap h, still open): the base64 rule skips any run that overlaps a webhook URL span, before checking the part outside the span. A mixed-case token of 40 or more characters appended after the known URL in a known file stays report-only. Fix: remove the webhook span from the run and test the remainder; add a test for the append case.

### Minor

3. Phone shapes not caught: an 11-digit number with a leading 0; a dot directly before the number; en dash, non-breaking hyphen or zero-width space between the groups; the groups in parentheses; two spaces; 4+3+3 or 3+3+4 splits; non-ASCII digits; a number split across a line break.
4. Possible false positives from the stricter base64 rule: inline `data:` URIs and SRI hashes (`sha384-` plus base64). The `@2x` image suffix matches the email rule and a 40-character commit hash matches the hex rule (both older rules).
5. The skip list lacks `avif`, `mp4`, `otf`, `heic`, `webm`, `svgz`; those now fail as `unscannable-file`.
6. Token gaps: all-lowercase-plus-digit tokens; 32 to 39 characters (Google API keys starting `AIza` are 39); dash-grouped keys with short segments; no rule for `sk-`, `sk_live_`, `rzp_live_`, JWTs or `-----BEGIN ... PRIVATE KEY-----`. The 24-character and 3-per-piece thresholds are reasonable.
7. The branch was behind `release/r1`, so "OK on the real tree" was not proof for the release tree. The lead merged `release/r1` and re-ran: it found new hits (see below).
8. The old email and UPI rules take quadratic time on one very long line with no `@`: slow CI, not a pass. Fix: split lines over about 5,000 characters.
9. `ALLOWED_HASHES` for phones and emails is low-entropy (10 digits is about 4 billion candidates), so the numbers are recoverable: say so in the comment and use it only for business-public contacts. Add a documented one-line recipe to recompute the webhook hash when it is rotated (agents cannot read the env files). `CODEOWNERS` gives `scripts/ci/` to the owner.

## What the lead found when it merged `release/r1` and re-ran (point 7)

The stricter scanner failed on RT-1 files that had spaced or hyphenated example phone numbers in `tests/unit/urls.test.ts` and in `work/RT-1/review.md` and `rulings.md`. The lead rebuilt the test values at runtime from pieces and reworded the two notes; after that `check-pii` is OK and Vitest passes 195 (14 files).

## Lead decisions for fix round 1 (builder: tk-qa)

Do now: Major 1 and 2 with tests; Minor 3 (allow a leading 0, unicode separators, optional parentheses and two spaces; keep the dot-before and version-number protections); Minor 4 (exempt `data:` URIs and `sha\d+-` SRI hashes); Minor 5 (extend the skip list); Minor 6 (add rules for `sk-`, `sk_live_`, `rzp_live_`, JWT shape, PEM private-key header and the 39-character `AIza` key; keep false positives at zero on the real tree); Minor 8 (chunk long lines); Minor 9 (comment and recipe). Not now: the line-break split and non-ASCII digits (logged for a later pass), a magic-byte check.

What the reviewer checked: all of `check-pii.mjs`, both test files, the brief, rulings, verify, `CODEOWNERS`, the diff against `release/r1`. Not checked: running the regexes, CI wiring (no workflow file in that checkout), `git ls-files` quoting on this repo, the Script ID's sharing setting, git history, the env files (hooks forbid it).

Lesson for the lead: a scanner is judged by the shapes it still misses, not only the ones it now catches. Run it on the merged release tree, because "OK on my branch" can differ once other tasks land. Check every skip rule by asking whether it also hides something next to the thing it excludes.
