# R1 test checklist for Suhas

Open this on your computer. Tick Pass or Fail for each line and write what you saw in Notes. You do not need to read any code.

## Start the site

1. Open a terminal in the project folder.
2. Run `npm run uat`. It starts the site and a local test sheet. Orders and owner emails stay on this computer.
3. Open the Site link it prints (usually http://localhost:4321).
4. To test on your phone, stop it with Ctrl+C, connect the phone to the same Wi-Fi, then run `npm run uat:phone`. Open the Site link it prints on the phone. If Windows asks about the firewall, allow Node.
5. Run `npm run uat:reset` any time to clear the local test sheet.
6. `npm run uat:sheet` sends orders to the test Google Sheet. R1 does not need it.

## Not in R1 on purpose

- No new checkout. The cart page is the old one with a new look; the totals must not change.
- No new policy pages and no collections pages. The Shipping & Returns page is the older one and was not restyled.
- The shop pages show Rakhi only.
- Four [OWNER] markers on home are still there. They are placeholders for facts only you can give.
- The delivery line "about 5 to 9 days across India" waits for you to confirm.
- Jewellery and decor tiles stay hidden until photos arrive.

## Checks (do them on the phone first)

| # | Page and steps | What to look for | Pass | Fail |
| --- | --- | --- | --- | --- |
| 1 | Home (`/`): scroll to the bottom | Page fits the screen width with no sideways scroll. Text is readable. Buttons are easy to tap. The four [OWNER] markers are visible. | [ ] | [ ] |
| 2 | Home: tap the shop link or button | You land on the shop. | [ ] | [ ] |
| 3 | Shop (`/shop/`): scroll the list | Only Rakhi products show. Each has a photo, a name and a price. | [ ] | [ ] |
| 4 | Shop: tap one product | Its product page opens. | [ ] | [ ] |
| 5 | Product page: look, then add to cart | Photo, name, price, "Made to order" and the Size, Delivery and Shipping lines show. The [OWNER] markers there are gaps only you can fill. The cart count at the top goes up by one. | [ ] | [ ] |
| 6 | Cart (`/cart/`) | Your item is listed. Change the quantity and remove an item. The total updates and is never negative. The same total shows above the Place order button, and nothing floats over the form. | [ ] | [ ] |
| 7 | Cart: fill the order form with test details only (name Test, phone 9000000001) and place the order | The total on screen is the amount you are asked to pay. It does not change after you place the order. | [ ] | [ ] |
| 8 | Local test sheet (the link in the terminal) | The order you placed is there with the same total. | [ ] | [ ] |
| 9 | About (`/about/`) | Page reads well and fits the screen. | [ ] | [ ] |
| 10 | Contact (`/contact/`) | Page opens and the contact options are easy to tap. "Start a custom order" opens WhatsApp with a first line written. | [ ] | [ ] |
| 11 | Shipping and returns (`/shipping-returns/`) | Page opens and fits the screen. It looks older than the rest, on purpose. | [ ] | [ ] |
| 12 | Type a wrong address, such as `/nothing-here/` | The page says "We can't find that page" and has a way back home. | [ ] | [ ] |
| 13 | Make the text bigger in your phone settings, then open home and cart | Nothing runs off the screen. | [ ] | [ ] |
| 14 | Every page: look at the words | Warm and quiet. No hype and no wording that sounds untrue. | [ ] | [ ] |

## Notes

Good to know: for about one second after you tap "I have paid", taps on the footer links (Contact and the rest) are ignored on purpose. Without that, a quick second tap opened a footer link and the payment claim was lost. This is not a bug.

Write anything odd here, with the page and what you did.

-
-
-

## Decision

- [ ] I approve R1. I will press Approve and Merge on the release PR.
- [ ] Not yet. The items I marked Fail above need fixing first.
