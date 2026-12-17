# Review: RT-1

Verdict: approve

Reviewer: tk-reviewer (18 Dec 2026, read-only, nothing run): "approve", no Blocker, no Major, five Minor and three Nit. The builder fixed the cheap ones in one round (commit 4dc7ebe); the lead re-ran the tests, the build and the registry check (see `verify.md`).

## Spec fit (reviewer, by reading)

- Every LLD-01 section 7 builder exists and has a test. Combo pages need 3 or more explicit products; `occasion:any` and hidden products do not count.
- `shop(parseShopQuery(x))` round-trips (order, case, duplicates, default sort left out). A non-default sort always uses the `/shop/?...` URL: the reviewer checked it against LLD-01 section 5 and found it consistent (sort is part of the state; clean landing pages are the default-sort pages).
- `parseShopQuery` on junk never throws or hangs: capped pairs, capped and shortened ignored list, no nested quantifiers, `__proto__` and `constructor` harmless. Tracking keys (`utm_*`, `igsh`, `fbclid`) are ignored.
- The registry has the 31 live paths from the sitemap seed, in order, no duplicates, all ending in a slash.
- Redirect rules refuse duplicates, self-redirects, chains, a missing leading slash and any status but 301. The `_redirects` output format is valid. The generated file is not committed.
- `urls.ts` has no file access. The redirect checks moved to a `.mjs` file because plain-Node scripts cannot import `.ts`: reasonable and logged.

## Findings and what was done

| # | Level | Finding | Result |
| --- | --- | --- | --- |
| 1 | Minor | The phone-number guard for order references was a heuristic ("has a letter"): `TK` followed by a ten-digit phone number got through | Fixed: a reference must match `TK-` plus 4 to 6 digits, a dash and 4 capitals or digits (the shape `order.ts` makes, `TK-1812-E607`; also `TK-261023-ABCD`). The two LLDs disagree on the format; the code, the live order and the type test agree with this pattern. |
| 2 | Minor | `.gitignore` lacked the generated `public/_redirects` | Fixed by the lead (commit 4c274c0). |
| 3 | Minor | `shop()` takes the site index as optional, so a caller who forgets it never gets a clean URL | Kept optional (the LLD signature is `shop(state?)`); a doc comment now says pages must pass the index. |
| 4 | Minor | Nothing tests the exit codes 0, 1, 2 of the scripts | Partly fixed: two tests run `check-url-registry.mjs` on a missing and a malformed file. The lead ran the happy path after a build (exit 0). |
| 5 | Minor | A missing or malformed registry file crashed with a stack trace and exit 1 | Fixed: its own message and exit 3. |
| 6 | Nit | `//host/` passes the leading-slash check; `*` and `:` in `from` are wildcards in Cloudflare | Fixed: all three are refused, with tests. |
| 7 | Nit | Unknown keys such as `gclid` show the "filters not recognised" notice | Kept: the LLD names only three tracking keys; revisit in the page task. |
| 8 | Nit | `ignored` holds raw visitor text | A doc comment says to render it escaped, never as HTML. The page task must do so. |

Follow-up for the page task (not this one): a sort change on a landing page moves the visitor to the query URL; the canonical stays `/shop/`.

Checked by the reviewer: the brief, plan, rulings, all work files, LLD-01 sections 5 to 8, the order-reference notes in LLD-04 and LLD-06, `.gitignore`. Not checked by the reviewer: any run (tests, build, scripts), the git diff scope, the `_redirects` versus trailing-slash precedence (ruled out of scope in the brief).

Lesson for the lead: copy a format rule from the code that makes the value. A guard whose job is to keep personal data out of URLs needs the exact shape, not "has a letter".
