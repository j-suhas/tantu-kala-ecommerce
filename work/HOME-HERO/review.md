# Review: HOME-HERO

By tk-reviewer, 29 Dec 2026; saved by the lead.

**Round 1 (e286441): changes.** One Medium, four Low, one Nit:
1. Medium: the guide did not say that the pull request also checks the contrast of the headline, nor to run `check:content` first.
2. Low: the page failed when `SEASON_HOMES` was left out, though the guide calls it optional.
3. Low: a picture name with a space or `#` passed the check and broke on the page.
4. Low: `npm run scene` compressed a JPG source twice.
5. Low: that tool deletes older copies of the same name, without a test or a warning in the guide.
6. Nit: two comments in `season.ts` claimed a use that no page makes.

**Round 2 (fa609a9): approve.** All six fixed. One Nit, a sentence for the guide about a season that is not active, added afterwards.

Good to know: above about 2590 px wide the 800 px cap cuts into the balls. At 1024 px with 200% text the centred picture loses about 206 px on the right. Not run: format check, astro check (neither is in this project's CI).

Verdict: approve
