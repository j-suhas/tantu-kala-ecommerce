# Data — order → Sheet → notification is exactly right (owner: tk-test-data)

Mission: every field the customer gives arrives once, correctly, in the right column, and the
owner is told.

- For each order in your run, compare field by field: site summary ↔ POST body ↔ fake-sheet row
  ↔ email body. Items text, counts, subtotal, coupon, client total, verified total, name, phone,
  full address (address + city + state), pincode, note, status, IST timestamp.
- Column order and headers match `apps-script/Code.gs` (the owner's Sheet depends on them).
- Status flow: NEW → CLAIMED PAID only; never overwrites VERIFIED/SHIPPED set by the owner
  (edit the fake row to VERIFIED, then claim-paid again).
- Timestamps: IST conversion, missing/garbage `createdAt` → "(server time)" tag.
- Privacy: nothing beyond what checkout needs is stored; no customer data in logs, git, test
  fixtures or reports (use `UAT-` names and fake numbers like 9000000001).
- When the brief says so: repeat 3 orders on the **test Google Sheet** and confirm the real row
  and the email in the owner's test inbox match the local fake. Report any difference between
  fake and real (that's a fidelity bug in the fake).
