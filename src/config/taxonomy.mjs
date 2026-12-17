// The one place product Type and Occasion slugs live (LLD-01 section 4, CAT-1).
// Product tags are `type:<slug>` and `occasion:<slug>`. Once a slug is published it is frozen;
// renaming needs a redirect. `occasion:any` is a tag, not a page, so it is not listed here.
// The owner may change this set later; change it here and nowhere else.

/** a-z, 0-9, hyphens; at most 60 characters. */
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SLUG_MAX = 60;

// Labels other than Rakhis, Jewellery and Gifts & combos are placeholder wording: the owner must
// approve them before any page shows them. Slugs must not equal a reserved prefix
// (hi, mr, api, admin; LLD-01 section 3.4); tests/unit/content.test.ts checks this.
export const taxonomy = {
  types: [
    { slug: 'rakhis', label: 'Rakhis' },
    { slug: 'jewellery', label: 'Jewellery' },
    { slug: 'home-decor', label: 'Home decor' },
    { slug: 'car-decor', label: 'Car decor' },
    { slug: 'office-decor', label: 'Office decor' },
    { slug: 'gifts-combos', label: 'Gifts & combos' },
  ],
  occasions: [
    { slug: 'raksha-bandhan', label: 'Raksha Bandhan' },
    { slug: 'ganesh-chaturthi', label: 'Ganesh Chaturthi' },
    { slug: 'navratri', label: 'Navratri' },
    { slug: 'diwali', label: 'Diwali' },
  ],
};

export default taxonomy;
