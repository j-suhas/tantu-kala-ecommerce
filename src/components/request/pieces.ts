/** Runs at build time: the pieces of the shop as the bulk form needs them. No price is in the page (CHK-10). */
import { checkoutProducts } from '../checkout/shop-data';
import type { Pieces } from './bulk';

export const bulkPieces = (list = checkoutProducts()): Pieces =>
  Object.fromEntries(
    list.map(({ slug, name, image, status, personalisation = [] }) => [
      slug,
      {
        name,
        image,
        ...(status === 'sold_out' && { out: true }),
        ...(personalisation.length && { asks: Object.fromEntries(personalisation.map(({ id, label }) => [id, label])) }),
      },
    ]),
  );
