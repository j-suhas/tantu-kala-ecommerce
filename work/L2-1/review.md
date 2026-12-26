# Review: L2-1 part A

tk-reviewer, two rounds, read only (its rules do not let it run the tests; the lead ran them, see `verify.md`).

| # | Finding, round 1 | Severity | Now |
| --- | --- | --- | --- |
| 1 | The build check was not connected | Major | Fixed by the lead with four tests |
| 2 | The offer check ignored stock, so the promo bar could advertise an offer nobody can reach | Major | Fixed |
| 3 | A quote limit above 1000 gave a false "no" | Minor | Fixed |
| 4 | The instructions told people to remove marks that are not there | Minor | Fixed; a test copies the example as told |
| 5 | A broken festival file gave a raw error | Minor | Fixed |
| 6, 7 | Two missing tests | Minor | Added |
| 8 | "Order by 20 October" would stay up after the cutoff | Minor | For part B, in the handoff |
| 9 | A doubled comma was skipped | Nit | Fixed |

Round 2: no new Blocker or Major. No false "yes" found in the offer check. A false "no" needs a shop where almost everything is a single piece. The approval had one condition: both blocks from the handoff committed, and build and unit tests pass. Done, see `verify.md`.

# Part B

tk-reviewer (Sonnet) on aecf99e: changes needed. The lead fixed all six points; no reviewer has read those fixes, only the lead.

| # | Finding | Severity | Now |
| --- | --- | --- | --- |
| 1 | A test failed as soon as the shop sells a full-price piece | Blocker | Fixed: the test makes its own discounts |
| 2 | A browser test failed with the first product of a new type | Blocker | Fixed: the test build keeps two types and adds a piece of each |
| 3 | The guide was wrong about the offer bar and the Rakhi banner | Major | Fixed |
| 4 | A piece without a price hid its festival, and the notice did not say so | Minor | Fixed, with a test |
| 5 | The snippet for the bag warning would warn about a hidden festival | Minor | Fixed in `handoff-b.md` |
| 6 | The band shows the occasion, not the festival name | Nit | Guide corrected |

No finding on: one decision for header, page and files; published before, during or after a festival; two runs; CSP; screen readers; nothing loaded with an empty list.

Verdict: approve
