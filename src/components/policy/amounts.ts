// The delivery and gift wrap amounts a page may name: those of the cart that `SITE.ordering` switches on.
import { SETTINGS } from '../../config/settings.mjs';
import { SITE } from '../../config/site.mjs';
import type { DeliveryAmounts } from './policy';

export const AMOUNTS: DeliveryAmounts =
  SITE.ordering === 'old'
    ? { flat: SITE.shipping.flat, freeAbove: SITE.shipping.freeAbove }
    : { flat: SETTINGS.shipping.standard, freeAbove: SETTINGS.shipping.freeAbove, wrap: SITE.ordering === 'site' ? SETTINGS.giftWrap.fee : 0 };
