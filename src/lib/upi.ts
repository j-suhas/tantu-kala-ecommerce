import { SITE } from '../config/site.mjs';

/**
 * Build a UPI intent URI. On mobile this opens the user's UPI app
 * (GPay/PhonePe/Paytm) with amount + note prefilled. On desktop it won't
 * open anything, so we render it as a QR the customer scans with their phone.
 */
export function upiLink(amount: number, ref: string): string {
  const params = new URLSearchParams({
    pa: SITE.upi.vpa,
    pn: SITE.upi.payeeName,
    am: amount.toFixed(2),
    cu: 'INR',
    tn: `Tantu Kala ${ref}`,
  });
  // A space as %20: some UPI apps show the "+" of a web form as it is. A real "+" is %2B by now.
  return `upi://pay?${params.toString().replace(/\+/g, '%20')}`;
}

/** Crude but reliable mobile check for choosing button vs QR. */
export function isMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}
