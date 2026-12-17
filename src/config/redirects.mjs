// Permanent redirects (RT-1; LLD-01 section 6). The build turns this list into public/_redirects
// (`node scripts/gen-redirects.mjs`), and `scripts/check-url-registry.mjs` treats a `from` here as
// "still works" for the URL registry.
//
// Shape: { from: '/old-path/', to: '/new-path/', status: 301 }
//   - both paths start with "/" and end with "/" unless they are files
//   - status is always 301
//   - no duplicates, no rule to itself, no chains (a `to` must not also be a `from`)
// Rule: a renamed product goes to its new page; a discontinued or hidden product goes to its
// primary type page (for example /shop/rakhis/). Once a URL is published it never just disappears.
//
// Empty today: every URL the live shop published is still built.

/** @type {{ from: string, to: string, status: number }[]} */
export const redirects = [];

export default redirects;
