# PB-2: review

**tk-security (Opus), 25 Dec:** first 2 Major (a changed Publish log could put prices live that nobody published; a live build during a Google fault took the committed prices), 3 Minor. Second look at 4af5585: approve, with two more Minor points, both repaired by the lead (b30df76: a live build without its token stops too). R-48 and R-49 closed for PB-2; R-32, R-33, R-41 closed; R-46 closed after the look into Google's run records (test Sheet steps).

**tk-reviewer (Opus), 25 Dec:** 1 Major ("Is it live?" called a running first build a failure), 6 Minor, Nits. All repaired in 36e85d0 and 10f2169. The lead read the repair of `Live.gs`; no second review of it.

Rulings 1 to 32 confirmed.

**Later**
- L5-2: a review of a product that does not exist passes Check and the build; print review text as text only (R-34).
- LAUNCH-CHK: choose Publish once on the live Sheet before the first live build; after a rollback at Cloudflare choose Publish.
- SECURITY.md at SEC-REL: T2 "A build uses only the last published snapshot, checked by version and hash; once a publish has been live, a live build that cannot read it stops." T8 "The deploy address stands only in Script Properties; whoever can edit the Sheet can read it, so replace it when an editor leaves."

Verdict: approve
