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

/**
 * Is this a device to hold, so that a UPI app may be on it? Then its button comes first, else the QR code (issue 127).
 * An iPad says "Macintosh" and a phone in desktop site mode says "Linux", so the name in the browser is not enough: touch
 * without a mouse counts too, and a "Macintosh" with a touch screen is always an iPad. A guess, so the page always shows both.
 */
export function isMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  const { userAgent, maxTouchPoints } = navigator;
  return (
    /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent) ||
    (/Macintosh/.test(userAgent) && maxTouchPoints > 1) ||
    (typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches)
  );
}
