# Regression — nothing that worked before breaks (owner: tk-qa)

Mission: the whole permanent suite stays green and old promises still hold.

- Run the full permanent suite: `npm test` and `npx playwright test` (all projects). Any red
  test that was green on the release branch = Blocker until explained.
- Old URLs: every URL in the registry/sitemap of the live site still resolves (200 or the
  planned redirect, never a chain or a loop); trailing slash rules.
- SEO basics on touched templates: one H1, title/description present and unique, canonical,
  robots/noindex rules for filters, structured data valid.
- Every past Blocker/Major has a test; none of them returns.
- Build output: no customer data, no secrets, no test/UAT code in `dist/` (search for
  `8787`, `uat`, `UAT-`).
