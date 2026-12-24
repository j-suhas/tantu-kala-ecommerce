/**
 * Collections: pages that gather pieces by their tags, at /collections/<slug>/. The list is empty
 * until there is a real one to show. A new product with the right tags joins by itself.
 *
 * To add one, write it between [ and ] below, without the // at the start of the lines:
 *
 *   {
 *     slug: 'example-picks',            // web name of the page: small letters, numbers, hyphens
 *     title: 'Example picks',           // heading customers read
 *     blurb: 'One or two sentences.',   // under the heading
 *     query: { tags: ['example-tag'] }, // which pieces: types, occasions, tags
 *   },
 *
 * A piece must match every part of the query you fill in; inside one list, any match counts.
 * occasions takes only pieces tagged with that occasion, not the ones tagged occasion:any.
 * One type, one occasion, or one of each without a tag is refused: the shop already has those pages.
 * A collection with no piece to show has no page.
 *
 * @type {import('../lib/types').Collection[]}
 */
export const COLLECTIONS = [];
