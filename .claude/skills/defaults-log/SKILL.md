---
name: defaults-log
description: 'Any agent, kit v5 sprint: when a fact, value, wording or design choice is missing and Suhas has not given it, choose a safe default, record it in work/release-launch/DEFAULTS.md and keep working instead of asking. Never for legal seller details, the address, the UPI payee, real reviews or photos: those stay [OWNER] markers (still logged).'
---

# Defaults log (kit v5)

Suhas (23 Dec): agents use sensible defaults, keep track of exactly which, and report them at the
end. DEFAULTS.md is his review list before launch, so every row must be easy to accept or change.

## Choose

1. A decision in `DECISIONS-LOG.md` or a value in REQUIREMENTS/LLDs wins. Quote it.
2. Else the approved mockups and truth files (PRODUCT, DESIGN, VOICE).
3. Else the safest choice for the customer and the owner: honest, reversible, cheapest to change
   later (a config value beats hard-coded text).
4. Never invent facts about the business, prices nobody set, reviews, counts or delivery promises.
   Those become visible `[OWNER: …]` markers.

## Record (one row, append; the lead may merge duplicates)

```markdown
| # | Area | Default chosen | Why (source) | Where used (file/setting) | To change |
| 12 | Shipping | ₹89 flat, free at ₹600+ | D-06 range ~₹500–700, picked middle | src/config/site.mjs shipping | edit the two numbers |
```

Workers add rows in their task branch; the lead keeps the file on `release/launch` in order.
At the release PR, the lead groups rows: must-answer before launch / fine as is / cosmetic.
