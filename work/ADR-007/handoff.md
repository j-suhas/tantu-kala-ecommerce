# Handoff: ADR-007, Preact for the interactive islands

Agent: tk-architect   Branch: `task/ADR-007-preact`   Date: 18 Dec 2026

## Done

- Wrote `docs/v2/architecture/adr/ADR-007-preact-islands.md` (status Proposed for versions and
  limits; Preact itself decided by D-27, D-61, D-111).
- Nothing installed. `package.json`, the lockfile, `src/` and `scripts/` untouched.

## Checked and measured

- `package.json`: `astro ^4.16.18`; lockfile resolves `astro` 4.16.19, `vite` 5.4.21,
  `@babel/core` 7.29.7.
- `npm view @astrojs/preact versions`: 3.5.4 is the last 3.x; `latest` is 6.1.7. None of 3.5.4,
  4.0.0, 4.1.3, 5.1.5, 6.1.7 lists `astro` as a peer, so I matched on Vite: 3.5.4 needs
  `vite ^5.4.10` (Astro 4.16.18 needs `^5.4.11`); 4.0.0 needs `^6.0.1`, the same as `astro@5.0.0`,
  and was published two seconds before it.
- `preact` `latest` is 11.3.0, but `@preact/signals@1.3.4` (pulled by the integration) has peer
  `preact: "10.x"`. Newest 10.x is 10.29.8.
- Chosen: `preact@10.29.8` (MIT, unpacked 1,561,257 bytes) and `@astrojs/preact@3.5.4` (MIT,
  unpacked 19,211 bytes). Neither is deprecated. Engines fit Node 26.
- `scripts/ci/check-deps.mjs` `APPROVED` has `preact` but not `@astrojs/preact`: the install branch
  must add it or `check:deps` fails.
- `src/scripts/checkout.ts` is 911 lines (`wc -l`), matching the brief.
- `node .claude/scripts/prose-lint.mjs` on both files: 0 errors, 0 warnings.

## Open questions

1. Who runs the install? ADR-006 says the hooks block `npm install` for agents, and D-84 / D-97
   had Suhas run installs. D-111 says the lead runs it. If the lead's hook blocks it, this becomes
   a stop-list item (lockfile change) for Suhas.
2. The browser size of Preact is not measured (no install). L1-1 must report it against the NFR-1
   budget of about 15 KB gzipped per page.
3. The `tsconfig.json` JSX settings are from Astro's Preact guide as I know it, not read from the
   package (its registry readme was empty). The L1-1 build confirms them.
4. `@astrojs/preact` 3.x gets no more releases while the site stays on Astro 4 (`legacy` tag).
   An Astro upgrade is a separate decision, not proposed here.

## Hook blocks

- A read-only command containing `2>/dev/null` was refused: "Blocked by Tantu Kala guardrails:
  shell commands may not change protected files". I reran it without the redirect, using Glob.
- `git commit` was refused with the same message three times (`-m` with the
  `Co-Authored-By: ... <noreply@anthropic.com>` line, and `-F -` with a heredoc). The likely
  trigger is the `>` in the e-mail address read as a redirect (assumption). I stopped there: both
  files are staged on `task/ADR-007-preact`, not committed. The lead commits.

## Lesson for the lead

The registry's `latest` tag is the wrong default for a project pinned to an old framework major.
Both packages here have a `latest` that would break the build on Astro 4 (Preact 11 and
`@astrojs/preact` 6), and neither package says so in its peer list. The fit only shows when you
match the shared tool underneath (Vite here) and the peers of the dependencies' dependencies. So
an install for an older stack always names exact versions, and `astro add` is off the table.
