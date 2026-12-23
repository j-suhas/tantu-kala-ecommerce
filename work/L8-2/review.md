# Review: L8-2

| Review | Result |
| --- | --- |
| Lead | The brief wrongly kept the delivery days of the old page; now a note until the shop gives them (D-114) |
| tk-brand | changes requested: damage and cancelling easier to find, clearer notes, "cart" instead of "bag". All in |
| tk-reviewer, ae7d8ec | changes requested: the page tests did not run in CI, wrong connections would go unseen, order emails not covered by the promise. All fixed; the emails go to ROB-1 |
| tk-reviewer, fix round 1 | approve |

Later: `mailto:` and `tel:` links for the care contacts; a print stylesheet; allow the care phone and email in `check:pii` when the shop fills them in; what happens to a lost parcel (nobody has decided).

## Sourcery on PR #94, 24 Dec: 10 comments

| Comment | Lead |
| --- | --- |
| Orders disappear during outages | Not this change. The old checkout does this; F-6, L3-2 and L3-3 replace it in this release |
| Deletion promise not built yet | Known, and a condition for the release: ROB-1 builds it, order emails included |
| "Delivery is free" against the decided charge | True today. L3-1 switches the charge on, and the sentence follows the setting |
| The cart shows delivery days, this page a note | Valid. L3-1 rebuilds the cart and shows no day count until the shop gives one |
| Analytics can go undisclosed | Fixed: a test fails when analytics is on and `legal.mjs` does not name it |
| The policy pages load the site script | Rejected. The privacy page says that the link that brought a visitor is kept in the tab |
| A date that does not exist | Fixed: stays as typed |
| Values of spaces only | Fixed: a test refuses them |
| "not received by embox" would pass | Rejected: the sentence is fixed text in the page |
| A lost old address could go unnoticed | Fixed: the 31 addresses have a fingerprint |

Verdict: approve
