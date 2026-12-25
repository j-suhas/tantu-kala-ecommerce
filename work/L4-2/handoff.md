# Handoff: L4-2, bulk and corporate request

- Branch: `task/L4-2-a-page`, not pushed. Status: done against a pretend server. The switch is closed.

## Done

- `/bulk-order/`: filled from the bag with pieces, numbers and choices. Company, budget, date, notes, up to 5 photos, contact, delivery address. No price on the page or in its data. All seven states of the mockup.
- An empty bag, a piece that is gone, a sold-out piece, more than 50 kinds, and a bag that changed in another tab or behind Back.
- Same switch as the custom form (`src/components/request/open.ts`). While it is closed nothing of either page is in the build.
- The privacy page names company, delivery address and pincode, only while the switch is open.
- The form is now in parts: `rules.ts`, `sending.ts`, `PhotoField.tsx`, `parts.tsx`, `RequestApp.tsx` for both types; `request.ts` and `custom.tsx`; `bulk.ts`, `bulk-form.tsx` and `pieces.ts`.

## Script of each page, gzipped

| Build | Custom before | Custom now | Bulk |
| --- | --- | --- | --- |
| Old cart, as the shop is today | 19,418 | 19,252 | 22,952 |
| New bag on | 20,543 | 20,356 | 24,468 |

## For the lead

1. `work/L4-2/patches/checkout.patch`: the bulk card and the over-limit notice lead to `/bulk-order/` while the switch is open, else to WhatsApp as today. `git apply --check` accepts it. Tried in a copy: both builds pass, and the closed one holds nothing of it. The browser tests of the checkout did not run with it.
2. Before opening: `/bulk-order/` in the URL registry next to `/custom-order/`, and a `bulkOrder()` in `src/lib/urls.ts`.
3. The bulk form fills itself only when `SITE.ordering` is not `'old'`.
4. Browser tests: `npx playwright test -c work/L4-2/e2e-proposed/playwright.config.mjs`, with `TK_UAT_SLOT`. `TK_ORDERING=old` runs the one test for the old cart. Not on the slot of an L4-1 run at the same time.

## Refused by the guard

A shell command that wrote files next to the name of a protected file, and one that changed `site.mjs` in a throwaway copy. The first I did with the Write tool inside my scope, as the message says. The second I dropped: the test build changes the value while it is read.

## Not checked

Real phones, a kept page on a real iPhone (WebKit under Playwright always loads the page again), TalkBack and VoiceOver, the real order script, the in-app browsers of WhatsApp and Instagram. Contrast was not measured again.

## Later

- The custom page could name the bulk page, and the other way round.
- `RequestMessage` in `src/lib/whatsapp.ts` could get a field for the company and let the caller choose the first line.
- The text checks (too wide, too small) stand in the look tests of L4-1 and L4-2. Put them in one file when they move into CI.

## Lesson for the lead

- Concept: reading can also change something. `getBag()` looks like a question, but on a phone with the old cart it moves that cart.
- What to check: for each "only reads" in a brief, open the function and look for a write. For "Back", ask the browser whether it really kept the page. Our test server forbids that with one header, so an earlier version of the test passed without testing it.
- Mistakes: the first quantity row was too wide at 320 px with large text, and "+" turned a typed 1500 into 1. The layout test found the first, looking at the screens the second.
