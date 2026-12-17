# Review: F-2

Verdict: approve

Reviewer: tk-reviewer (18 Dec 2026, first pass: "changes requested", read-only, nothing run). The builder fixed every finding (commit de53517). The lead re-ran the tests and the script (see `verify.md`) and approves for the merge gate.

## First pass: findings and what was done

| # | Level | Finding | Result |
| --- | --- | --- | --- |
| 1 | Major | The image check passed `".."`, `"."`, a folder, `""`, and a wrong-case name (Windows ignores case, Linux does not); a non-string in `images` crashed the script | Fixed: an exact, case-sensitive set of real files; empty, non-string, `.`, `..` and slash names are errors naming the slug and field. Tests added. |
| 2 | Minor | `Type:rakhis`, ` type:rakhis`, `type :rakhis` or `tags` as a string counted as "legacy" | Fixed: they are errors with "did you mean". |
| 3 | Minor | `includes` allowed self-include, cycles, non-arrays and duplicates (the brief forgot these) | Fixed (depth-first cycle check). An empty `includes` is allowed. |
| 4 | Minor | The "only listing" rule ignored `occasion:any` | Fixed: `occasion:any` counts as a listing (LLD-03 section 3). |
| 5 | Minor | No Node version guard: the script loads a `.ts` file and needs Node 22.18 or newer; no `engines`, no `.nvmrc` | Partly fixed: the script now exits 2 with a plain message on an older Node (only Node 26 was run, so the message was not seen). `engines` and `.nvmrc` stay open for the owner (see `rulings.md`). |
| 6 | Minor | Collection errors could break default mode before C-1 | Fixed: they are warnings while no product has a `type:` tag; `--strict` still fails. |
| 7 | Nit | Reserved prefixes (`hi`, `mr`, `api`, `admin`) not rejected; other labels are placeholder wording | Fixed: a test, and a comment that labels need owner approval. |

Reviewer's judgement on the builder's readings, kept: overlap is shared over union (explicit tags only); "legacy" means no `type:` or `occasion:` tag at all (the brief's "no tags field" would have broken default mode because all 26 products have free tags); the 36 audit warnings on today's data are right (26 without an occasion, 6 types and 4 occasions with no products).

## Not done (follow-ups, no blocker)

- No campaign validator yet (NFR-6 names campaigns): L1-4.
- A boundary test at exactly 80% overlap; the same type tag listed twice; a missing slug reported twice shows "duplicate".

Checked by the reviewer: the brief, the plan, `taxonomy.mjs`, `content.ts`, `validate-content.mjs`, the tests, `types.ts`, LLD-01 and LLD-03 sections. Not checked by the reviewer: any test run, the diff scope (the hook blocked git for the reviewer), the Cloudflare Node version.

Lesson for the lead: a check that asks the file system "does this exist?" needs tests for odd names (`..`, empty, wrong case, wrong type). A brief's assumption about the data ("no tags field") must be checked against the real file before it becomes a rule.
