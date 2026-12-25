# L4-1 part A: review

**tk-security (Opus), 25 Dec:** approve while closed. 1 Major before opening (the privacy page said nothing about requests and photos), 4 Minor; repaired in 9527551. R-10, R-15 and R-37 closed for this half.

**tk-reviewer (Opus), 25 Dec:** approve. 6 Minor, 2 Nit; repaired in 0f2f399 and 26a9db1. Rulings 1 to 42 confirmed.

**Before the page opens** (`src/components/request/open.ts`): the script live with its property `REQUESTS_OPEN` = `true`, `/custom-order/` in the URL registry, the browser tests into CI, `check:seo` on an open build, one run against the real script, one photo from an iPhone.

**Later:** `clean` of form-checks and the shared styles stand twice. SECURITY.md at SEC-REL: T7 "Request photos are redrawn on the phone; the original, its name and its location are never sent." T4 "Upload tokens stay in page memory; an unfinished request stays in its tab only, for 24 hours at most." T12 "The privacy page names request details and photos whenever the form is open."

Verdict: approve

---

# L4-1 part B: review

**tk-security (Opus), 25 Dec:** first changes needed: 1 Major (copies of one photo could fill the Drive, R-38), 5 Minor. Repaired in 1209d2f. Second look: approve. R-10, R-14, R-18, R-28, R-32, R-37, R-38, R-39 and R-42 closed in code; Google's consent still to be seen.

**tk-reviewer (Opus), 25 Dec:** 1 Major (README: "delete that folder" could be read as the folder with every photo), 3 Minor, 3 Nit. No fault in the saving or upload logic; `order.create` and `order.claimPaid` compared line by line, no change to notice. All seven points repaired by the lead in 2fce6d9; the lead's repairs had no second review.

**Later**
- A JPEG with a JFIF start and a false part length passes without a picture (R-37, low: private, `.jpg`). Refuse a JPEG that ends without a frame.
- ROB-1: erase must also find a photo folder by its name, and set `photoCount` to 0 if the row stays. `uploads.test.mjs` bans `Drive.Files` outside `Uploads.gs`. Try the weekly backup early: `drive.file` may not be able to copy the Sheet.
- LAUNCH-CHK: Script Property `REQUESTS_OPEN` = `true`; one photo from an iPhone on the test copy before the page opens.
- SECURITY.md at SEC-REL: T1 "A daily cap counts what is stored, not only rows; one photo of a request is saved at a time." T2 "A request's bag is a wish: a quote is priced from the price list, never from its text." T7 "The script reaches only Drive files it made (`drive.file`), makes them private and never shares."

Verdict: approve
