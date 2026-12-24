# Review: CONTENT-FW part 1

tk-reviewer, three rounds, by reading. The lead ran the examples.

| Round | Finding | Severity | Now |
| --- | --- | --- | --- |
| 1 | A missing ], { or }, gave a wrong cause and a wrong fix | Major, 2 | Fixed |
| 1 | `null` in an optional field stopped every publish | Minor | Fixed, for nine fields |
| 1 | Unknown tags, invisible space, sets of equal pieces, missing tests | Minor | Fixed |
| 2 | "Extra text, remove it" would make the owner delete products | Major | Fixed: "do not delete them: move them above the closing ]" |
| 2 | Wrong fixes for other bracket slips | Minor | Fixed; where the cause is unclear the message says so |
| 2 | `npm run optimize` deleted gallery photos | Found on the way | Fixed |
| 3 | A slip in the product file could make the image script delete photos | Major | Fixed: it deletes only with `--prune`, and only when the file has no mistakes |
| 3 | A photo without its .webp passed the check and showed as a broken picture | Major | Fixed: the check asks for it and says how to make it |
| 3 | A list written twice: "keep one" lost what was in the other | Minor | Fixed |

The fixes of round 3 (aa7e503) were read by the lead, not by the reviewer, because three rounds is the limit.

# Part 2: owner guide and tests

tk-reviewer, two looks, by reading.

| Look | Finding | Severity | Now |
| --- | --- | --- | --- |
| 1 | Ten points: saving on the wrong branch, contacts refused, no way to undo, and others | Major and Minor | Gone, confirmed in look 2 |
| 2 | The guide adds the product on GitHub, but the photo command reads the laptop's copy | Major | Fixed: a step of its own |
| 2 | No test pinned today's live offer any more | Minor | Fixed: `money-decisions.test.ts` pins ₹0 delivery and 20% from ₹500 |
| 2 | A test that could never fail (Bhaiya Bhabhi set) | Minor | Now a reminder |
| 2 | Two test details (block comments, photo fingerprint) | Nit | Left |

The wider rule in `check:pii` was reviewed: payment IDs and tokens cannot get through; a phone or email only when it stands in one of five fields that the site publishes anyway.
The fixes of look 2 were read by the lead only.

Verdict: approve
