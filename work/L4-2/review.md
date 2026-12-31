# L4-2: review

**Security and code (tk-security, Opus), 25 Dec:** approve while the page is closed; 5 Minor, 1 Nit. The one that mattered: leaving "Pieces in all" untouched dropped the key of a request that may already be saved, so a retry could send it twice. All repaired in fix round 1, with the device findings.

**Second look at the round:** the lead read the whole change in `src/`. No reviewer read it again; the final review of the release covers it.

Rulings 1 to 23 confirmed.

**Before the forms open** (one switch, `REQUESTS_OPEN`, for custom and bulk):
- the new checkout is on, and `patches/checkout.patch` is applied, with checkout tests for both links;
- `/bulk-order/` in the URL registry, `check:seo` on an open build;
- the browser tests of L4-1 and L4-2 in CI, with the skipped Back test explained;
- one bulk request with address and photo on the test script; Back on a real iPhone.

**SECURITY.md at SEC-REL.** T2: "The bulk form shows and sends no price; the owner quotes by hand." T4: "A bulk request's address and company stay in that tab until saved or cleared, and are dropped on reopening after 24 hours; the WhatsApp text has no address, phone or email field." T12: "The privacy page names company, delivery address and pincode whenever the forms are open."

Verdict: approve
