# Final review of the release (D-142)

Without Sourcery (its limit is used up). One Opus reviewer for each area, the lead decides: fix, later or reject. At most 2 rounds of repairs.

| Area | State |
| --- | --- |
| 1. The whole order script | reviewed 25 Dec: 0 High, 4 Medium, 4 Low |
| 2. Checkout, payment and status pages, `src/lib` | reviewed 25 Dec with L3-3 part B (tk-security): 0 High; its points are in `work/L3-3/review.md` |
| 3 and 4. Request forms and photos; shop pages, content, search, build and checks | reviewed 25 Dec by reading: 0 High, 4 Medium, 3 Low |
| 5. CodeQL alerts | so far it has scanned only `main`, so it has not looked at this code. By GitHub's usual setting it scans a pull request into `main` (not checked, the lead may not read the setting): look at it there before the merge |
| 6. Release test, 26 Dec | 0 Blocker, 1 Major, 7 Minor, 4 Nit |

| # | Level | Finding | Decision | Reason |
| --- | --- | --- | --- | --- |
| 1.1 | Medium | Erase leaves the choices of an own-price order in `OrderItems.name` | fixed (#117) | The privacy page promises it |
| 1.2 | Medium | Script Properties are read while the script loads: a flood can also stop the owner's menu | fixed (#117) | Small, and it keeps Mark paid alive. The allowance itself was not looked up |
| 1.3 | Medium | 30 false "I've paid" hide the real ones in the morning email | fixed (#117) | One sort |
| 1.4 | Medium | A status set on a filtered list can bury a late payment claim | fixed (#117) | One condition; whether Google sends hidden rows is a step for the test Sheet |
| 1.5 | Low | A flood in Log is never cleared, and slows Erase | fixed (#117) | Same files |
| 1.6 | Low | The old order path could come back on the live copy | fixed (#117) | A refusal in "Take orders" now; the path itself goes after L3-3 part B |
| 1.7 | Low | Nobody hears that the daily jobs are dead | fixed (#117) | A silent fault is the worst kind here |
| 1.8 | Low | 300 orders in a day close the shop, and the morning email does not say so | fixed (#117) | One word in a list |
| 3.1 | Medium | The build never writes the redirects file, and two checks read the settings instead of the built site: an old product link would give "page not found" | fixed (#118) | The list is empty today, but the guide promises it works |
| 3.2 | Medium | The list of published addresses does not grow, so a removed product is not noticed | fixed (#118) | Same promise in the guide |
| 3.3 | Medium | A discount under a wrong name (`discount`, `salePrice`) only warns, and the shop sells at full price | fixed (#118) | A slip must not change a price in silence |
| 3.4 | Medium | An empty or repeated `shortDescription` is called harmless and then blocks the change with a message for programmers | fixed (#118) | The shop team will meet it first |
| 3.5 | Low | With the emergency switch to WhatsApp, three texts still promise ordering on the site | done | contact page in L3-3 B, the unused "How ordering works" block removed; the short description in `site.mjs` stays, for an emergency only |
| 3.6 | Low | If Cloudflare analytics is switched on, the security header may block it | done | `task/SEC-REL-review`; owner looks at the first preview |
| 3.7 | Low | The status page could be opened together with the old checkout | fixed (#118) | One test |
| 2 | Low | Page code: shape of the live addresses, old cart in a full storage, no word on a preview that it is a test shop, unused code | fixed (#120) | Cheap, and one of them could stop orders after a typing slip |
| 2.11 | Low | Four rules are written twice in the page code | later | Works; a clean-up after the launch |
| 6.1 | Major | A test run by hand did not say "Test shop", while the UPI ID is the real one | fixed (#124) | Suhas could have paid for a test |
| 6.2 | Minor | With an unpaid order on the phone, the way back to the cart stood under the whole pay screen | fixed (#124) | Moved to the top |
| 6.3 | Minor | The last check of a build missed some ways of writing a phone, email or UPI ID | fixed (#124) | The shop's own contacts never stop a build |
| 6.4 | Minor | Live build without `BUILD_TOKEN`: nobody looks whether the script address is the new one | fixed (#124) | A warning, not a stop: content must still go out |
| 6.5 | Minor | Many made-up orders at the old script can use up the emails of a day | checklist 22 | The old script keeps its emails, because a rollback needs them |
| 6.6 | Minor | The unpaid order comes back with each reload of the cart | later | The page is honest about it, and nothing typed is lost |
| 6.7 | Minor | A gift sender is not told whose phone number gets the updates | later | The owner's wording |
| 6.8 | Nit | Previews could stand in search results | fixed (#124) | One line in `robots.txt` |
