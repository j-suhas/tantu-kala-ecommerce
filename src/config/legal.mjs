/**
 * Legal and policy facts that only the owner can give (PG-2, PG-4, IN-05, IN-17).
 * Fill in the text between the quotes. While a value is empty, the pages show a visible
 * "[OWNER: …]" note in its place. Never guess a value here.
 */
export const LEGAL = {
  // Seller details: shown on the contact page and on all three policy pages
  sellerName: '', // legal name of the seller
  sellerAddress: '', // contact address
  careEmail: '', // customer care email
  carePhone: '', // customer care phone
  grievanceContact: '', // who handles complaints, and how to reach them
  grievanceTimes: '', // time to acknowledge and to resolve a complaint

  // Policy facts
  deliveryTimes: '', // how soon you send and how long it takes, e.g. 'We usually send within … days.'
  updatedOn: '', // date of the last change you approved, e.g. '2026-12-26'
  notShippedTo: '', // places you do not ship to, e.g. 'We do not ship outside India yet.'
  cancelBeforeMaking: '', // whether an order can be cancelled before making starts, and how
  analytics: '', // whether visits are measured, and with what
  confirmPayee: false, // true once the payee name and UPI ID are confirmed: shows the "received by embox" line
};
