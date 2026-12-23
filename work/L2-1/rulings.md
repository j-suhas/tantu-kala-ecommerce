# L2-1 rulings

## Part A

- Ruling: a time must end in `+05:30`; `Z`, other offsets, no offset and date only are refused. Why: a `Z` typed by someone meaning India time shifts the cutoff by 5.5 hours. Cost if wrong: loosen one regular expression.
- Ruling: every period includes its first moment and excludes its last (at the cutoff it is passed; at the end the campaign is off). Cost if wrong: one minute at a boundary.
- Ruling: `activeCampaigns` puts open cutoffs first, nearest first; the header shows the first. Why: the brief has one announcement line and campaigns of different occasions may overlap. Cost if wrong: change one sort.
- Ruling: the build check also refuses any unknown field and any id that is not lower-case-hyphen. Why: the file is public (R-21), and the id is sent to the server as `campaignId`. Cost if wrong: add the field to one list.
- Ruling: "can get the offer" means in an order paid at checkout, so large (quote-only) pieces do not count. Each full-price piece is tried in growing orders, filled dearest first, within stock and the largest paid order. An untried mix could still give a false no. Cost if wrong: promo bar hidden when it should show.
- Ruling: stock counts only for `available` pieces (or no status), as in the cart. `stock: 0` is not buyable, although the cart today does not stop it. Cost if wrong: the promo bar hides.
- Ruling: an unreadable cutoff counts as passed, and an unreadable end or day count warns. Why: never promise a date we cannot read. Cost if wrong: an extra warning.
- Ruling: the "today's catalog" test marks every piece discounted and does not depend on the real flags. Why: adding a full-price product must not turn a test red. The real file was measured once (offer: false).
- Note: the first commit was made on the worktree branch because the guard hook refused a `git switch` naming `release/launch`; the lead then put the worktree on `task/L2-1-a-data` at the same commit.
