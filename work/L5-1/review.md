# L5-1, script half: review

**tk-security (Opus), 25 Dec, safety and code in one:** approve. No Blocker or Major, 3 Minor, 4 Nit. Repaired by the lead in a4b19ed (a phone or an order number typed in Mark shipped; an order number in the cell; the stricter test guard; rulings 12 and 13). The lead's repairs had no second review. Not taken: refusing when `take_` gives 0.

R-22 closed with accepted limits (someone who knows a phone or a reference can block its lookup for ten minutes; tries of the same moment can be missed). R-48 closed for the link. R-24 and R-25 closed for the script, open for the page.

**Later**
- MIG-1 fills `statusAt` and one whole phone for each old order.
- SECURITY.md at SEC-REL, T4: "`order.status` answers only when reference and phone match one single row; every miss gets the same reply and the same work. Five failed tries per reference and per phone in 10 minutes; tries at the same moment can be missed, and someone who knows a phone or reference can block its lookup: both accepted. Courier, number and link go out only for Shipped and Delivered; phones, references and numbers shared with another customer's row are held back."

Verdict: approve
