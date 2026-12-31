/**
 * The season of the shop. Write one of raksha-bandhan, ganesh-chaturthi, navratri, diwali (the list
 * lives in taxonomy.mjs) and keep the quotes.
 *
 * Today this word decides one thing: which big picture stands at the top of the home page, and only
 * when that season has its own under SEASON_HOMES. The order of the pieces does not follow it yet.
 * Festival dates and banners are a separate thing: they are in campaigns.mjs.
 */
export const activeSeason = 'raksha-bandhan';

/**
 * The big picture at the top of the home page, for every season without one of its own.
 *   image       the wide picture, for tablets and computers
 *   phoneImage  a closer cut of it, for phones
 *   alt         one sentence that says what the picture shows, for people who cannot see it
 *
 * image and phoneImage are names of files in public/images/home/, without the width and the ending:
 * 'yarn-trio' stands for yarn-trio-480.webp, yarn-trio-480.jpg and so on. How to make those files is
 * in docs/v2/guides/ADD-CONTENT.md, "The big picture on the home page".
 *
 * A scene made with AI is for atmosphere only: never a finished piece, never a maker (D-143).
 */
export const HOME_SCENE = {
  image: 'yarn-trio',
  phoneImage: 'yarn-trio-phone',
  alt: 'Marigold, red and cream balls of thread with a crochet hook on linen, in soft window light',
};

/**
 * Your own choices for a season, one entry for each season you want to arrange yourself:
 *   scene     the big picture while that season is the active one, written like HOME_SCENE:
 *             { image: ..., phoneImage: ..., alt: ... }. Without it the page shows HOME_SCENE.
 *   featured  the slugs of the pieces to feature. The home page does not read this list yet: its
 *             four pieces are written in src/pages/index.astro.
 *
 * @type {Record<string, import('../lib/season').SeasonHome>}
 */
export const SEASON_HOMES = {
  'raksha-bandhan': {
    featured: ['pastel-rainbow-rakhi-set', 'ocean-waves-shankh-rakhi-blue', 'evil-eye-flower-rakhi-blue', 'butterfly-rakhi-sky-blue'],
  },
};
