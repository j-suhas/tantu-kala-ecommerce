# Review R1-PARITY (23 Dec 2026)

Verdict: approve

Reviewer: tk-reviewer (read the brief, plan and the full diff; ran nothing, the lead ran the tests). No Blocker or Major.

Order rule 5 holds: the total above the button and the summary total are set from the same string in the same function, nothing else writes either, and the check at submit is unchanged.

| # | Note | What the lead did |
| --- | --- | --- |
| 1 | New documents not committed | Committed |
| 2 | Gallery with several photos never exercised | `gallery-proof.mjs`: 7 of 7 checks pass, script on and off; screenshot saved |
| 3 | [OWNER] markers on product pages ignore the home page switch | One switch, `showOwnerMarkers` in `site.mjs`; with it off, no marker is left on 40 pages |
| 4 | `size` not checked | Must be text, else the content check fails; unit test; one line in ARCHITECTURE 3.1 |
| 5 | Emoji test misses the tick mark | Added |
| 6 | Dead floating-bar code in old tests | Removed |
| 7 | Parity table does not mention Facebook | Added |
| 8 | Home and related cards no longer have a heading each | Accepted, see ruling |

## Rulings
- Cards have no per-product heading. The shop list never had one, cards sit in a list, and each card is one link named after the piece. Shop, home and related pages now behave the same.
- No separate tk-security pass. The `checkout.ts` change is display text, one element id and removed animation; it adds no input, request, stored value or amount. tk-reviewer checked the amounts.
