# Verify: DEP-1 (23 Dec 2026)

Run by the lead on `task/DEP-1-bumps` with the current `release/launch` merged in.

| Check | Result |
| --- | --- |
| `npm run build` | exit 0 |
| `dist/` against `release/launch` | 155 files each; no difference apart from generated component IDs |
| `npx vitest run` | 388 passed, 24 files |
| `npm run test:uat` | 48 passed, 0 failed, 10 todo |
| `check:csp`, `check:urls`, `check:deps` | OK |
| `npm ls` | our sharp 0.35.6; Astro keeps its own 0.33.5; sitemap 3.2.1 |

Reported by the builder, not rerun: core order 4 of 4 device projects, the other `check:*`, `npm audit` before and after (26 findings each).

No brutal-test team: the built site is the same apart from those IDs, so there is nothing new for a tester to see.
Not run: `scripts/optimize-images.mjs` end to end (a hook blocked the sandbox; its sharp calls were
repeated on one image and worked). The Linux build is checked by Cloudflare on the PR.

Correction to the handoff's audit table: the `astro`, `vite` and `sharp` findings can be reached on the
owner's own network while `npm run uat:phone` is running (THREATS R-60). The live site is not affected.

Sitemap 3.7.8: dropped, the build fails with Astro 4.16.19. In LATER.md.

Result: PASS
