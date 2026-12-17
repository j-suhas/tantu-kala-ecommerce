# RT-1 rulings

- Ruling: redirect rule checks live in `src/lib/redirects.mjs`, not `.ts` — plain-Node scripts cannot import `.ts`, and one shared implementation was the plan's goal — cost if wrong: rename to `.ts` and add a loader.
- Ruling: a non-default sort always uses the `/shop/?...` query form, never a clean landing URL — a landing path cannot carry the sort and state must round-trip — cost if wrong: one condition in `shop()`.
- Ruling (superseded, fix round 1): an order reference must match `/^TK-\d{4,6}-[A-Z0-9]{4}$/` (uppercase), the shape `src/lib/order.ts` makes (lead ruling) — `TK9876543210`, `p9876543210`, `TK-98765-43210` and plain phone numbers all throw — cost if wrong: a new reference format needs this regex changed.
- Ruling (fix round 1): `check-url-registry.mjs` takes an optional 2nd argument (registry file); an unreadable or malformed registry gives "cannot read <file>: ..." and exit 3. Redirect rules also refuse `from` or `to` starting with `//` and a `from` containing `*` or `:`.
- Ruling: `parseShopQuery(search, index?)` takes an optional index; without it slugs are checked by shape only. Unknown keys are reported (tracking keys are not); the ignored list is capped at 10 entries of 40 characters — cost if wrong: the page notice shows less detail.
