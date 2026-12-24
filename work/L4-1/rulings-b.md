# Rulings: L4-1 part B

Each one: what, why, cost if wrong. The lead confirms the ones marked **confirm**.

1. **confirm** Drive permission `drive.file`, through Google's own Drive service (v3) in `appsscript.json`. It reaches only files the script made. As far as I know `DriveApp` works only with the permission for the whole Drive (R-42); I did not try it. Cost: the permission and about 15 lines in `Uploads.gs`.
2. **confirm** `DRIVE_FOLDER_ID` is gone. With `drive.file` the script cannot save into a folder made by hand. It makes "Tantu Kala photos" itself and finds it by name; the test copy has "(test)" behind it. Cost: a renamed folder means a second one for later requests.
3. **confirm** A filled hidden field keeps the contract's answer, `ok` with empty data. The brief wants an error, but `tests/contracts/` and LLD-05 fix this answer and are not mine to change. The site's client turns it into `HONEYPOT`, so the page shows an error and never a success. Cost: one line in the router and the contract.
4. "Index out of order" in the brief is read as "outside the announced photos". Photo 3 may come before photo 2, because photo 2 can fail and be sent again alone. Cost: one condition.
5. Requests are taken while `ORDERS_OPEN` is not `true`. The contract has no such refusal for them, and a question costs nothing. Cost: one line in `prepare`.
6. The saving steps of `order.create` moved to `Saving.gs`, with the parts that differ handed in. `Orders.gs`, `Emails.gs`, `Claims.gs`, `Sheet.gs` and `Tokens.gs` changed for it, without another behaviour. L4-2 can use it for reviews. Cost: none seen, the earlier order tests pass unchanged.
7. The file is called `<ID>-photo-1.jpg`, not `<ID>-<index>`. The nightly email counts from 1, and the file opens on a computer. Cost: one line.
8. PNG is taken as well as JPEG, as the contract says, and goes through the same check for hidden details. Cost: 20 lines to remove.
9. A photo with EXIF, XMP, IPTC, a comment or an unknown part is refused, not cleaned. What hangs behind the end of the picture is cut off without a refusal. Cost: a photo from a browser that adds an unknown part goes to WhatsApp.
10. A picture that breaks off is accepted: the contract's own example is one. Cost: a broken picture in a private folder.
11. The kind of file comes from its bytes. A PNG sent as `image/jpeg` is saved as PNG. Cost: none.
12. Two copies of one photo at the same moment can both reach Drive. The second one goes in Drive's bin. Cost: none seen.
13. After one hour a photo that is saved already also gets `NOT_FOUND`. LLD-05 says one hour for the token, and the page offers no retry after it. Cost: one condition.
14. The daily total counts requests with a key. Rows that the owner writes by hand have none. Cost: one condition.
15. The email says how many photos the customer chose, not how many arrived. It goes out first. Cost: text only.
16. A request adds no row in Customers. A question makes nobody a customer. Cost: one line.
