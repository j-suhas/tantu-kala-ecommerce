# Review: DES-R3 part A

Reviewer: the lead. A mockup changes no code or data, so there was no separate tester or reviewer agent.
The built pages get their own testers and a parity check.

Spec fit: brief items 1 to 3 are drawn with every listed state. Sample data only; owner facts are [OWNER] markers.

Rulings on the open points in `gates-a.md`:
1. The embox sentence appears only when payee name and UPI ID are set and confirmed in config.
2. "Your current offer is better, so we kept it." approved.
3. The amount in the Place order button approved.
4. No hero photo, countdown in days and hours: approved.
5. Ordering stays open after the festival cutoff, with the warning: approved (DEFAULTS row 21).

## Part B

Spec fit: brief items 4 to 11 are drawn with every listed state. Policy text is a draft: tk-content and
tk-brand work on it in L8-2, and Suhas and a professional approve it.

Rulings on the open points in `gates-b.md`:
1. `order.status` also returns the tracking number, only when reference and phone both match (R-22 holds).
2. `order.payInfo` gets "already paid" and "closed" replies, only for a correct token (R-09, R-23). A wrong token always gets "not valid".
3. The pay page has no "I've paid"; it offers the WhatsApp confirmation.
4. `review.create` gets display name (optional), consent (stored) and up to 3 photos. No consent means it is never published. A review without a name shows "Tantu Kala customer".
5. Photo progress is a status word and a moving bar, no percentage.
6. A full festival warns and never blocks. A combo with a sold-out piece is sold out.
7. Limits: 1,000 characters for a request, 500 for a review.

## Sourcery on PR 84, 13 findings, triaged by the lead

| Finding | Result |
| --- | --- |
| Store header on pay, status, review and checkout pages | Fixed, and in part A's two pages: slim header as in LLD-02 |
| Occasion missing on the custom form (REQ-1) | Fixed |
| Name hint against the ruling | Fixed |
| "Payment claimed" marks the wrong step | Fixed |
| Pay link shape; missing contract fields; review consent and photos | Already in the CTR-1 brief |
| Photo retry after a lost reply; request saved without its photo folder; combo check on the server; which product a review is about | Right. Added to the CTR-1 brief |
| Submit button enabled in the first state | Rejected: state 1 is the loaded page, and the loading state shows it disabled |
| 10-day quote on custom orders | Rejected: LLD-06 gives every quoted request 10 days. DEFAULTS row 29 so Suhas can change it |

Verdict: approve
