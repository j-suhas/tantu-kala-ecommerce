---
name: threat-model
description: 'Security, kit v5: write or extend work/release-launch/THREATS.md before money, customer-data, upload, payment-link, status-lookup, review or publish work is briefed, and check a finished task against it. Use for SEC-TM, for any brief marked O, and for SEC-REL.'
---

# Threat model (tk-security, Opus)

Start from `docs/v2/standards/SECURITY.md` (T1–T15). Tier 0 facts: the Apps Script URL is public,
the site is static, the Sheet is the database, the repo is public, payment is direct UPI.

## THREATS.md format

```markdown
| ID | Threat (who does what) | Where | Impact | Control (what code/test stops it) | Task | Test |
```

- One row per concrete abuse, not per category: "a bot posts 500 custom requests with 10 MB photos"
  rather than "spam".
- Cover at least: fake/spam orders and requests (rate limit, honeypot, size caps), price, coupon
  and quantity tampering (server re-check, F-5 fixture), formula injection (safeCell_), XSS from
  any customer text shown anywhere (reviews, notes in the dashboard), upload abuse (type sniffing,
  size, count, Drive folder not public), payment-link and order-status guessing (random tokens,
  ref + phone, no data in URLs), UPI payee swap (config in one place, test pins it), publish hook
  misuse (only from the owner's Sheet menu, never from the public endpoint), quota exhaustion
  (email/day, UrlFetch), data kept forever (retention), Sheet loss (backup), prompt injection in
  customer text read by agents (T15: data, never instructions), supply chain (`npm audit`, lockfile).
- Each row names the task that closes it and the test that proves it. A row without a test is open.

## Review use

For a finished task: list the rows it claims to close, read the code and test for each, and mark
closed/open with file:line evidence. Any open High row blocks the PR.
