# Handoff: CONTENT-FW part 2, the owner guide

Written by tk-docs; saved by the lead, because the agent may not write in this folder.

- `docs/v2/guides/ADD-CONTENT.md` covers: how a change goes live, product, photos, set, personalised piece, collection, festival, season, small settings, common messages of the check.
- `tests/unit/guide-examples.test.ts` (lead) runs the product, set, personalised and festival examples through the real check, and compares the tag lists with `taxonomy.mjs`.
- The build and `check:content` now use `--strict` (lead): a product without any type or occasion tag stops the publish. Before, it was only a warning. This corrects the line "No type tag: stops" in `handoff.md`, which was not true for such a product until now.

## Markers to replace when the feature is merged

| Text in the guide | Task |
| --- | --- |
| Arrives with L1-3 | list of pieces on a set's page |
| Arrives with L3-1 | choosing personalisation, new cart settings |
| Arrives with L1-4 | collection pages |
| Arrives with L2-1 | festival pages |
| Arrives with SEASON-1 | seasons |

## Known

- `src/config/settings.mjs` is read by no page yet; `site.mjs` drives delivery and offers until the new cart is on.
- `check:urls` fails for a deleted or hidden product with a message that does not name the fix. The guide explains it.
- The examples for a collection and a season cannot be tested: their files do not exist yet.
