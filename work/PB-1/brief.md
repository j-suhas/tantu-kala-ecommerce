# Task brief: PB-1, the build reads the shop's settings and reviews from the Sheet

- Requirements: LLD-07 §1 to §4, §6, §7; D-68 (P-1 to P-5); NFR-3
- Role: tk-data (Opus)   Release: launch   Risk: high (money settings, a secret, public text)   Size: M
- Branch: `task/PB-1-build-data` · PR base: `release/launch`
- Read first: LLD-07 §2 to §7, LLD-05 §3 rows `site.export` and its reply list, `tests/contracts/site.export.json` and the `site.export` parts of `tests/contracts/contract.json`, `apps-script/Actions.gs` from `exportSite_` to `publicReviews_` (built, do not change), `work/F-5/tests/breaker.md` "Who should refuse each odd input"

## Decisions quoted

> D-68 P-1: settings and approved reviews reach the site via a Publish button in the Sheet that triggers a Cloudflare rebuild. P-3: the UPI ID never lives in the Sheet. P-4: the test Sheet publishes to the preview site first, the production Sheet to the live site.
> Sprint plan: the build must still work with the Sheet unreachable.
> D-141: frameworks hide when empty. No reviews: nothing shows.

## What to build

1. **`src/lib/settings-schema.ts`**, pure: takes any value, gives back clean settings or a list of plain-English messages that say which key, what is wrong and an example. Rules: the limits in `SETTINGS_FIELDS_` of `apps-script/Contract.gs`, and tighter where LLD-07 §4 or the table in `breaker.md` is tighter: percent 1 to 50 for offers **and** codes; exactly one benefit per code; `validFrom` not after `validUntil`; real dates; no duplicate code or minimum; the percentage never falls as the minimum rises; bulk hint below the quote limit; unknown keys refused at every level, `upi.*` with its own message; labels are plain text without `<`, `>` or line breaks. It never repairs a value.
2. One file of cases, `tests/fixtures/settings-cases.json`, with one failing case for each rule and some good ones. PB-2 runs the same file against the Google side. A test shows that the pricing engine accepts everything the validator accepts. Where the Google side is looser today, list it in the handoff for PB-2; do not change it.
3. The committed `src/config/settings.mjs` goes through the same validator in `scripts/validate-content.mjs`. Correct its two comments that are no longer true ("nothing does yet", and the 1 to 99 range).
4. **`scripts/pull-site-data.mjs`**, the first step of `npm run build`:

| Case | Result |
| --- | --- |
| No `BUILD_TOKEN` in the environment (every laptop, CI and today's Cloudflare) | No network call. Committed settings, no reviews, `source: defaults` |
| Good reply | Settings and reviews from the Sheet, `source: sheet` |
| Unreachable, timeout, not JSON, `RATE_LIMITED`, after 2 more tries | Committed settings, no reviews, `source: fallback`, a loud warning. The build passes (R-49) |
| `NOT_FOUND` (wrong token), `SERVER` (settings in the Sheet not allowed), settings the validator refuses, a field the contract does not list | The build **stops** and says what to do; the live site stays as it is |

   All tries together under 60 seconds. The old generated file goes first, so data from an earlier build can never be used by accident. The token goes in the body, comes only from the process environment, never from a file, and is never printed, also not inside an error.
5. The result goes to `src/data/generated/site-data.json` (ignored by git; the lead has added the line). **`src/data/site-data.ts`** is the one door for pages: `settings`, `reviews`, `settingsVersion`, `source`. Without the generated file it gives the committed settings. Every reader of `SETTINGS` in `src/pages` and `src/components` goes through it, including `/pricing.json`.
   L3-1 part B is being built now and reads `SETTINGS` in new files: do not touch checkout files. Put the lines to change there in the handoff.
6. Reviews: check every field again (rating 1 to 5, lengths, plain text). A phone number or an email in a review stops the build, by the same rule `check:pii` uses. No page shows reviews yet: that is L5-2.
7. **`/build.json`**: `buildId, builtAt, gitSha, settingsVersion, source, productCount`. The build ID comes from `PUBLIC_BUILD_ID`, else it is made from the commit; pages, `/pricing.json` and `/build.json` always show the same one. It must fit the `buildId` rule of the contract.
8. **Which script may a build talk to (R-43).** Cloudflare gives the branch name in `WORKERS_CI_BRANCH`; check its documentation page and quote the address in the rulings.
   - Branch `main`: the production address, from the committed production settings, as today.
   - Any other branch on Cloudflare: the address in `PREVIEW_API_URL`. Not set, or the same as the production one: **no order address at all**, for the old and the new cart, and a line in the build output. The site then offers WhatsApp only. The build does not fail, because every PR has such a build today.
   - Not on Cloudflare: as today.
   - On `main` with an address missing: the build stops.
   Read addresses by loading the build's own configuration in code. Do not open or print the files that hold them. Never print an address in full.
9. A last step after the build looks in `dist/`: the token is not there, no address of the wrong script, no phone or email outside the public contacts (reuse `check-pii`), the marker word of the sample data is not there.
10. Sample data `src/data/fixtures/site-data.sample.json` with a marker word in every text, used only when `SITE_DATA_FIXTURE=1`. On Cloudflare that flag stops the build.

## Threats, each with a test

R-47, R-48 (settings part), R-49, R-43, R-05 (a row `upi.vpa` is refused), R-34 (a review, a name and a label with a script tag and a closing script tag come out as text or are refused), R-21 (no revenue target), R-03 (codes in `/pricing.json` are public by design; the guide says so).

## Acceptance

- [ ] Every row of the table in point 4, against a small local server, not the real script.
- [ ] Main or preview branch, with the production, the test or no address: six results, as in point 8. Use made-up addresses.
- [ ] `npm run build` without any variable gives the same pages as before, apart from the build ID and `/build.json`. Show the comparison.
- [ ] A build with a known token: the token is not in `dist/`, in the generated file or in the build output.
- [ ] Two builds in a row, the second one without the Sheet: nothing of the first is left.
- [ ] `npm run uat`, `uat:sheet` and the browser tests still use the address they set themselves.
- [ ] `docs/v2/guides/ADD-CONTENT.md` is not yours: write the sentences for it in the handoff (what the Settings tab changes, and that codes can be read by everyone).

## Not to touch

`apps-script/`, checkout and cart files, `.github/`, `wrangler.jsonc`, environment files, product data. No Publish menu, no deploy hook, no live check (PB-2). No new npm package.

## Review

tk-security and tk-reviewer (Opus), tk-test-breaker (Opus). No page changes, so no device, look or journey tester.
