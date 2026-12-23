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
anyPieceGetsOffer(products: OfferProduct[], settings: PricingSettings, now): boolean  // OfferProduct = PricedProduct + stock
BANNER_MAX = 80
```

- The site is static: a campaign chosen at build time goes stale until the next publish. Part B must decide what the countdown script re-checks in the browser (start, cutoff, end).
- "Order by 20 October" must not stay up after the cutoff. The banner text is fixed, so both the page and the script have to hide or replace it once `isPastCutoff` is true.
- Until L3-1 is live the cart prices from `src/config/site.mjs`. The promo bar must not advertise an offer from `SETTINGS` that the cart does not give.
- `anyPieceGetsOffer` needs `stock`: pass `products.json` entries or `products` from `src/data/products`. `/pricing.json` has no stock.
- `arrivesAfterEnd` does not check that the campaign is running; call it only with an active one.
- `deliveryEstimate().beforeRakhi` and `SITE.rakhiDateISO` still exist (old Rakhi line).

## For the lead: connect the build check

In `scripts/validate-content.mjs`, just above `const failures = strict ? ...`:

```js
const campaignFile = resolve(root, 'src/config/campaigns.mjs');
const { campaignProblems } = await import(pathToFileURL(resolve(root, 'src/lib/campaign.ts')).href);
try {
  const { CAMPAIGNS } = await import(pathToFileURL(campaignFile).href);
  errors = errors.concat(campaignProblems(CAMPAIGNS, { occasions: taxonomy.occasions }).map((message) => ({ message })));
} catch (error) {
  errors.push({
    message: `src/config/campaigns.mjs cannot be read. Look for a missing comma, a bracket that is not closed, or an apostrophe inside '...' text (write "Mother's Day" in double quotes). Details: ${error.message}`,
  });
}
// The whole file, comments too: it sits in a public repository (THREATS R-21).
if (/revenue[\s_-]*target/i.test(readFileSync(campaignFile, 'utf8'))) {
  errors.push({ message: 'src/config/campaigns.mjs mentions a revenue target. This file is public: take it out.' });
}
```

### `tests/unit/content-build.test.ts`

Replace the `checkContent` signature:

```ts
function checkContent(catalogue: unknown[], campaigns = 'export const CAMPAIGNS = [];') {
```

Replace its copy line (`for (const f of [...]) copyFileSync(f, at(f));`):

```ts
  const copied = ['scripts/validate-content.mjs', 'src/lib/content.ts', 'src/lib/campaign.ts', 'src/lib/pricing.ts', 'src/config/taxonomy.mjs'];
  for (const f of copied) copyFileSync(f, at(f));
  writeFileSync(at('src/config/campaigns.mjs'), campaigns);
```

Add at the end of the file:

```ts
describe('the festival list in the content step', () => {
  const festival = (extra = '') =>
    `export const CAMPAIGNS = [{ id: 'diwali-2027', name: 'Diwali 2027', occasionTag: 'occasion:diwali', ` +
    `startISO: '2027-10-01T00:00+05:30', cutoffISO: '2027-10-20T23:59+05:30', endISO: '2027-10-29T23:59+05:30', ` +
    `bannerText: 'Fixture banner'${extra} }];`;
  const run = (campaigns: string) => checkContent([entry()], campaigns);

  test('passes a good festival', () => {
    const r = run(festival());
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
  });

  test('stops on a sales goal', () => {
    const r = run(festival(', revenueTarget: 50000'));
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('src/config/campaigns.mjs: campaign "diwali-2027": remove "revenueTarget"');
  });

  test('stops on a sales goal written in a comment', () => {
    const r = run('// revenue target 50000\nexport const CAMPAIGNS = [];');
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('mentions a revenue target');
  });

  test('says which file is broken and what to look for', () => {
    const r = run("export const CAMPAIGNS = [{ name: 'Mother's Day' }];");
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('src/config/campaigns.mjs cannot be read. Look for a missing comma');
  });
});
```

Neither block has been executed. After adding both, run `npm run build` and `npx vitest run`.

## Later

- The cart does not limit a piece with `stock: 0` (`if (cap && ...)`, `src/scripts/checkout.ts` lines 93 to 94); the offer check treats it as not buyable.
- `work/release-launch/THREATS.md` R-21: the build-check half is closed only after the lines above are in.
- `docs/v2/guides/ADD-CONTENT.md`: a festival section (the comments in `campaigns.mjs` are the source).

## Lesson for the lead

- Concept: a yes/no answer about "can anyone get this" has to obey every limit the cart applies, not only the pricing rules. Stock lives in the cart, not in the engine.
- Check: ask where else a quantity is limited before trusting a trial order; and have one test per limit.
- Mistakes: my first offer check ignored stock; my first imports had no `.ts` extension, so the build check would have crashed while all 74 tests passed; the example instructions did not match the file.
