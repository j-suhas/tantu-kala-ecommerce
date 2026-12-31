# NFR-PASS, with ROB-1 part B, SEC-REL and DES-REL: review

tk-reviewer (Sonnet), 26 Dec, on 69deebb, all code of the lead in this branch: **approve**, no Blocker, no Major, 4 Minor, all repaired:

1. `check-pii.mjs`: a cut in the middle of a strange address could make it look like an allowed, shorter one. The last 200 characters of a piece now always belong to the next one; a test for it.
2. A photo name with an umlaut typed on a Mac gave a card without a photo: the name is brought to one spelling.
3. `sharp` stands under `dependencies` now, because the site build needs it. Same package, same version.
4. The timer of "did not load completely" says nothing about a later order.

These four repairs were not read by a second person; the unit tests cover the first. Safety and design of the release: `work/SEC-REL/review.md`.

Verdict: approve
