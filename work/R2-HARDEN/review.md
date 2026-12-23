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

Verdict: approve
