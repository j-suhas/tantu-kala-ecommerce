# L5-1, script half: review

**tk-security (Opus), 25 Dec, safety and code in one:** approve. No Blocker or Major, 3 Minor, 4 Nit. Repaired by the lead in a4b19ed (a phone or an order number typed in Mark shipped; an order number in the cell; the stricter test guard; rulings 12 and 13). The lead's repairs had no second review. Not taken: refusing when `take_` gives 0.

R-22 closed with accepted limits (someone who knows a phone or a reference can block its lookup for ten minutes; tries of the same moment can be missed). R-48 closed for the link. R-24 and R-25 closed for the script, open for the page.

**Later**
- MIG-1 fills `statusAt` and one whole phone for each old order.
- SECURITY.md at SEC-REL, T4: "`order.status` answers only when reference and phone match one single row; every miss gets the same reply and the same work. Five failed tries per reference and per phone in 10 minutes; tries at the same moment can be missed, and someone who knows a phone or reference can block its lookup: both accepted. Courier, number and link go out only for Shipped and Delivered; phones, references and numbers shared with another customer's row are held back."

Verdict: approve

# L5-1 page half: review

**Security and code (Opus), 25 Dec:** 1 Major, 4 Minor, 3 Nit; all repaired by the lead: the page is emptied when it is left, nothing is taken over after Back or a reload, one automatic retry, true words for a customer who paid or got a refund.

**Device and look (tk-test-device), 25 Dec:** no Blocker, no Major, 4 Minor, 3 Nit (`tests/device.md`).
- Repaired by the lead: D1 (an error under a field that has the focus is read out), D3 (the field in error stays on a small screen with large text), N1 (`*TK-…*` from WhatsApp), N3 ("about 20 seconds").
- Accepted: D2. After a reload on a slow line, what she types before the script runs is lost. The page cannot tell her typing from what the browser filled in, and on a shared phone that can be a stranger's number.
- D4 goes into the launch checklist: open this page only when orders go to the new script. N2 to LATER.

The lead's repairs had no second reviewer; the final review of the release covers them.

**To open it:** `SITE.ordering` on the new order script, `PUBLIC_API_URL` set, then `STATUS_OPEN` in `src/components/status/open.ts`. The link from the order screen comes with L3-3 part B.

**SECURITY.md at SEC-REL, T4:** "The status page keeps reference and phone in memory only and clears them when the page is left. The reference leaves the site only in a WhatsApp message the customer opens herself, the phone only in the lookup. Courier links are checked for https and exact host in the script and again on the page."

Verdict: approve
