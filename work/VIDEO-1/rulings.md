# VIDEO-1 rulings

| Ruling | What | Why | Cost if wrong |
| --- | --- | --- | --- |
| R1 | Video name and campaign: at most 60 characters, not 80 | The order contract keeps 60 (`apps-script/Contract.gs`); 61 to 80 would be dropped once the checkout sends them | One constant in `src/lib/video-links.ts` |
| R2 | They must start with a letter or digit, and may not read as a phone number (ten digits with signs between) or an order number | The order script drops such values; `reel-2026-12-24-01` is one | A few names refused that today's email would take |
| R3 | A product's default campaign is its own name in the address | The brief names only the occasion default | Pass `--campaign` |
| R4 | An occasion wins over a product with the same name | Short command; no such product today | That product would need a second form of the command |
| R5 | A sold-out product gets a link | It has a page | One filter |
| R6 | The command reads the site address as `astro.config.mjs` does, not through `SITE.url` | `import.meta.env` does not exist in plain Node | One line in `scripts/video-link.mjs` |
| R7 | Built on `worktree-agent-a63fed50be1008cb4`, not `task/VIDEO-1-links` | The guardrail hook refused the switch; no other way was tried | The lead cherry-picks the one VIDEO-1 commit onto the release branch |
