# Flows — every screen, every path (owner: tk-test-journey)

Mission: every screen the change touches, plus one before and one after, works on a phone.

- Map the paths first: entry points (home, category/landing, product, search engine/IG link with
  UTM, direct deep link, 404) → cart → checkout → pay → done. Write the map in the report.
- Each path: forward, **back button at every step**, refresh at every step, open in a new tab,
  share link opened cold. Cart and form content must survive or fail honestly, never silently
  half-survive.
- Every link and button on touched screens: goes somewhere real, tap target ≥ 44 px, no dead
  ends, visible focus.
- Empty states: empty cart, no products in a filter, sold-out product, all sold out.
- Error states: webhook down (stop the fake), slow network, pincode API down — the customer must
  still see a clear next step and the order must not be recorded twice.
- Mixed carts: crochet + macramé + pipe cleaner; 1 item; 30 items; same item twice.
