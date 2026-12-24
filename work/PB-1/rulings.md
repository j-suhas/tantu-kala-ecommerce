# Rulings: PB-1

Rows marked **lead** want a yes or no.

| # | Ruling | Why | Cost if wrong |
| --- | --- | --- | --- |
| 1 | Branch name from `WORKERS_CI_BRANCH`, "on Cloudflare" from `WORKERS_CI`. Source, read 24 Dec 2026: https://developers.cloudflare.com/workers/ci-cd/builds/configuration/ ("Default variables") | The page lists both, and says they can be overridden in the build variables | Someone who sets `WORKERS_CI_BRANCH=main` by hand makes previews count as main |
| 2 | Previews use their own token, `PREVIEW_BUILD_TOKEN`; `BUILD_TOKEN` goes to the live script only (lead agreed) | The page describes one set of build variables, no set per branch. With one name, previews would send the live token to the test script | One more variable to set |
| 3 | Script IDs are compared without regard to capitals, although they are case-sensitive (lead asked to note it) | It can only make two addresses look equal, which is the safe side for a preview. On main a wrongly typed build variable could pass as the committed address, but the committed one is used | None |
| 4 | On main, **either** address missing stops the build, the new cart's too. **lead** | Point 8 says "an address missing". Not checked whether `PUBLIC_API_URL` is in the committed production settings today | If it is not, the first build of main after the release stops until it is added; the live site stays up |
| 5 | An unknown branch on Cloudflare counts as a preview; "Main" is not "main" | R-43: an unknown case turns ordering off | A preview without ordering |
| 6 | `SERVER` with `retryable: true` is tried again, then falls back. Only `retryable: false` stops. **lead** | The contract uses the first for a busy script, the second for settings that are not allowed; the brief's table names only the second | A long Google fault gives committed settings, with a warning, instead of a stopped build |
| 7 | `RATE_LIMITED` stops the build, like a wrong token (the lead's decision, against the table in the brief) | The script counts wrong tokens only, so a right one never gets this answer. Falling back would publish the committed prices without anyone noticing | A first build with a wrong token after many guesses by somebody else stops too, as it should |
| 8 | Without a token no file is written; a missing file means `defaults` | A file with the committed settings in it would hide a later edit of `settings.mjs` in `npm run dev` | None seen |
| 9 | `npm run dev` and `npm run uat` clear the generated file first and never ask the Sheet | Same trap, with data of an earlier build | None seen |
| 10 | Offers must stand lowest minimum first | LLD-07 section 4 says "sorted"; the engine itself does not care | A message that asks the owner to reorder two offers |
| 11 | `<` and `>` are allowed in a review, refused in a label | One customer's "I <3 it" must not stop publishing. L5-2 must print reviews as text only | L5-2 needs its own R-34 test |
| 12 | Reviews and labels are checked with the phone, email and UPI rules of `check:pii` **without** its list of allowed values | A test showed that list lets some numbers through; it is for our own pages | A review that names the shop's own number stops the build; the Google side leaves it out already |
| 13 | A malformed review stops the build, it is not skipped | "It never repairs"; the Google side already leaves bad rows out | One bad row blocks publishing, with a message that names it |
| 14 | `scripts/build-site.mjs` sets the addresses around `astro build` | `astro.config.mjs` is outside my write scope | A Cloudflare build command other than `npm run build` would skip the address rule and the last check |
| 16 | The branch was rebased onto `release/launch`, although the plan says merge. `/build.json` shows the full commit | The guard hook refuses a merge by a worker (GIT-STRATEGY §3); nothing was pushed. The repository is public | Commit numbers in older notes changed |
| 15 | The build ID does not change when only settings change | The brief: "made from the commit". The order script reads the price list again by itself within 5 minutes, or 15 seconds after a total that differs | A short time with `PRICE_CHANGED` after Publish |
