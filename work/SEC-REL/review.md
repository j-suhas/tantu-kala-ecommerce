# SEC-REL and DES-REL: review

- **Safety of the whole release, first pass** (tk-security, Opus, 25 Dec): no High in the new order path; two wrong steps in the launch checklist, corrected.
- **Second pass** (tk-security, Opus, 26 Dec), on L3-3 part B with its repairs and on the removal of the old order path: approve, no High. States of R-01, R-05, R-24, R-43 and R-59 in THREATS.md follow from it.
- **Design of the whole release** (tk-design, 26 Dec): Floor gates pass, no Major. `work/DES-REL/parity.md`; what was repaired and left: `work/DES-REL/rulings.md`.
- By the lead, not seen by a second person: the scans, the host `https://cloudflareinsights.com` in `connect-src` (one more host that the shop's own pages may send to; only the analytics script of Cloudflare uses it, and pages with customer data do not load that script), the three design repairs, the sitemap rule.

Open threats: none in code. R-54 (tools of the build) and R-62 accepted; R-58 until Suhas brought one row back from a backup.

Verdict: approve
