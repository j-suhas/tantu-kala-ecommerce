# PAY-DEVICE: rulings

| # | What | Why | Cost if wrong |
| --- | --- | --- | --- |
| 1 | On a computer the second way stays a fold that looks like a button ("Pay on this device with a UPI app"), now above "I've paid" | Smallest change; most computers have no UPI app | One press more for a device that is guessed wrong |
| 2 | Fault 2 is repaired on the order status page, not at "I've paid" | "I've paid" already says so after 23 to 29 ms. `LATER.md` line 19 copied the finding L5-1 N2, which is about "Check status" | None: a test now holds "I've paid" to 300 ms |
| 3 | The two columns start at 768 px, but not on a screen lower than 500 px | A phone on its side (844 x 390) keeps today's look | One CSS condition |
| 4 | The total and "Place order" stay in sight beside the form, on every screen with two columns, also at 1024 px and more | With two columns alone the button would be 900 px above the last field. The mockup says "nothing is sticky" because a bar on a phone covers inputs; this column covers nothing | Take out one CSS line (`.co-side`) |
| 5 | The choice "Back to your cart" is kept in `sessionStorage` (`tk_left_order_v2`: the order number only) | "For this visit" is a tab. Opening the order again takes it back | A new tab shows the order again |
| 6 | "This page did not load" comes at once when a file is lost, else after 15 s; a script that comes later still takes over | L5-1 measured 9.7 s on a weak line, so 10 s would frighten people whose page is about to work | A number in `NotLoaded.astro` |
| 7 | The key of a payment link leaves the address when the page gives up, and waits in the memory of the page (never in storage) until she leaves | R-24, and a late script can still open the order | None seen: tests for both |
| 8 | "Tap I've paid" became "Use I've paid", other places say "Press" | "Press" makes that line wrap at 360 px and pushes the pay button 44 px down | Words |
