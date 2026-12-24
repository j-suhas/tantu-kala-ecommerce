/**
 * The owner's email for a new order (LLD-06 sections 3 and 7). It holds reference, pieces, amounts and
 * city, and no name, phone, address, pincode, note or gift message: those stay in the Sheet (D-66).
 */

/** The words for `check` in the Orders tab. */
var CHECK_WORDS_ = {
  phone: 'several orders came from this phone within one hour.',
  many: 'many orders came in within one hour.',
  'no-email': 'no email could be sent when this order came in.',
};

/**
 * Text from outside for an email: one line, at most `max` signs, and nothing an inbox turns into a link
 * (R-28). A phone, an email address or a reference typed in the wrong place stays in the Sheet.
 */
function mailText_(value, max) {
  const line = clean_(String(value === null || value === undefined ? '' : value), 'line').replace(/\s+/g, ' ');
  if (looksPersonal_(line)) return '(see the Sheet)';
  const signs = Array.from(line);
  return (signs.length > max ? signs.slice(0, max).join('') + '\u2026' : line)
    .replace(/:?\/\/+/g, ': /')
    .replace(/[.\u3002\uFF0E\uFF61](?=\p{L}{2})/gu, '[.]');
}

/** Subject and body for one order. `row` and `items` are what was written in Orders and OrderItems. */
function orderEmail_(row, items, link) {
  const money = function (amount) {
    return '\u20b9' + Number(amount);
  };
  const title = 'New order ' + row.ref;
  const lines = [title, '', 'Pieces'];
  items.forEach(function (item) {
    lines.push('- ' + Number(item.qty) + ' x ' + mailText_(item.name || item.slug, 100));
    const choices = mailText_(item.personalisation, 500);
    if (choices) lines.push('  ' + choices);
  });
  lines.push(
    '',
    'Price of the pieces: ' + money(row.itemsSubtotal),
    'Discount: ' + money(row.discount),
    'Delivery: ' + money(row.delivery),
    'Gift wrap: ' + money(row.wrapFee),
    'Total: ' + money(row.total),
    '',
    'City: ' + (mailText_(row.city, 60) || 'not given'),
  );
  if (row.giftMessage) lines.push('There is a gift message.');
  if (row.note) lines.push('There is a note.');
  const words = own_(CHECK_WORDS_, row.check || '');
  if (words) lines.push('Please check: ' + words);
  lines.push('', 'Name, phone and address are in the Sheet' + (link ? ':\n' + link : '.'), '');
  lines.push('The customer has not paid yet. Look for the payment in your UPI app before you start.');
  return { subject: title + ', ' + money(row.total), body: lines.join('\n') };
}
