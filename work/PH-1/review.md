# Review: PH-1

Verdict: approve

Reviewer: tk-reviewer (18 Dec 2026), read-only. No Blocker, no Major.

## Spec fit

- No sparkle on the 16 cleaned photos: met (three before-and-after sheets and 8 whole photos looked at; nothing visible at normal size). Cannot tell for the two photos left alone (not zoomed).
- AI text and arrow gone: met (1:1 crops and the whole photo).
- Product untouched: met for the rakhis. Change outside the patches: mean 0.07 to 1.21 of 255, 99.9% within 8, largest 22.
- File names, pixel sizes, webp twins: met by construction (script reads the size from the source); could not diff against the old files.
- Test fails on a returning sparkle: met for the 16 cleaned photos, with the limits in finding 4.
- Page weight: JPG +7%, WebP -4%.

## Findings and the lead's answer

1. Minor: `verify.md` lacked an `npm run build` line. Fixed (line added, result: completed).
2. Minor: no five-tester pass. Ruling logged in `rulings.md`; the release pass covers it.
3. Minor: "never on the product" too strong; and the owner decision was not in the decisions log. Fixed: wording now says the rakhi itself was never touched and names the props that were rebuilt; D-103 added.
4. Minor: the test guards known positions only, and its "other photos" limit of 12 lets a faint sparkle through. Fixed by a comment saying it is a guard, not a detector; the limit stays 12 until the two suspect photos are checked by a person.
5. Nit: soft patch in crescent-evil-eye at 3 times zoom; specks near (1050, 770) on pastel-flower. Accepted, disclosed in `verify.md`.
6. Nit: `clean.mjs` run on cleaned files would clean twice. Fixed (comment on the sources).
7. Owner-risk note: the photos stay AI-edited (D-101) while `PRODUCT.md` line 40 says "no AI-generated ... product images". Kept as an open owner item (D-103 says so).

Checked: brief, plan, verify, `clean.mjs`, the test, the report JSON, all three sheets, 8 full photos, a search for paths outside the repo (none). Not checked: old-versus-new sizes (no old files in that checkout), the two suspect photos zoomed, the other 10 untouched photos, build and test runs (the lead ran them).
