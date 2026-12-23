# L2-1 part A: handoff

## For part B (`src/lib/campaign.ts`)

`Now = Date | number` (never text). `Campaign` comes from `src/lib/types.ts`; the list is `CAMPAIGNS` in `src/config/campaigns.mjs`.

```ts
parseIndiaTime(text: unknown): number | null
activeCampaigns(campaigns: readonly Campaign[], now: Now): Campaign[]   // open cutoffs first; header uses [0]
activeCampaign(campaigns, occasion: string /* slug */, now): Campaign | null
isPastCutoff(campaign: Pick<Campaign, 'cutoffISO'>, now): boolean
timeLeft(campaign: Pick<Campaign, 'cutoffISO'>, now): { days: number; hours: number } | null  // 0/0 = under an hour
arrivesAfterEnd(campaign: Pick<Campaign, 'endISO'>, days: number, now): boolean  // pass deliveryEstimate().maxDays
anyPieceGetsOffer(products: PricedProduct[], settings: PricingSettings, now): boolean
BANNER_MAX = 80
```

- The site is static: a campaign chosen at build time goes stale until the next publish. Part B must decide what the countdown script re-checks in the browser (start, cutoff, end).
- `arrivesAfterEnd` does not check that the campaign is running; call it only with an active one.
- `deliveryEstimate().beforeRakhi` and `SITE.rakhiDateISO` still exist (old Rakhi line).

## For the lead: connect the build check

In `scripts/validate-content.mjs`, just above `const failures = strict ? ...`:

```js
const campaignFile = resolve(root, 'src/config/campaigns.mjs');
const { campaignProblems } = await import(pathToFileURL(resolve(root, 'src/lib/campaign.ts')).href);
const { CAMPAIGNS } = await import(pathToFileURL(campaignFile).href);
errors = errors.concat(campaignProblems(CAMPAIGNS, { occasions: taxonomy.occasions }).map((message) => ({ message })));
// The whole file, comments too: it sits in a public repository (THREATS R-21).
if (/revenue[\s_-]*target/i.test(readFileSync(campaignFile, 'utf8'))) {
  errors.push({ message: 'src/config/campaigns.mjs mentions a revenue target. This file is public: take it out.' });
}
```

In `tests/unit/content-build.test.ts` line 30, add to the copied files: `'src/lib/campaign.ts'`, `'src/lib/pricing.ts'`, `'src/config/campaigns.mjs'` (without them that test fails once the lines are in).

These lines were not executed: a hook blocked the scratch dry run. After adding them, run `npm run build` and `npx vitest run`.

## Later

- `work/release-launch/THREATS.md` R-21: the build-check half is closed only after the lines above are in.
- `docs/v2/guides/ADD-CONTENT.md`: a festival section (the comments in `campaigns.mjs` are the source).

## Lesson for the lead

- Concept: a file that both the site build and a plain Node script import has two module loaders. Vite guesses a missing extension; Node does not.
- Check: any `src/lib` file a script imports writes `.ts` on its imports, with one test that loads it in plain Node.
- Mistake: my first version left the extensions off and all 74 tests passed; the build check would have crashed.
