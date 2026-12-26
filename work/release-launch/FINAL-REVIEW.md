# Final review of the release (D-142)

Without Sourcery (its limit is used up). One Opus reviewer for each area, the lead decides: fix, later or reject. At most 2 rounds of repairs.

| Area | State |
| --- | --- |
| 1. The whole order script | reviewed 25 Dec: 0 High, 4 Medium, 4 Low |
| 2. Checkout, payment and status pages, `src/lib` | after L3-3 part B and L6-1 part B |
| 3 and 4. Request forms and photos; shop pages, content, search, build and checks | reviewed 25 Dec by reading: 0 High, 4 Medium, 3 Low |
| 5. CodeQL alerts | open |

| # | Level | Finding | Decision | Reason |
| --- | --- | --- | --- | --- |
| 1.1 | Medium | Erase leaves the choices of an own-price order in `OrderItems.name` | fix | The privacy page promises it |
| 1.2 | Medium | Script Properties are read while the script loads: a flood can also stop the owner's menu | fix | Small, and it keeps Mark paid alive. The allowance itself was not looked up |
| 1.3 | Medium | 30 false "I've paid" hide the real ones in the morning email | fix | One sort |
| 1.4 | Medium | A status set on a filtered list can bury a late payment claim | fix | One condition; whether Google sends hidden rows is a step for the test Sheet |
| 1.5 | Low | A flood in Log is never cleared, and slows Erase | fix | Same files |
| 1.6 | Low | The old order path could come back on the live copy | fix | A refusal in "Take orders" now; the path itself goes after L3-3 part B |
| 1.7 | Low | Nobody hears that the daily jobs are dead | fix | A silent fault is the worst kind here |
| 1.8 | Low | 300 orders in a day close the shop, and the morning email does not say so | fix | One word in a list |
| 3.1 | Medium | The build never writes the redirects file, and two checks read the settings instead of the built site: an old product link would give "page not found" | fixed (#118) | The list is empty today, but the guide promises it works |
| 3.2 | Medium | The list of published addresses does not grow, so a removed product is not noticed | fixed (#118) | Same promise in the guide |
| 3.3 | Medium | A discount under a wrong name (`discount`, `salePrice`) only warns, and the shop sells at full price | fixed (#118) | A slip must not change a price in silence |
| 3.4 | Medium | An empty or repeated `shortDescription` is called harmless and then blocks the change with a message for programmers | fixed (#118) | The shop team will meet it first |
| 3.5 | Low | With the emergency switch to WhatsApp, three texts still promise ordering on the site | done | contact page in L3-3 B, the unused "How ordering works" block removed; the short description in `site.mjs` stays, for an emergency only |
| 3.6 | Low | If Cloudflare analytics is switched on, the security header may block it | done | `task/SEC-REL-review`; owner looks at the first preview |
| 3.7 | Low | The status page could be opened together with the old checkout | fixed (#118) | One test |
