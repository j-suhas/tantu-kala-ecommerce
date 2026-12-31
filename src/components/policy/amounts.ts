// The delivery and gift wrap amounts a page may name: those of the cart. Without ordering on the site there is no gift wrap.
import { settings } from '../../data/site-data';
import { SITE } from '../../config/site.mjs';
import type { DeliveryAmounts } from './policy';

export const AMOUNTS: DeliveryAmounts = {
  flat: settings.shipping.standard,
  freeAbove: settings.shipping.freeAbove,
  wrap: SITE.ordering === 'site' ? settings.giftWrap.fee : 0,
};
