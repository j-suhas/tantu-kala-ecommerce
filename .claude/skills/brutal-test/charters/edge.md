# Edge — extreme and odd inputs (owner: tk-test-breaker)

Mission: every input the change touches, pushed past its limits.

- Names: 1 char, 50, 51, 200; Devanagari/Tamil/Bengali with vowel signs (e.g. `सुहास`), emoji,
  RTL text, leading/trailing spaces, apostrophes and hyphens, only spaces, HTML/script text.
  (Known example: the v1 name check `^[\p{L}][\p{L}\s.'-]{1,49}$` rejects names with combining
  marks such as Devanagari matras — check whether the change keeps or fixes it.)
- Phone: +91, 0-prefixed, spaces/dashes, 9/11/12 digits, starting 1–5, all same digit.
- Pincode: 000000, starting 0, 5/7 digits, valid-but-non-delivery, valid pin with a city from
  another state, API timeout.
- Address: 9 vs 10 characters, 2,000 characters, newlines, only punctuation.
- Quantities: 0, 1, max stock, max+1, 999, negative or decimal via URL/devtools/localStorage.
- Money edges: exactly at a coupon threshold, 1 rupee below, exactly at free-shipping, discount
  that rounds (ceil), 100 % discount, product with price 0 or missing.
- Dates/time: order at 23:59 IST and 00:00, festival cut-off day, device clock wrong.
- Data: product with no image, 1 image, 12 images; very long product name; missing optional
  fields in `products.json` (add-a-product = one JSON entry must still build).
