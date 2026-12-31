# Rulings: R2-HARDEN

- Ruling: the content-check test runs a temp copy of the real script and its imports on a fixture, so `validate-content.mjs` stays unchanged. Why: the script reads fixed paths. Cost if wrong: a new import in the script or `content.ts` must be added to the test's copy list (the good-fixture test fails at once).
- Ruling: the hash count and line length are checked in `scripts/check-csp.mjs`. Why: both the build and CI's `check:csp` then enforce them. Cost if wrong: one function to move.
- Ruling: the count must equal 1 exactly, so losing the script also fails. Why: the brief says "pins". Cost if wrong: one number to edit.
- Ruling: length is the whole line as written in `_headers`, indent included. Why: the stricter reading. Cost if wrong: 2 characters of margin.
