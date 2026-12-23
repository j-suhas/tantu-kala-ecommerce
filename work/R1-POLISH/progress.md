# R1-POLISH progress

- Step 2 (bfb6deb): chip Space key (FilterBar.tsx onKeyDown), toggle name (shop.css content with empty alt text), stray query sorts landing pages only. Remains: markup items. npm test 39 pass 0 fail 2 todo.
- Step 3 (2f33533): trailing slashes (header, footer, ShopList, ProductCard, product JSON-LD), About title, list name dash, Add pinned (ProductCard .body flex, .add margin-top auto). Remains: 768 edges. Build 40 pages.
- Step 3b (next commit): shipping-returns left-aligned like the other pages (768 edges). Not measured in a browser.
- Step 4: npm test 41/39 pass/0 fail/2 todo; test:uat same; build 40 pages; seo-lint 0 errors 1 warning; check:scope, deps, pii, urls, content OK; src/lib, src/data, apps-script diff empty.
- Left undone: eager images (already only first 2 cards eager; lazy below, no new files); hero photo repeat and home tile spacing (design choice); no e2e spec added for Space (not run in a browser here).
