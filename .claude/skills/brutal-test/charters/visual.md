# Visual and words — what the eye sees (owner: tk-test-look)

Mission: it looks and reads like the approved design and voice, and like a person made it.

- Compare touched screens with `docs/design/mockups/*.html` and `docs/truth/DESIGN.md` at 360 px
  and desktop: spacing, type sizes, colours (tokens only), image crops, alignment. Screenshot
  side by side.
- Run `design-gates`: Floor issues never ship (overflow, cut text, overlapping, tiny tap
  targets, broken images); Reflex issues need a fix or a logged waiver.
- Words: run `humanize` checks and `node .claude/scripts/prose-lint.mjs <files> --extra
  docs/truth/VOICE-never.txt` on changed copy. Typos, mixed tone, invented facts (ratings,
  reviews, "bestseller", delivery promises not in the data) are Major.
- Broken or missing images, wrong alt text, OG preview image and title for shared links.
- Consistency: the same thing has the same name, price format (₹ and spacing) and button label
  on every screen.
