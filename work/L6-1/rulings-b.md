# Rulings: L6-1 part B, the page

The lead confirmed B1 to B5; B3 and B10 as repaired in fix round 1. **C** = please confirm.

| # | Ruling | Reason | Cost if wrong |
| --- | --- | --- | --- |
| B1 | "Asked again before each way to pay": an answer younger than a minute counts, so the first tap opens the app at once. With an older one the tap only asks; she taps once more after the answer | A phone may refuse to open an app when a slow answer lies between tap and link. The brief names a minute for a tab that comes back | One number (`FRESH`), or one condition in `check()` |
| B2 | While it is asked again, the way to pay keeps its place but is out of sight and cannot be pressed or scanned. A "yes" shows it again where it was, anything else removes it | A tap in the first 0.7 seconds after it does nothing. Changed in round 1: after the answer the page goes to the line about paying twice, so she can lose her place in the copy rows. Paying twice is worse | One CSS rule |
| B3 | After ten minutes on an open page the amount and the QR code go, with a button to ask again | On a computer the QR code can be scanned without any tap, so nothing would ever ask again. No questions by a timer: each one is a run and a Log row of the script | One number (`isOld`) |
| B4 | Leaving the page forgets reference and token. After Back or a reload: "Please open your payment link again". It does not ask again by itself | The next person on a shared phone sees nothing, and every browser does the same whether it keeps the page or not | She has to go back to WhatsApp once |
| B5 | `ALREADY_PAID` says "Please do not pay again. We have this order as paid, or we are checking the payment", not the "is already paid" of the mockup | The script gives the same answer for `Payment claimed`. The words are those of the contract | Text |
| B6 | The closed screen also speaks to someone who has paid | The review of part A: a closed order may be a paid one | Text |
| B7 | The reference stands on the screen and in the WhatsApp message only after the script knew the link. A link that is refused shows none | R-23: nothing about the order | Text |
| B8 | A fault that asking again cannot help, or a filled hidden field: WhatsApp only, no "Try again" | Contract, `retryable` | One condition |
| B9 | "Too many tries" comes only for a wrong token (LLD-06 section 2a), so it asks her to open the link again from the message | That is the likely repair | Text |
| B10 | Another amount than before on the same page is a new screen with a notice | It should never happen; if it does, she must see it | Six lines |
| B11 | Another link in the same tab starts the page again; "Skip to content" does not | Only what stands behind the "#" changes then, and the browser loads nothing | – |
| B12 | "Check order status" of the mockup is left out | The status page is not on this branch. See the handoff | One link |
| B13 | The payee sentence, its owner marker and the order of the pay part are those of the checkout | One place for the name (`payeeText`), one `UpiPay` | – |
| B14 | No ring around the heading or the notice when the page itself puts the focus there | They cannot be pressed; on load it looked like a frame around the title. Links and buttons keep theirs | One CSS rule |
| B15 | One automatic retry, as the brief says, needs `address.patch`: `src/lib/api.ts` has two now | `src/lib` is not mine to change | – |
| B16 C, replaced by B18 | Back from the UPI app within a minute she sees the line about paying twice too, without a new question | Most payments take less than a minute, and the page had said nothing then | Three lines |
| B17 | The line about paying twice takes the place of "Paid already?" once it shows | The same words twice, one above the other, are read by nobody | One condition |
| B18 | The line about paying twice shows whenever the page was out of sight while the way to pay stood there, whatever she tapped. Back from WhatsApp or the terms shows it too | The browser cannot say which app she was in. Once too often does no harm | One flag |
| B19 | The window getting the focus back, without having been out of sight, does nothing while the answer is under a minute old. After that the page asks again, and with the same amount the line shows | A computer whose code was scanned with a phone never hides the page. Once a minute at most, and it is news she needs | One condition |
| B20 | "Not valid" and "Too many tries" speak of a payment only if this page had shown an amount before | Only then could she have paid from here | One condition |
