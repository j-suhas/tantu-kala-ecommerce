# CONTENT-2: reword six product descriptions that use banned words (ticket #66)

The DZ-2c builder found six product descriptions in `src/data/products.json` that use words the voice rules ban ("exquisite", "vibrant", "curated", and similar). They are customer-facing copy and PG-1 requires the text to pass the brand review. Plan: tk-content drafts new descriptions from facts already in the file, tk-brand reviews, the owner approves before they replace the old text (no invented facts). The product list itself is not changed. Owner decision: none until drafts exist.

Rule for this task: write drafts to work/CONTENT-2/drafts.md only. Do NOT edit src/data/products.json: Suhas approves the final text first. No invented facts (materials, sizes, claims) beyond what the current description, tags and photo alt already say. Voice: docs/truth/VOICE.md and VOICE-never.txt. Effort: tk-content low, then tk-brand low review.
