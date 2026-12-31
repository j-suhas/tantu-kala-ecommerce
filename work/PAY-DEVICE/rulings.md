# PAY-DEVICE: rulings

| # | What | Why | Cost if wrong |
| --- | --- | --- | --- |
| 1 | On a computer the second way stays a fold that looks like a button ("Pay on this device with a UPI app"), now above "I've paid" | Smallest change; most computers have no UPI app | One press more for a device that is guessed wrong |
| 2 | Fault 2 is repaired on the order status page, not at "I've paid" | "I've paid" already says so after 23 to 29 ms. `LATER.md` line 19 copied the finding L5-1 N2, which is about "Check status" | None: a test now holds "I've paid" to 300 ms |
| 3 | The two columns start at 768 px, but not on a screen lower than 500 px | A phone on its side (844 x 390) keeps today's look | One CSS condition |
| 4 | The total and "Place order" stay in sight beside the form, on every screen with two columns, also at 1024 px and more | With two columns alone the button would be 900 px above the last field. The mockup says "nothing is sticky" because a bar on a phone covers inputs; this column covers nothing | Take out one CSS line (`.co-side`) |
| 5 | The choice "Back to your cart" is kept in `sessionStorage` (`tk_left_order_v2`: the order number only) | "For this visit" is a tab. Opening the order again takes it back | A new tab shows the order again |
| 6 | "This page did not load" comes after 15 s from the stylesheet, or at once when the page itself knows. A script that comes later still takes over | L5-1 measured 9.7 s on a weak line, so 10 s would frighten people whose page is about to work. No inline script: `check-csp` allows one for the whole shop, and a second needs a security review | A number in `checkout.css` |
| 7 | The key of a payment link still stays in the address when the first script of `/pay/` is lost. Not repaired here | Only a script can take it out, and the one that does so is the lost one. Loading the page again then works. Two ways for later in the handoff | The next person on a shared phone could open that address (the page is closed today) |
| 8 | "Tap I've paid" became "Use I've paid", other places say "Press" | "Press" makes that line wrap at 360 px and pushes the pay button 26 px down. The least gap in that line is 8 px instead of 12 | Words |
| 9 | "Pay from another phone (QR)" stays on an iPad | True there too: the code is scanned with a phone | Words |
| 10 | A screen that is drawn anew jumps to its place, without smooth scrolling | Safari stops its smooth scrolling half-way (N3). Same rule as on the payment link and order status pages | `show` in `parts.tsx` |
