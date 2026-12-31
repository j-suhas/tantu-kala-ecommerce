# Brief: QA-SCREENS, the whole shop, deeply, by fresh eyes (D-144, issue #130)

Suhas, 31 Dec: "make sure the agents now cover each and everything for the tests. The testing should be thoroughly and very deeply."
Opus 5.6. Three testers, each a part. Testers find and prove; they do not repair. Fresh worktree, own branch, local test shop only.

**Screens for all three:** phone 320x640, 360x800, 390x844 (WebKit), 412x915, sideways 844x390; foldable 673x841 and 280x653; tablet 820x1180 and 1180x820
(also as iPad WebKit); "desktop site" on a phone 980x1743; half window 683x768 and 960x1080; 1366x768 at zoom 100, 125, 150, 200%; 1920x1080; 2560x1440.
**Ways to use it:** touch only, mouse only, keyboard only, both; turning the device half way; Back and Forward at each step; two tabs; reload anywhere.
**Settings:** dark mode forced, reduced motion, forced colours, text 130 and 200%, JavaScript off, storage or cookies blocked, translated page (text 40% longer,
Devanagari), autofill, slow line, script lost, clock wrong.
**Browsers:** Chromium, WebKit, Firefox if it is installed; user agents of the in-app browsers of Instagram, WhatsApp and Facebook, and Samsung Internet.

| Part | What |
| --- | --- |
| A. Shop | home, shop, type and occasion pages, product pages (all 26), about, contact, policy pages, 404, menu, filters, images, links, search data, festival running and over, collections and seasons with fixtures, a shop with 1, 26 and 200 pieces |
| B. Buying | cart, checkout, offers, gift, pay screen, "I've paid", unpaid order the next day, payment link, order status; old carts and old addresses of the V1 shop |
| C. Owner and forms | custom and bulk forms with photos, sheet menu flows started by site orders, publish and price change between page and order, order email, New Year midnight |

**Levels:** Blocker (order, money or data wrong or lost), Major (a customer gets stuck or is misled), Minor (works, but badly), Nit. Looks only (alignment, empty space, no hover)
go to a separate list "for the drawings": they are known (#128).
**Each finding:** steps, seen, expected and by which rule, picture or measurement, how many screens it touches. No invented findings. Say what was not covered.
**Reports:** `work/QA-SCREENS/tests/<part>.md`; tests worth keeping into `e2e/` or `tests/`.
