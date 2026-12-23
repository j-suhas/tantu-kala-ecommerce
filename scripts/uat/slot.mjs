// Slot n: site port 4321+10n, fake port 8787+10n, data in uat/local-N/. A number out of range is an
// error: cutting it down would silently share another run's ports and test sheet.
export const MAX_SLOT = 49;

export function slotFrom(value, extra = 0) {
  const n = Number(value ?? 0); // unset or empty: slot 0
  if (!Number.isInteger(n) || n < 0 || n + extra > MAX_SLOT) {
    const more = extra ? ` (this run also uses the next ${extra})` : '';
    throw new Error(`TK_UAT_SLOT must be a whole number from 0 to ${MAX_SLOT}${more}; got "${value}".`);
  }
  return n;
}
