# Review: DEP-1 (23 Dec 2026)

Two reviewers read the code and ran nothing; test results are in `verify.md`.

**tk-security (Opus): approve.** All 569 lockfile entries come from the npm registry with a sha512 hash. The new sharp has no install script. No direct dependency was added. Nothing in the live static site reaches the remaining audit findings.
- Medium, older than this task: `npm run uat:phone` opens the development server to the Wi-Fi. Now THREATS R-60, in the CI-E2E brief.
- Medium: a later task could put review photos through Astro's older sharp. Carried to L5-2.
- Optional: 13 packages have a non-breaking fix. Carried to SEC-REL.

**tk-reviewer: approve.** Keeping sharp and dropping the sitemap bump follows the brief.
- Minor: the image script was not run end to end. See `rulings.md`.
- Minor: only `npm audit --omit=dev` is pasted, and our sharp is a development package. The lead's `npm ls` in `verify.md` shows our copy at 0.35.6.

Verdict: approve
