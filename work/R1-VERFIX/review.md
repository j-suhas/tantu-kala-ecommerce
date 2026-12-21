# Review R1-VERFIX (21 Dec 2026)

Verdict: approve

Reviewers: tk-reviewer (spec fit and quality, ran `npm test`: 387 unit tests and 48 UAT pass) and tk-security (read the CSP step, the `checkout.ts` change, status handling, secrets). No Blocker, no Major from either. The browser suite and the build were run by the lead (see `work/VER-1/verify.md`), not by the reviewers.

Majors from VER-1 covered: production CSP blocking the shop filter (fixed, `check:csp`, CSP spec), status spelling `sold-out`/`hidden` (fixed, unit tests), price 0 or text (fixed, `check:content`). The banned-words Major was fixed by the owner-approved text on 21 Dec.

Order flow: the 700 ms tap guard after "I've paid" does not touch amounts; one claim only (`if (claimed) return`); the server moves only a NEW row to CLAIMED PAID. Security: no `unsafe-inline`, no wildcard, product or customer data cannot reach a CSP hash; unknown or hidden status cannot make a product buyable.

Preact and the lockfile change belong to the earlier release scope, which the owner pre-approved (ADR-007); not new in this task.

## Notes (all Minor, none blocks the release; follow-up task R2-HARDEN, ticket in the backlog)

1. Add a behavioural test that the build fails on a bad `products.json` (price 0), not only a string check of `package.json` (`tests/unit/build-script.test.ts`).
2. Run `check:csp` as part of the build or CI.
3. Pin the expected number of distinct inline-script hashes in a test; fail the build if the `_headers` CSP line passes about 1,900 characters (the Cloudflare limit is from memory, confirm).
4. A missing `status` still means available; consider defaulting to sold out, and confirm the Cloudflare build command is `npm run build`.
5. Confirm the Cloudflare build reads `.nvmrc` (Node 26).
6. Add one e2e: tap a footer link right after "I've paid" and expect the claim to land. Mention in UAT that footer links ignore taps for 700 ms.
7. `check:content` is case-sensitive while `products.ts` lowercases (fails closed, harmless).
