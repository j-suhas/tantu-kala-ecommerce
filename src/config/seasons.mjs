/**
 * The season customers land on. To switch it, change activeSeason below and nothing else. Keep the quotes.
 *
 * Write one of: raksha-bandhan, ganesh-chaturthi, navratri, diwali (the list lives in
 * taxonomy.mjs). Pieces tagged for that occasion come first on the home page and in the shop, then
 * pieces for every occasion or without one, then the rest. Sold-out pieces stay last.
 *
 * Festival dates and banners are a separate thing: they are in campaigns.mjs.
 */
export const activeSeason = 'raksha-bandhan';

/**
 * Your own choices for the home page, one entry for each season you want to arrange yourself:
 *   hero      the slug of the product in the big photo at the top
 *   heroAlt   one sentence that says what that photo shows
 *   featured  the slugs of the products under it, in the order to show them
 *
 * A season without an entry picks by itself: the first four pieces of that occasion that can be
 * ordered and have a photo, then pieces for every occasion. Only if there are none of
 * those, pieces of other seasons.
 *
 * An entry is used exactly as you write it. When a piece in it sells out, it keeps its place, also as
 * the big photo, until you change the entry.
 *
 * @type {Record<string, import('../lib/season').SeasonHome>}
 */
export const SEASON_HOMES = {
  'raksha-bandhan': {
    hero: 'vitthal-rakhumai-rakhi-set',
    heroAlt: 'A pair of hand-crocheted rakhis: a yellow tilak rakhi and a maroon crescent rakhi from the Vitthal Rakhumai set',
    featured: ['pastel-rainbow-rakhi-set', 'ocean-waves-shankh-rakhi-blue', 'evil-eye-flower-rakhi-blue', 'butterfly-rakhi-sky-blue'],
  },
};
