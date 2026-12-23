# Review: L7-1

## tk-reviewer, 23 Dec, on 4cfe1c7: changes requested

| # | Finding | Lead's decision |
| --- | --- | --- |
| 1 | Major: `built-seo.test.ts` skips in CI, because `npm test` runs before the build | Fixed: `check:seo` runs it after the build. Without `dist/` that command now fails (exit 2) |
| 2 | A piece without a price printed a Product block with no offer | Fixed: no Product block, breadcrumb only; both test files updated |
| 3 | `rulings.md` still said the bag page is indexable; lead's own edits had no rulings | Fixed |
| 4 | No note on why no tester ran, or why `format:check` was not run | Fixed in `rulings.md` |
| 5 | Comment in `site.ts` named only the order Sheet | Fixed: owner's email first |
| 6 | The order email must treat these values as untrusted | Goes to F-6 (STATE.md, carry list) |
| 7 | The list test read product links from the whole page | Fixed: only the product grids |

