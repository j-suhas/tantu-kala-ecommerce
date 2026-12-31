# Review: R2-HARDEN

## tk-security with code review (Opus), 23 Dec, on e2ea9fb: approve, 4 Minor

| # | Finding | Lead |
| --- | --- | --- |
| 1 | Nothing pins the real script-src: a wildcard or a new host would pass | Fixed: test on `public/_headers`. The lead added connect-src, because customer data goes there |
| 2 | The browser test could pass by luck with the guard gone | Fixed: it checks that the footer tap was stopped |
| 3 | The no-status test could be satisfied by the real catalogue | Fixed: it expects the fixture only |
| 4 | `\|\| true` after a later build step would pass | Fixed: no `\|\|` or `;` in the whole build line |

Not seen by the count: a one-for-one swap of the inline script (review must catch it), `on...=` attributes and `javascript:` links (the CSP blocks them). Later: `csp-hashes.mjs` skips `importmap` and `speculationrules`; the lead searched all of `src/` and found neither, and no inline handler or `javascript:` link.

The guards run only if Cloudflare runs `npm run build` (owner ticket #55).

## Sourcery on PR #89, 23 Dec: 6 comments

| Comment | Lead |
| --- | --- |
| Duplicate CSP rules evade the check | Fixed: the whole policy is compared, in order |
| `img-src` is not checked | Fixed by the same change |
| Two orders with one reference are both marked as paid | Real, in today's script. F-6 makes the reference inside the lock and checks it is unused (LLD-06 §5) |
| "I've paid" can be lost on a slow connection when the customer leaves after 0.7 s | Real, in today's page: the request has no `keepalive`. Goes to L3-3, which rebuilds this step; the owner checks every payment by hand anyway |
| A changed inline script passes the count | Rejected: the script comes from Astro, so a fixed hash would fail at each Astro update. Review sees such a change, as noted above |
| No five-tester pass | Rejected: only tests and the build line change. The order path gets all five testers in F-6, L3-1 and L3-3 |

Verdict: approve
