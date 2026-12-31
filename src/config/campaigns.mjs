/**
 * Festivals. The list is empty, so the site shows no festival banner, countdown or colours.
 *
 * To run a festival, copy the lines of the example below, from { to }, into the square brackets at
 * the bottom of this file, without the * at the start of each line. Then change every value.
 * Separate two festivals with one comma.
 *
 *   id          your own name for this one run: small letters, numbers and hyphens. Never reuse it.
 *   name        what you call it.
 *   occasionTag occasion:raksha-bandhan, occasion:ganesh-chaturthi, occasion:navratri or
 *               occasion:diwali (the list lives in taxonomy.mjs).
 *   startISO    when the festival starts showing on the site.
 *   cutoffISO   the last moment to order so that the parcel arrives in time. Ordering stays open
 *               after it; the site only stops promising.
 *   endISO      when the festival stops showing.
 *   bannerText  the one line at the top of every page, at most 80 characters.
 *
 * Dates and times are India time, written YEAR-MONTH-DAY, then T, then the time on a 24-hour clock,
 * then +05:30. So 8 in the evening on 20 October 2027 is 2027-10-20T20:00+05:30. The +05:30 is
 * required: without it, a visitor abroad would see a different moment. For "until the end of
 * 20 October" write 2027-10-20T23:59+05:30.
 *
 * The order must be start, then cutoff, then end. Two entries for the same occasion must not overlap.
 * A mistake stops the publish with a message that says what to change.
 *
 * Everything in this file is public. Never put sales goals, stock limits or other business figures
 * here; those belong in the Sheet.
 *
 * Example:
 *   {
 *     id: 'diwali-2027',
 *     name: 'Diwali 2027',
 *     occasionTag: 'occasion:diwali',
 *     startISO: '2027-10-01T00:00+05:30',
 *     cutoffISO: '2027-10-20T23:59+05:30',
 *     endISO: '2027-10-29T23:59+05:30',
 *     bannerText: 'Order by 20 October for delivery before Diwali',
 *   }
 *
 * @type {import('../lib/types').Campaign[]}
 */
export const CAMPAIGNS = [];
