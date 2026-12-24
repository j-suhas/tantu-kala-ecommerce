// The delivery and gift wrap amounts a page may name: those of the cart that `SITE.ordering` switches on.
import { settings } from '../../data/site-data';
import { SITE } from '../../config/site.mjs';
import type { DeliveryAmounts } from './policy';

export const AMOUNTS: DeliveryAmounts =
  SITE.ordering === 'old'
    ? { flat: SITE.shipping.flat, freeAbove: SITE.shipping.freeAbove }
    : { flat: settings.shipping.standard, freeAbove: settings.shipping.freeAbove, wrap: SITE.ordering === 'site' ? settings.giftWrap.fee : 0 };
