# DEP-1 handoff: sharp kept, sitemap dropped

Branch `task/DEP-1-bumps`, not pushed, no PR.

## Result

- **`sharp` 0.33.5 to 0.35.6: kept** (exact version).
- **`@astrojs/sitemap` 3.2.1 to 3.7.8: dropped.** `npm run build` fails at `astro:build:done` with
  `Cannot read properties of undefined (reading 'reduce')` at `@astrojs/sitemap/dist/index.js:103`.
  Cause: 3.7.8 fills its route list in the `astro:routes:resolved` hook. No file in the installed
  astro 4.16.19 `dist/` mentions that hook, so the list stays undefined. The package's own
  devDependency is astro 7.5.1. The sharp-only build passed before and after this attempt.

## What sharp does and does not fix

`astro@4.16.19` declares the optional dependency `sharp ^0.33.3`, so it now keeps its own nested
0.33.5. `npm audit` therefore still lists `sharp` (now `node_modules/astro/node_modules/sharp`), and
the totals do not move. Our own imports (`scripts/optimize-images.mjs`,
`scripts/make-placeholders.mjs`, `tests/photo-marks.test.mjs`) resolve 0.35.6, which covers R-40's
"customer photos are processed only with a patched sharp". `src` has no `astro:assets` import, so by
my reading the build never calls the nested copy.

## New transitive packages (lockfile compared with HEAD)

- New names: `@img/colour@1.1.0`; and, all optional at sharp 0.35.6 / libvips 1.3.5:
  `@img/sharp-freebsd-wasm32`, `@img/sharp-libvips-linux-ppc64`, `@img/sharp-libvips-linux-riscv64`,
  `@img/sharp-linux-ppc64`, `@img/sharp-linux-riscv64`, `@img/sharp-webcontainers-wasm32`,
  `@img/sharp-win32-arm64`.
- 20 further "added" entries are astro's nested copy of the old tree (`sharp@0.33.5`, which has an
  install script, and its `@img/*` 0.33.5 / 1.0.x binaries).
- Moved: the other `@img/*` binaries to 0.35.6 / 1.3.5, `semver` 7.8.5 to 7.8.6 (sharp asks for
  `^7.8.6`), `tslib` 2.8.1 to 2.9.1, `@emnapi/runtime` 1.11.2 to 1.11.3.
- Removed: none. Other direct dependencies: unchanged.

## Checks (after, final tree)

| Check | Result |
| --- | --- |
| `npm ci` from the new lockfile | ok, `sharp` loads as 0.35.6 |
| `npm run build` | exit 0 |
| `dist/` before and after (`diff -rq`) | identical, no file differs |
| Sitemap addresses | same set, 39 |
| `npm test` | vitest 388/388 (24 files); node test 48 pass, 0 fail, 10 todo |
| `check:scope`, `check:deps` (also against `release/launch`), `check:pii` | OK |
| `check:urls`, `check:csp`, `check:content` | OK |
| `check:seo` | 0 errors, 1 warning (a 61-character product title) |
| `check:ui` | exit 0, score 5.9/10, 23 findings (not compared with a before run) |
| `e2e/core-order.spec.mjs`, `TK_UAT_SLOT=6` | 4/4 (android, android-small, iphone, desktop) |

## Image script: only partly checked

`scripts/optimize-images.mjs` itself was **not run**. Running it on a copy needs a stand-in
`src/data/products.json` in a sandbox, and the hook blocked creating it. Instead I repeated its sharp
calls on one image (read from the repo, written to scratch): sharp 0.35.6 / libvips 8.18.8, JPG
1024x1024, WebP 1024x1024, OG 1200x630, default card 1200x630, no EXIF in any output.

## Hook blocks (three, all from my own command wording)

1. `cp package-lock.json ...` (copy verb next to a protected name). Dropped; compared against `HEAD`.
2. `npm install 2>&1 | ...` was read as installing a package. I then ran the plan's plain
   `npm install` with no arguments.
3. A shell command creating a sandbox `products.json` under `work/DEP-1/tmp/`. Not retried by any
   other route; see the section above. Real content and `public/images/` are untouched.

## R-54: `npm audit --omit=dev` findings left (26, same before and after)

Reasons are my reading of the advisory titles and a grep of `src` and `astro.config.mjs`, not a proof
of exploitability.

| Packages | Why the static site is not affected | Fix |
| --- | --- | --- |
| `astro` (critical) | No adapter, middleware or server islands, so the server-side advisories have nothing to run on. No `define:vars`, `transition:`, `ViewTransitions`, dynamic slot names or `astro:assets` in `src`. Spread props go only into our own layout components. The dev-server file read applies to `npm run dev` on the owner's computer | astro 7 (major, owner) |
| `vite` (critical), `esbuild` | Dev server and build tool; nothing is served by them in production | astro 7 |
| `sharp` (high) | Nested under astro, not called (no `astro:assets`) | astro 7, or an override (later 1) |
| `zod`, `zod-to-ts`, `@astrojs/sitemap` | Runs at build on our own config | astro 7 / sitemap with astro 5+ |
| `@astrojs/preact`, `@preact/preset-vite`, `node-html-parser`, `css-select`, `css-what`, `domutils` | Build-time parsing of our own files | `@astrojs/preact` 6 (major) |
| `baseline-browser-mapping`, `browserslist`, `devalue`, `hast-util-from-html`, `hast-util-raw`, `http-cache-semantics`, `js-yaml`, `nanoid`, `parse5`, `postcss`, `postcss-selector-parser`, `semver`, `source-map-js` | Build-time, input is our own repo | non-breaking `npm audit fix` (later 2) |

## Later (not done)

1. `"overrides": { "sharp": "$sharp" }` would remove astro's 0.33.5 and clear the `sharp` finding.
   It goes outside astro's declared range and outside this brief; untested.
2. A non-breaking `npm audit fix` pass for the 13 packages in the last table row.
3. Sitemap stays at 3.2.1 until astro is upgraded, or someone finds the last 3.x release that works
   with astro 4 (not tried: only 3.7.8 was asked for).
4. R-54 says any finding not on a reviewed list should fail; no such automated comparison exists.

## Not checked

- The Linux build on Cloudflare or CI (only Windows here).
- The image script end to end, and `make-placeholders.mjs`.
- Browser specs other than core order.
- Brutal-test and review (the lead's gates).

## Lesson for the lead

- Concept: a version bump changes what *you* import, not what your dependencies import. A package
  with its own version range keeps the old copy, so a green bump can leave the audit line in place.
- What to check: `npm ls <package>` shows one version, and the audit `nodes` path, not only the total.
  For a plugin of a framework, check which framework version it is built against before approving.
- Mistakes made: I added a redirect to the plain `npm install` the plan asked for and tripped the
  hook; I bundled a lockfile copy and the sandbox setup into large commands, so each block stopped
  everything in them.

## `npm audit --omit=dev` before

```
# npm audit report

astro  <=7.4.4
Severity: critical
Astro's `X-Forwarded-Host` is reflected without validation - https://github.com/advisories/GHSA-5ff5-9fcw-vg88
Astro vulnerable to URL manipulation via headers, leading to middleware and CVE-2025-61925 bypass - https://github.com/advisories/GHSA-hr2q-hp5q-x767
Astro vulnerable to reflected XSS via the server islands feature - https://github.com/advisories/GHSA-wrwg-2hg8-v723
Astro Development Server has Arbitrary Local File Read - https://github.com/advisories/GHSA-x3h8-62x9-952g
Astro Cloudflare adapter has Stored Cross-site Scripting vulnerability in /_image endpoint - https://github.com/advisories/GHSA-fvmw-cj7j-j39q
Astro's middleware authentication checks based on url.pathname can be bypassed via url encoded values - https://github.com/advisories/GHSA-ggxq-hp9w-j794
Astro has an Authentication Bypass via Double URL Encoding, a bypass for CVE-2025-64765 - https://github.com/advisories/GHSA-whqg-ppgf-wp8c
Astro: Remote allowlist bypass via unanchored matchPathname wildcard - https://github.com/advisories/GHSA-g735-7g2w-hh3f
Astro: XSS in define:vars via incomplete </script> tag sanitization - https://github.com/advisories/GHSA-j687-52p2-xcff
Astro: Server island encrypted parameters vulnerable to cross-component replay - https://github.com/advisories/GHSA-xr5h-phrj-8vxv
Astro: XSS via Unescaped Attribute Names in Spread Props - https://github.com/advisories/GHSA-jrpj-wcv7-9fh9
Astro: XSS via unescaped spread attribute names in renderHTMLElement (incomplete fix for CVE-2026-54298) - https://github.com/advisories/GHSA-f48w-9m4c-m7f5
Astro: Cross-site scripting via unescaped transition:* directive values on hydrated islands - https://github.com/advisories/GHSA-7pw4-f3q4-r2p2
Astro: Reflected XSS via unescaped View Transition animation properties - https://github.com/advisories/GHSA-4g3v-8h47-v7g6
Astro: Host header SSRF in prerendered error page fetch - https://github.com/advisories/GHSA-2pvr-wf23-7pc7
Astro: Reflected XSS via unescaped slot name - https://github.com/advisories/GHSA-8hv8-536x-4wqp
Astro: Remote code execution through AVIF image optimization - https://github.com/advisories/GHSA-26w7-cxv4-gfx2
Astro: Authorization bypass from missing path-segment boundary check when stripping the configured base - https://github.com/advisories/GHSA-376h-93r7-7g6f
Astro: Reflected/Stored XSS via unescaped <script>/<style> tag content in JSX/MDX rendering - https://github.com/advisories/GHSA-98hj-9722-w3j8
Astro: XSS via attribute injection in dynamic tag names - https://github.com/advisories/GHSA-mh32-jxcr-mh9f
Depends on vulnerable versions of esbuild
Depends on vulnerable versions of sharp
Depends on vulnerable versions of vite
Depends on vulnerable versions of zod
Depends on vulnerable versions of zod-to-ts
fix available via `npm audit fix --force`
Will install astro@7.5.3, which is a breaking change
node_modules/astro

baseline-browser-mapping  >=2.0.0 <2.11.0
Severity: moderate
baseline-browser-mapping process termination on invalid input causes denial of service - https://github.com/advisories/GHSA-w5vr-8v7q-w6rv
fix available via `npm audit fix`
node_modules/baseline-browser-mapping

browserslist  <=4.28.6
Severity: high
Browserslist: Unbounded memory growth (no cache eviction) via distinct query results, leading to eventual OOM - https://github.com/advisories/GHSA-c83g-rgw3-j3cx
Browserslist: Uncaught crash / prototype write via untrusted browserslist-stats.json custom stats (normalizeStats) - https://github.com/advisories/GHSA-73wf-gq98-2v4g
fix available via `npm audit fix`
node_modules/browserslist

css-what  2.0.0 - 8.0.0
Severity: moderate
css-what accepts and re-emits raw CSS structural delimiters in selectors (scope-escape / CSS injection in consumers) - https://github.com/advisories/GHSA-4x64-245j-54h4
css-what: Deeply nested selectors overflow the parser call stack - https://github.com/advisories/GHSA-2xp8-p559-r942
css-what: Serializing deeply nested selector ASTs exhausts the call stack - https://github.com/advisories/GHSA-9j36-46c5-8qff
fix available via `npm audit fix --force`
Will install @astrojs/preact@6.1.7, which is a breaking change
node_modules/css-what
  css-select  <=6.0.0
  Depends on vulnerable versions of css-what
  Depends on vulnerable versions of domutils
  node_modules/css-select
    node-html-parser  3.0.0 - 9.0.19
    Depends on vulnerable versions of css-select
    node_modules/node-html-parser
      @preact/preset-vite  <=2.9.4
      Depends on vulnerable versions of node-html-parser
      Depends on vulnerable versions of vite
      node_modules/@preact/preset-vite
        @astrojs/preact  <=0.0.0-vitals-fix-20240503214211 || 3.5.1 - 4.0.3
        Depends on vulnerable versions of @preact/preset-vite
        Depends on vulnerable versions of vite
        node_modules/@astrojs/preact

devalue  <=5.9.2
Severity: high
Svelte devalue: DoS via malformed input - https://github.com/advisories/GHSA-9rgm-9g3h-6x36
devalue: `stringify`/`uneval` serialize shared memory - https://github.com/advisories/GHSA-j22f-vq7h-c4qm
devalue: Residual sparse-array CPU amplification in uneval - https://github.com/advisories/GHSA-hx4r-w6wj-j8fg
devalue: Repeated primitive strings cause quadratic expansion in uneval - https://github.com/advisories/GHSA-mcm9-63f2-9j32
devalue: Sparse arrays emitted by uneval cause eager allocation when evaluated - https://github.com/advisories/GHSA-wf3x-273g-mvxv
devalue: stringifyAsync can cause an unhandled rejection despite a caught returned promise - https://github.com/advisories/GHSA-x5rw-q4pp-hg5g
devalue: Malformed null-prototype object keys bypass __proto__ rejection via property-key coercion - https://github.com/advisories/GHSA-4q55-j62x-fr9h
devalue: Custom ArrayBuffer revivers can bypass typed-array allocation validation - https://github.com/advisories/GHSA-r9w8-h9r3-54w4
fix available via `npm audit fix`
node_modules/devalue

domutils  <=4.0.2
Severity: high
domutils: Many nodes from deeply nested or wide documents cause excessive CPU use in removeSubsets() - https://github.com/advisories/GHSA-42h4-gpjh-8xhf
domutils: Deeply nested documents make find() and findAll() take quadratic time - https://github.com/advisories/GHSA-qx47-vpjg-465w
domutils: Deeply nested documents overflow the call stack during text extraction - https://github.com/advisories/GHSA-f3vc-4w2g-4762
domutils: Deeply nested documents overflow the call stack in findOne(), existsOne() and getElementById() - https://github.com/advisories/GHSA-5pwf-qwq7-cwxj
domutils: Comparing the positions of deeply nested nodes takes quadratic time - https://github.com/advisories/GHSA-pvqx-4ghw-x6gp
domutils: Nested feed items multiply media objects in getFeed() - https://github.com/advisories/GHSA-67qx-9g9r-35qr
fix available via `npm audit fix --force`
Will install @astrojs/preact@6.1.7, which is a breaking change
node_modules/domutils

esbuild  <=0.24.2
Severity: moderate
esbuild enables any website to send any requests to the development server and read the response - https://github.com/advisories/GHSA-67mh-4wv8-2f99
fix available via `npm audit fix --force`
Will install astro@7.5.3, which is a breaking change
node_modules/esbuild
  vite  <=6.4.5
  Depends on vulnerable versions of esbuild
  node_modules/vite

http-cache-semantics  <4.3.0
Severity: high
http-cache-semantics: improperly matches Vary wildcard values - https://github.com/advisories/GHSA-f27v-pv5m-c5g6
fix available via `npm audit fix`
node_modules/http-cache-semantics

js-yaml  3.0.0 - 3.15.1 || 4.0.0 - 4.3.1
Severity: high
JS-YAML: Quadratic CPU consumption in !!omap resolution (3.x and 4.x) — CVE-2026-59870 fix not backported - https://github.com/advisories/GHSA-5p4m-2wfm-xmqj
JS-YAML: Quadratic CPU consumption in !!omap resolution (3.x and 4.x) — CVE-2026-59870 fix not backported - https://github.com/advisories/GHSA-5p4m-2wfm-xmqj
js-yaml: maxTotalMergeKeys does not limit CPU use for empty merge sources - https://github.com/advisories/GHSA-2883-xcg3-v3hh
js-yaml: maxTotalMergeKeys does not limit CPU use for empty merge sources - https://github.com/advisories/GHSA-2883-xcg3-v3hh
fix available via `npm audit fix`
node_modules/gray-matter/node_modules/js-yaml
node_modules/js-yaml
node_modules/load-yaml-file/node_modules/js-yaml

nanoid  <3.3.18
Severity: high
nanoid: custom generators can loop indefinitely when size is zero - https://github.com/advisories/GHSA-2v37-7h3g-55p8
fix available via `npm audit fix`
node_modules/nanoid

parse5  7.0.0 - 8.1.0
Severity: high
parse5: denial of service through incorrect low-surrogate pairing - https://github.com/advisories/GHSA-wp8c-jm64-5g84
fix available via `npm audit fix`
node_modules/parse5
  hast-util-from-html  <=2.0.3
  Depends on vulnerable versions of parse5
  node_modules/hast-util-from-html
  hast-util-raw  8.0.0 - 9.1.1
  Depends on vulnerable versions of parse5
  node_modules/hast-util-raw

postcss  <=8.5.22
Severity: moderate
PostCSS: incomplete fix of GHSA-6g55-p6wh-862q — attacker-controlled sourceMappingURL reads arbitrary .map files when `from` is unset - https://github.com/advisories/GHSA-fxqj-rqcc-2cmp
fix available via `npm audit fix`
node_modules/postcss

postcss-selector-parser  <=6.1.5
Severity: moderate
PostCSS: Quadratic complexity in flat selector parsing allows CPU exhaustion - https://github.com/advisories/GHSA-rj75-hqrm-r3gf
postcss-selector-parser: Quadratic complexity in selector parsing allows CPU exhaustion - https://github.com/advisories/GHSA-67xj-gfww-g738
fix available via `npm audit fix`
node_modules/postcss-selector-parser

semver  6.0.0 - 6.3.1 || 7.0.0 - 7.8.5
Severity: moderate
node-semver has Regular Expression Denial of Service (ReDoS) in range parsing - https://github.com/advisories/GHSA-rfgr-cjwv-66j6
node-semver has Regular Expression Denial of Service (ReDoS) in range parsing - https://github.com/advisories/GHSA-rfgr-cjwv-66j6
fix available via `npm audit fix`
node_modules/@babel/core/node_modules/semver
node_modules/@babel/helper-compilation-targets/node_modules/semver
node_modules/semver

sharp  <=0.35.5-rc.1
Severity: high
sharp inherited vulnerabilities in libvips: CVE-2026-33327, CVE-2026-33328, CVE-2026-35590, CVE-2026-35591 - https://github.com/advisories/GHSA-f88m-g3jw-g9cj
sharp: Vulnerabilities in libheif: GHSA-g89c-p67h-r497 and GHSA-2jg2-4ch7-h545 - https://github.com/advisories/GHSA-rgj7-g3m4-5g8c
sharp : Vulnerability in librsvg dependency CVE-2026-96889 - https://github.com/advisories/GHSA-wq5f-xc86-pv6w
fix available via `npm audit fix --force`
Will install sharp@0.35.6, which is a breaking change
node_modules/sharp

source-map-js  1.0.0 - 1.2.1
Severity: high
source-map-js allows event-loop denial of service through indexed source-map section offsets - https://github.com/advisories/GHSA-68fv-2mgg-jv7q
fix available via `npm audit fix`
node_modules/source-map-js


zod  <4.6.6
Severity: high
Zod can exhaust memory while validating oversized constrained collections - https://github.com/advisories/GHSA-mrhx-c7xc-m3w5
fix available via `npm audit fix --force`
Will install astro@7.5.3, which is a breaking change
node_modules/@astrojs/sitemap/node_modules/zod
node_modules/astro/node_modules/zod
node_modules/zod
  @astrojs/sitemap  <=0.0.0-vite-runtime-api-20240221174846 || 0.2.0 - 3.7.0
  Depends on vulnerable versions of zod
  node_modules/@astrojs/sitemap
  zod-to-ts  <=1.2.0
  Depends on vulnerable versions of zod
  node_modules/astro/node_modules/zod-to-ts

26 vulnerabilities (9 moderate, 15 high, 2 critical)

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force
```

## `npm audit --omit=dev` after

```
# npm audit report

astro  <=7.4.4
Severity: critical
Astro's `X-Forwarded-Host` is reflected without validation - https://github.com/advisories/GHSA-5ff5-9fcw-vg88
Astro vulnerable to URL manipulation via headers, leading to middleware and CVE-2025-61925 bypass - https://github.com/advisories/GHSA-hr2q-hp5q-x767
Astro vulnerable to reflected XSS via the server islands feature - https://github.com/advisories/GHSA-wrwg-2hg8-v723
Astro Development Server has Arbitrary Local File Read - https://github.com/advisories/GHSA-x3h8-62x9-952g
Astro Cloudflare adapter has Stored Cross-site Scripting vulnerability in /_image endpoint - https://github.com/advisories/GHSA-fvmw-cj7j-j39q
Astro's middleware authentication checks based on url.pathname can be bypassed via url encoded values - https://github.com/advisories/GHSA-ggxq-hp9w-j794
Astro has an Authentication Bypass via Double URL Encoding, a bypass for CVE-2025-64765 - https://github.com/advisories/GHSA-whqg-ppgf-wp8c
Astro: Remote allowlist bypass via unanchored matchPathname wildcard - https://github.com/advisories/GHSA-g735-7g2w-hh3f
Astro: XSS in define:vars via incomplete </script> tag sanitization - https://github.com/advisories/GHSA-j687-52p2-xcff
Astro: Server island encrypted parameters vulnerable to cross-component replay - https://github.com/advisories/GHSA-xr5h-phrj-8vxv
Astro: XSS via Unescaped Attribute Names in Spread Props - https://github.com/advisories/GHSA-jrpj-wcv7-9fh9
Astro: XSS via unescaped spread attribute names in renderHTMLElement (incomplete fix for CVE-2026-54298) - https://github.com/advisories/GHSA-f48w-9m4c-m7f5
Astro: Cross-site scripting via unescaped transition:* directive values on hydrated islands - https://github.com/advisories/GHSA-7pw4-f3q4-r2p2
Astro: Reflected XSS via unescaped View Transition animation properties - https://github.com/advisories/GHSA-4g3v-8h47-v7g6
Astro: Host header SSRF in prerendered error page fetch - https://github.com/advisories/GHSA-2pvr-wf23-7pc7
Astro: Reflected XSS via unescaped slot name - https://github.com/advisories/GHSA-8hv8-536x-4wqp
Astro: Remote code execution through AVIF image optimization - https://github.com/advisories/GHSA-26w7-cxv4-gfx2
Astro: Authorization bypass from missing path-segment boundary check when stripping the configured base - https://github.com/advisories/GHSA-376h-93r7-7g6f
Astro: Reflected/Stored XSS via unescaped <script>/<style> tag content in JSX/MDX rendering - https://github.com/advisories/GHSA-98hj-9722-w3j8
Astro: XSS via attribute injection in dynamic tag names - https://github.com/advisories/GHSA-mh32-jxcr-mh9f
Depends on vulnerable versions of esbuild
Depends on vulnerable versions of sharp
Depends on vulnerable versions of vite
Depends on vulnerable versions of zod
Depends on vulnerable versions of zod-to-ts
fix available via `npm audit fix --force`
Will install astro@7.5.3, which is a breaking change
node_modules/astro

baseline-browser-mapping  >=2.0.0 <2.11.0
Severity: moderate
baseline-browser-mapping process termination on invalid input causes denial of service - https://github.com/advisories/GHSA-w5vr-8v7q-w6rv
fix available via `npm audit fix`
node_modules/baseline-browser-mapping

browserslist  <=4.28.6
Severity: high
Browserslist: Unbounded memory growth (no cache eviction) via distinct query results, leading to eventual OOM - https://github.com/advisories/GHSA-c83g-rgw3-j3cx
Browserslist: Uncaught crash / prototype write via untrusted browserslist-stats.json custom stats (normalizeStats) - https://github.com/advisories/GHSA-73wf-gq98-2v4g
fix available via `npm audit fix`
node_modules/browserslist

css-what  2.0.0 - 8.0.0
Severity: moderate
css-what accepts and re-emits raw CSS structural delimiters in selectors (scope-escape / CSS injection in consumers) - https://github.com/advisories/GHSA-4x64-245j-54h4
css-what: Deeply nested selectors overflow the parser call stack - https://github.com/advisories/GHSA-2xp8-p559-r942
css-what: Serializing deeply nested selector ASTs exhausts the call stack - https://github.com/advisories/GHSA-9j36-46c5-8qff
fix available via `npm audit fix --force`
Will install @astrojs/preact@6.1.7, which is a breaking change
node_modules/css-what
  css-select  <=6.0.0
  Depends on vulnerable versions of css-what
  Depends on vulnerable versions of domutils
  node_modules/css-select
    node-html-parser  3.0.0 - 9.0.19
    Depends on vulnerable versions of css-select
    node_modules/node-html-parser
      @preact/preset-vite  <=2.9.4
      Depends on vulnerable versions of node-html-parser
      Depends on vulnerable versions of vite
      node_modules/@preact/preset-vite
        @astrojs/preact  <=0.0.0-vitals-fix-20240503214211 || 3.5.1 - 4.0.3
        Depends on vulnerable versions of @preact/preset-vite
        Depends on vulnerable versions of vite
        node_modules/@astrojs/preact

devalue  <=5.9.2
Severity: high
Svelte devalue: DoS via malformed input - https://github.com/advisories/GHSA-9rgm-9g3h-6x36
devalue: `stringify`/`uneval` serialize shared memory - https://github.com/advisories/GHSA-j22f-vq7h-c4qm
devalue: Residual sparse-array CPU amplification in uneval - https://github.com/advisories/GHSA-hx4r-w6wj-j8fg
devalue: Repeated primitive strings cause quadratic expansion in uneval - https://github.com/advisories/GHSA-mcm9-63f2-9j32
devalue: Sparse arrays emitted by uneval cause eager allocation when evaluated - https://github.com/advisories/GHSA-wf3x-273g-mvxv
devalue: stringifyAsync can cause an unhandled rejection despite a caught returned promise - https://github.com/advisories/GHSA-x5rw-q4pp-hg5g
devalue: Malformed null-prototype object keys bypass __proto__ rejection via property-key coercion - https://github.com/advisories/GHSA-4q55-j62x-fr9h
devalue: Custom ArrayBuffer revivers can bypass typed-array allocation validation - https://github.com/advisories/GHSA-r9w8-h9r3-54w4
fix available via `npm audit fix`
node_modules/devalue

domutils  <=4.0.2
Severity: high
domutils: Many nodes from deeply nested or wide documents cause excessive CPU use in removeSubsets() - https://github.com/advisories/GHSA-42h4-gpjh-8xhf
domutils: Deeply nested documents make find() and findAll() take quadratic time - https://github.com/advisories/GHSA-qx47-vpjg-465w
domutils: Deeply nested documents overflow the call stack during text extraction - https://github.com/advisories/GHSA-f3vc-4w2g-4762
domutils: Deeply nested documents overflow the call stack in findOne(), existsOne() and getElementById() - https://github.com/advisories/GHSA-5pwf-qwq7-cwxj
domutils: Comparing the positions of deeply nested nodes takes quadratic time - https://github.com/advisories/GHSA-pvqx-4ghw-x6gp
domutils: Nested feed items multiply media objects in getFeed() - https://github.com/advisories/GHSA-67qx-9g9r-35qr
fix available via `npm audit fix --force`
Will install @astrojs/preact@6.1.7, which is a breaking change
node_modules/domutils

esbuild  <=0.24.2
Severity: moderate
esbuild enables any website to send any requests to the development server and read the response - https://github.com/advisories/GHSA-67mh-4wv8-2f99
fix available via `npm audit fix --force`
Will install astro@7.5.3, which is a breaking change
node_modules/esbuild
  vite  <=6.4.5
  Depends on vulnerable versions of esbuild
  node_modules/vite

http-cache-semantics  <4.3.0
Severity: high
http-cache-semantics: improperly matches Vary wildcard values - https://github.com/advisories/GHSA-f27v-pv5m-c5g6
fix available via `npm audit fix`
node_modules/http-cache-semantics

js-yaml  3.0.0 - 3.15.1 || 4.0.0 - 4.3.1
Severity: high
JS-YAML: Quadratic CPU consumption in !!omap resolution (3.x and 4.x) — CVE-2026-59870 fix not backported - https://github.com/advisories/GHSA-5p4m-2wfm-xmqj
JS-YAML: Quadratic CPU consumption in !!omap resolution (3.x and 4.x) — CVE-2026-59870 fix not backported - https://github.com/advisories/GHSA-5p4m-2wfm-xmqj
js-yaml: maxTotalMergeKeys does not limit CPU use for empty merge sources - https://github.com/advisories/GHSA-2883-xcg3-v3hh
js-yaml: maxTotalMergeKeys does not limit CPU use for empty merge sources - https://github.com/advisories/GHSA-2883-xcg3-v3hh
fix available via `npm audit fix`
node_modules/gray-matter/node_modules/js-yaml
node_modules/js-yaml
node_modules/load-yaml-file/node_modules/js-yaml

nanoid  <3.3.18
Severity: high
nanoid: custom generators can loop indefinitely when size is zero - https://github.com/advisories/GHSA-2v37-7h3g-55p8
fix available via `npm audit fix`
node_modules/nanoid

parse5  7.0.0 - 8.1.0
Severity: high
parse5: denial of service through incorrect low-surrogate pairing - https://github.com/advisories/GHSA-wp8c-jm64-5g84
fix available via `npm audit fix`
node_modules/parse5
  hast-util-from-html  <=2.0.3
  Depends on vulnerable versions of parse5
  node_modules/hast-util-from-html
  hast-util-raw  8.0.0 - 9.1.1
  Depends on vulnerable versions of parse5
  node_modules/hast-util-raw

postcss  <=8.5.22
Severity: moderate
PostCSS: incomplete fix of GHSA-6g55-p6wh-862q — attacker-controlled sourceMappingURL reads arbitrary .map files when `from` is unset - https://github.com/advisories/GHSA-fxqj-rqcc-2cmp
fix available via `npm audit fix`
node_modules/postcss

postcss-selector-parser  <=6.1.5
Severity: moderate
PostCSS: Quadratic complexity in flat selector parsing allows CPU exhaustion - https://github.com/advisories/GHSA-rj75-hqrm-r3gf
postcss-selector-parser: Quadratic complexity in selector parsing allows CPU exhaustion - https://github.com/advisories/GHSA-67xj-gfww-g738
fix available via `npm audit fix`
node_modules/postcss-selector-parser

semver  6.0.0 - 6.3.1
Severity: moderate
node-semver has Regular Expression Denial of Service (ReDoS) in range parsing - https://github.com/advisories/GHSA-rfgr-cjwv-66j6
fix available via `npm audit fix`
node_modules/@babel/core/node_modules/semver
node_modules/@babel/helper-compilation-targets/node_modules/semver

sharp  <=0.35.5-rc.1
Severity: high
sharp inherited vulnerabilities in libvips: CVE-2026-33327, CVE-2026-33328, CVE-2026-35590, CVE-2026-35591 - https://github.com/advisories/GHSA-f88m-g3jw-g9cj
sharp: Vulnerabilities in libheif: GHSA-g89c-p67h-r497 and GHSA-2jg2-4ch7-h545 - https://github.com/advisories/GHSA-rgj7-g3m4-5g8c
sharp : Vulnerability in librsvg dependency CVE-2026-96889 - https://github.com/advisories/GHSA-wq5f-xc86-pv6w
fix available via `npm audit fix --force`
Will install astro@7.5.3, which is a breaking change
node_modules/astro/node_modules/sharp

source-map-js  1.0.0 - 1.2.1
Severity: high
source-map-js allows event-loop denial of service through indexed source-map section offsets - https://github.com/advisories/GHSA-68fv-2mgg-jv7q
fix available via `npm audit fix`
node_modules/source-map-js


zod  <4.6.6
Severity: high
Zod can exhaust memory while validating oversized constrained collections - https://github.com/advisories/GHSA-mrhx-c7xc-m3w5
fix available via `npm audit fix --force`
Will install astro@7.5.3, which is a breaking change
node_modules/@astrojs/sitemap/node_modules/zod
node_modules/astro/node_modules/zod
node_modules/zod
  @astrojs/sitemap  <=0.0.0-vite-runtime-api-20240221174846 || 0.2.0 - 3.7.0
  Depends on vulnerable versions of zod
  node_modules/@astrojs/sitemap
  zod-to-ts  <=1.2.0
  Depends on vulnerable versions of zod
  node_modules/astro/node_modules/zod-to-ts

26 vulnerabilities (9 moderate, 15 high, 2 critical)

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force
```
