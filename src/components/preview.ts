/**
 * R-43: a preview looks like the shop but is not it, so it says so. scripts/build-site.mjs sets the variable: '1' on a
 * preview, nothing on the live site and on a computer. Ask for it by its full name where it is used, and not through a
 * constant here: only then does the build leave the whole line out of the live site.
 */
export const TEST_SHOP = 'Test shop';
export const NOT_REAL = "Orders here are not real, so please don't pay.";
