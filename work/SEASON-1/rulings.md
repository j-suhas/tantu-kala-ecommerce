# Rulings, SEASON-1 part A

Each line: what, why, cost if wrong.

1. "Featured" order: an optional `seasonRank` on the catalog entry, read only by the "Featured" sort. Why: price and newest sorting break ties on `featured`, and the brief says they stay as they are. Cost: part B must give the ranked list to both the page and the filter script.
2. A home entry needs all of `hero`, `heroAlt`, `featured` and is used exactly as written, so a sold-out chosen piece keeps its place (today's behaviour). Cost: a sold-out piece can be the hero until the owner changes the entry.
3. Every entry is checked, not only the active one. Why: a later switch cannot fail by surprise. Cost: hiding a product listed for an idle season stops the build until the entry is edited.
4. `featured` needs at least one slug and has no upper limit. Cost: a long list gives a long home grid.
5. Only a season with nothing in season **and** nothing year-round borrows pieces of other seasons (the lead's decision, 24 Dec; the builder had left the page empty). Why: every piece today is for Rakhi, and the brief wants a complete home page. The hero is empty only when nothing can be ordered. Cost: in the Diwali season a Rakhi piece can lead the page until Diwali pieces exist or the owner writes an entry.
6. The note names the piece's first occasion tag. Cost: a piece for two other occasions names only one.
7. The check is called from `scripts/check-season.mjs` (PB-1 also edits `validate-content.mjs`). `tests/unit/content-build.test.ts` copies the new files into its temp folder.
