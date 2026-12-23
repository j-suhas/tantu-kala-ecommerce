# Task brief: ADR-007, Preact for the interactive islands

- Requirement IDs: NFR (zero JS by default, mobile performance), CAT-2 (filters), CAT-5 (personalisation), CHK-* (later checkout)
- Decisions: D-27 and D-61 (Preact chosen), D-111 (Suhas approved the install, 18 Dec), D-84 and D-97 (how test dependencies were approved, for the format)
- Role: architect (tk-architect)   Release: R1   Risk: low   Size: S
- Branch: `task/ADR-007-preact` (created by the lead; first command `git switch task/ADR-007-preact`)
- Files to create: `docs/v2/architecture/adr/ADR-007-preact-islands.md`, `work/ADR-007/handoff.md`
- Files NOT to touch: `package.json`, the lockfile, `src/`, `scripts/` (the lead installs after the ADR is merged), any other ADR
- Read only: `docs/v2/architecture/lld/LLD-02-COMPONENTS.md` sections 2 and 4, `docs/v2/architecture/adr/ADR-006-test-dependencies.md` (format), `scripts/ci/check-deps.mjs` (the approved-list mechanism), `package.json` (versions in use), DECISIONS-LOG rows D-27, D-61, D-111

## Why

Preact was chosen twice and approved by the owner, but nothing is installed and no ADR records the exact
packages, versions or limits. `check-deps` blocks any unlisted dependency, so the install needs this
record first. The filter bar (L1-1) and add-to-cart (L1-2) need it.

## What to produce: the ADR

1. Context and decision in plain language (the owner reads it), then the **exact packages** (`preact`, `@astrojs/preact`), the **versions compatible with the Astro version in `package.json`** (read with `npm view <pkg> peerDependencies engines version` and `npm view @astrojs/preact versions --json`; say which pair you chose and why), license, and installed size from the registry's `dist.unpackedSize`.
2. Where it may be used: only the islands listed in LLD-02 section 4; components never import islands; every other page ships zero JavaScript. State the hydration directives (`client:idle`, `client:visible`) per island.
3. Options considered, short: Preact (chosen), plain TypeScript with the v1 pattern for the small islands (what the v1 checkout does today, 911 lines), a heavier framework. One honest paragraph on the cost of Preact (about the size you read from the registry, plus the Astro integration) against zero-JS default.
4. Consequences and rollback: what changes in `package.json`, `astro.config`, `tsconfig` (JSX settings), `check-deps.mjs` approved list; the exact command sequence the lead runs; how to remove it again.
5. A one-line test plan: the first island's test, and that `npm run build` output for a page without an island contains no framework script (a command that proves it).
6. `work/ADR-007/handoff.md`: what you checked and measured, open questions, "Lesson for the lead".

## Rules

- Report only what `npm view` and the files show; label every assumption. No installs.
- Plain language, no filler; run `node .claude/scripts/prose-lint.mjs` on both files.
- If a hook or the network blocks `npm view`, stop and quote the block.

## Acceptance criteria

- [ ] ADR names exact packages and versions with the registry facts that support them.
- [ ] The rollback steps and the lead's install commands are written out and complete.
- [ ] Only the two listed files created; prose-lint 0 errors.

## Out of scope

Installing anything, writing islands, Tailwind, testing libraries.
