# UAT-1: the owner's test checklist for R1 (ticket #52)

Release R1 · Role tk-qa · Effort low · Size S · Risk low

Why: Suhas tests the release on his phone and approves with the merge button; the release PR cannot open without `work/release-r1/UAT.md`.
Write `work/release-r1/UAT.md` in plain words (he does not read code): what to open, tap and look for on home, shop, a product page, cart, about, contact and the 404 page; how to start the site and the phone test (`npm run uat`, `npm run uat:phone`; check `package.json` and `docs/v2` for the exact commands, do not guess); what is not in R1 on purpose (no checkout, policy pages, collections; the shop pages show Rakhi only); a pass or fail box per item and a place for notes. Do not invent facts, prices or claims. Use `docs/truth/VOICE.md` for tone; run `humanize` and `node .claude/scripts/prose-lint.mjs` on it.
Done means: the file exists, every command in it was run or read from `package.json`, and a stranger could follow it.
