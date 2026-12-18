# Review: F-4 shared header, menu and footer

Reviewer: the lead, using both tester reports. A display-only task: no money, no data, no script change, so the lighter tier of D-112 applies.

Spec fit: one header and one footer on all 32 pages through the old wrappers; native details menu works without JavaScript; footer says "Handmade in Delhi & Pune" and only values from `site.mjs`; the dropped lines (tagline, "Secure UPI payment") are not required by `PRODUCT.md`, `VOICE.md` or the decisions log (look tester grepped, tagline superseded by D-77). No new dependency, no new JavaScript beyond the existing cart badge script.

Quality: the one fault found twice was a colour rule keyed to the old footer background; the rule is now keyed to the surface classes that are dark. Remaining items are Minor and listed in `verify.md`.

Verdict: approve
