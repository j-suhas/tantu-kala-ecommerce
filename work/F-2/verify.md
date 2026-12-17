# Verify: F-2 content validation (18 Dec 2026)

Branch `task/F-2-content-validation` (commit de53517). The lead ran every check below after fix round 1. No five-tester pass: ruling in `rulings.md`.

| Check | Result |
| --- | --- |
| `npx vitest run` (whole repo) | 11 files, 88 tests passed. The content tests are 31 of them; the builder reports 5 of them fail on the old `content.ts`. |
| `node scripts/validate-content.mjs` (today's 26 products) | Exit 0. 26 products not tagged yet (legacy warnings), 36 audit warnings, report saved under `node_modules/.cache`. |
| `node scripts/validate-content.mjs --strict` | Exit 1. 26 errors and the message "Products without type: tags need tagging: run task C-1." |
| `npm run build` | Completed, no errors. |
| Files changed | `src/config/taxonomy.mjs`, `src/lib/content.ts`, `scripts/validate-content.mjs`, `tests/unit/content.test.ts`, `work/F-2/*`. Nothing under `src/pages`, `src/components`, `apps-script`, `public`, or `package.json`. |

Not run: the Node-version message on an old Node (only Node 26 was available); a Linux run (the case-sensitive image check was tested with a fake file list, not on Linux).

Result: PASS
