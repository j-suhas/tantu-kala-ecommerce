# Task brief: DEP-1, two version bumps

- Role: tk-data   Release: launch   Risk: medium (build tools)   Size: S
- Branch: `task/DEP-1-bumps` · PR base: `release/launch`
- Asked by Suhas, 23 Dec: "try both bumps in one task inside release/launch. Keep them if every suite passes; otherwise move them to LATER.md."

## Goal
`sharp` 0.33.5 to 0.35.6 (Dependabot #80) and `@astrojs/sitemap` 3.2.1 to 3.7.8 (Dependabot #81), exact versions, no other change. These are existing packages, not new ones.

## Acceptance criteria
- [ ] `package.json` and the lockfile change only for these two packages and what they pull in. List every new transitive package.
- [ ] Before and after, compare `dist/sitemap-*.xml`: the same set of addresses.
- [ ] `node scripts/optimize-images.mjs` still runs, on a copy of one image in your scratch folder; do not change any file under `public/images/`.
- [ ] `npm audit` before and after, both pasted.
- [ ] Build, `npm test`, every `check:*`, and the core order browser test pass.
- [ ] If one bump fails, keep the other and say exactly why the first failed.

## Threats (work/release-launch/THREATS.md)

R-40 (patched sharp) and R-54: list each `npm audit --omit=dev` finding that is left, with a fix or the reason a static build is not affected. A major astro upgrade is out of scope.
