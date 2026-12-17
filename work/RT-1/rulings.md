# RT-1 rulings

- Ruling: redirect rule checks live in `src/lib/redirects.mjs`, not `.ts` — plain-Node scripts cannot import `.ts`, and one shared implementation was the plan's goal — cost if wrong: rename to `.ts` and add a loader.
- Ruling: a non-default sort always uses the `/shop/?...` query form, never a clean landing URL — a landing path cannot carry the sort and state must round-trip — cost if wrong: one condition in `shop()`.
- Ruling: an order reference needs at least one letter (plus letters, digits, dashes, max 40) — rejects phone numbers like `9876543210` and `98765-43210` — cost if wrong: a purely numeric reference format would be refused.
- Ruling: `parseShopQuery(search, index?)` takes an optional index; without it slugs are checked by shape only. Unknown keys are reported (tracking keys are not); the ignored list is capped at 10 entries of 40 characters — cost if wrong: the page notice shows less detail.
