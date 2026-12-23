# Rulings: F-2

- **"Legacy" product (lead, after the builder's report).** A product is legacy when it has no `type:` and no `occasion:` tag. The brief said "no `tags` field", but all 26 real products carry free tags, so that rule would have failed them in default mode. Default mode warns on legacy products and exits 0; `--strict` fails them and says "run task C-1".
- **Overlap (lead).** Overlap between two landing pages is shared products over the union of both, above 80%, counting explicit tags only (LLD-01 section 5, "primary sets").
- **Size class (lead).** The only one `types.ts` defines is `shippingClass` (`standard` or `large`); the check uses that.
- **Node 22.18 or newer (lead, open for the owner).** The script loads a `.ts` file directly, which needs Node 22.18 or newer. Before C-1 wires `--strict` into `npm run build`: add `"engines": {"node": ">=22.18"}` to `package.json` and a `.nvmrc`, and confirm the Cloudflare build's Node version. The draft CI file uses `node-version: 22`. Not done here: `package.json` is outside the task's scope.
- **Self-include and cycles (lead).** The brief forgot them; the reviewer found them; the builder added them.
- **No five-tester pass for this task (lead, D-72).** A pure checker with no page, money or customer data; unit tests, a reviewer and the lead's re-run stand in. The release pass tests the build with everything else.
- **Reading a task-worktree mess (lead).** The builder's demo file `src/config/collections.mjs` could not be deleted by the hooks (a delete is blocked, a create is not); it was untracked and never committed; the lead removed the whole agent worktree.
