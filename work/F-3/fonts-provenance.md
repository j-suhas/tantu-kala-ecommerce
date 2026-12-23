# Font files: where they came from (18 Dec 2026)

Owner approval: D-105 ("yes, download the fonts, Karla is fine", 18 Dec). Downloaded by the lead, checked
for the `wOF2` header, and committed in `public/fonts/`. Nothing else was downloaded.

| File | Source | Bytes |
| --- | --- | --- |
| `fraunces-normal-latin.woff2` | `fonts.gstatic.com/s/fraunces/v40/` (the file the Google Fonts stylesheet lists for the latin range) | 67,380 |
| `fraunces-normal-latin-ext.woff2` | same folder, latin-ext range | 59,472 |
| `karla-normal-latin.woff2` | `fonts.gstatic.com/s/karla/v33/` | 32,116 |
| `karla-normal-latin-ext.woff2` | same folder, latin-ext range | 15,232 |
| `OFL-Fraunces.txt`, `OFL-Karla.txt` | `raw.githubusercontent.com/google/fonts/main/ofl/<family>/OFL.txt` | 4,391 and 4,384 |

Total font bytes: 174,200 (four files). Both families are under the SIL Open Font License 1.1, which allows
use, self-hosting and redistribution with the licence text kept next to the files.

What the files are: variable fonts. Fraunces covers weights 300 to 900 and optical size 9 to 144; Karla
covers weights 200 to 800. The `unicode-range` of each file is in the Google Fonts stylesheet (latin and
latin-ext); the builder copies those ranges into `@font-face`.

Not downloaded on purpose: italics (no design rule uses them yet), Devanagari (Karla has none; a Hindi
fallback is a later decision, see `docs/truth/DESIGN.md`).
