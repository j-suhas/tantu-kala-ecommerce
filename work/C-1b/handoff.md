# Handoff: C-1b, apply the tags

Branch `task/C-1b-apply-tags`. Only `src/data/products.json` and this file changed.

## What changed

All 26 products got `type:rakhis` and `occasion:raksha-bandhan`, added after the existing free tags (those stay). On top of that:

- Rows 5 to 10 (the six moti bracelet rakhis) also got `type:jewellery`. No `occasion:any`.
- Rows 2, 20 and 25 (the three sets) also got `type:gifts-combos` and `"pieces": 2`.
- `shippingClass` was not set on any product.

Nothing else moved: `git diff` shows only `tags` lines and the three new `pieces` lines. The file keeps its CRLF line endings.

## Counts, before and after

| Type | Before | After |
|------|--------|-------|
| rakhis | 0 | 26 |
| jewellery | 0 | 6 |
| gifts-combos | 0 | 3 |
| home-decor, car-decor, office-decor | 0 | 0 |

| Occasion | Before | After |
|----------|--------|-------|
| raksha-bandhan | 0 | 26 |
| ganesh-chaturthi, navratri, diwali | 0 | 0 |
| any | 0 | 0 (the six bracelets are not everyday) |

## Checks (run with TK_UAT_SLOT=3)

- `node scripts/validate-content.mjs`: exit 0, "Content check passed", 7 audit warnings. Six are thin facets (home-decor, car-decor, office-decor, ganesh-chaturthi, navratri, diwali have 0 products). One is the 100% overlap of `type:rakhis` and `occasion:raksha-bandhan`, which is true while every product is a rakhi. There is no `shippingClass` warning in this run.
- `--strict`: exit 0, same 7 warnings, "Content check passed".
- `npm test`: 16 files, 318 tests, all pass.
- `npm run test:uat`: 41 tests, 39 pass, 0 fail, 2 todo.
- `npm run build`: 32 pages built.
- `npm run check:urls`: 31 URLs OK.
- The worktree had no `node_modules`, so I ran `npm ci` (no lockfile change).

## Open

- `shippingClass` is open. The data has no sizes and the owner has not confirmed any. Owner must say which products ship `standard` or `large`.
- The new tag lines are longer than 80 characters. I did not wrap them, so the diff stays small. If a formatter runs later it may rewrap them.
- The thin-facet and overlap warnings stay until non-rakhi products and other occasions exist.

## Lesson for the lead

Concept: a data change is only "small" if the diff proves it. Check line endings first. Here sed and the edit tool turned the file's CRLF into LF and the diff showed 650 changed lines instead of 33. I caught it with `git diff --stat` and restored CRLF. Ask every data agent to paste `git diff --stat` before the checks. Also, a fresh worktree has no `node_modules`; `npm ci` is needed before `npm test`.
