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

Verdict: approve
