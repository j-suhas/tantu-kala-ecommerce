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
  // Wider than looksPersonal_, which other fields use too: any three signs between the digits of a phone,
  // and the wide forms of @.
  const isPhone = /(?:\p{Nd}[^\p{L}\p{Nd}]{0,3}){10}/u.test(line);
  if (isPhone || /[\uFF20\uFE6B]/.test(line) || looksPersonal_(line)) return '(see the Sheet)';
  const signs = Array.from(line);
  return (signs.length > max ? signs.slice(0, max).join('') + '\u2026' : line)
    .replace(/:?\/\/+/g, ': /')
    .replace(/[.\u3002\uFF0E\uFF61](?=\p{L}[\p{L}\p{M}])/gu, '[.]');
}

/** Some people type the pincode behind the city; it stays in the Sheet like the rest of the address. */
function mailCity_(city) {
  return mailText_(city, 60).replace(/(?<!\p{Nd})\p{Nd}{3}[\s-]?\p{Nd}{3}(?!\p{Nd})/gu, '(pincode)') || 'not given';
}

/** Subject, text and HTML for one order. `row` and `items` are what was written in Orders and OrderItems. */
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
    'City: ' + mailCity_(row.city),
  );
  if (row.giftMessage) lines.push('There is a gift message.');
  if (row.note) lines.push('There is a note.');
  const words = own_(CHECK_WORDS_, row.check || '');
  if (words) lines.push('Please check: ' + words);
  lines.push('', 'Name, phone and address are in the Sheet' + (link ? ':\n' + link : '.'), '');
  lines.push('Look for the payment in your UPI app before you start.');
  return { subject: title + ', ' + money(row.total), body: lines.join('\n'), html: soft_(function () {
    return orderHtml_(row, items, link, words); // a fault here costs the look, never the email
  }, '') };
}

/* ------------------------------ The look of it ------------------------------ */

/** Any text for HTML. Text from outside goes through mailText_ first. */
function html_(value) {
  return String(value).replace(/[&<>"']/g, function (sign) {
    return '&#' + sign.charCodeAt(0) + ';';
  });
}

/**
 * The same email to look at: the same data as the text above and nothing more (D-66). Tables and styles in the tags,
 * because mail apps know little else; no picture, and nothing is loaded from anywhere. Who sees no HTML gets the text.
 */
function orderHtml_(row, items, link, words) {
  const money = function (amount) {
    return '&#8377;' + Number(amount).toLocaleString('en-IN');
  };
  const small = 'font-size:13px;line-height:18px;color:#6f6053;';
  const line = 'border-top:1px solid #ede1cc;';
  const heading = function (text) {
    return '<tr><td colspan="2" style="padding:20px 20px 6px;font-size:13px;line-height:18px;font-weight:bold;color:#9a4d2c;">' + text + '</td></tr>';
  };
  const pair = function (name, value, style) {
    return '<tr><td style="padding:6px 8px 6px 20px;' + style + '">' + name + '</td><td align="right" style="padding:6px 20px 6px 8px;white-space:nowrap;' + style + '">' + value + '</td></tr>';
  };
  const box = function (text, back, edge) {
    return '<tr><td colspan="2" style="padding:12px 20px 0;"><div style="padding:10px 12px;background:' + back + ';border-left:4px solid ' + edge + ';font-size:15px;line-height:21px;">' + text + '</div></td></tr>';
  };
  const count = items.reduce(function (sum, item) {
    return sum + Number(item.qty);
  }, 0);
  const pieces = count + (count === 1 ? ' piece' : ' pieces');

  // What a customer typed is never bold or large: it must not look like a word of ours, such as "PAID" (R-28).
  const rows = [
    '<tr><td colspan="2" style="padding:18px 20px;background:#4d3126;color:#faf3e7;">' +
      '<div style="font-size:14px;line-height:20px;">New order</div>' +
      '<div style="font-size:22px;line-height:30px;font-weight:bold;">' + html_(row.ref) + '</div></td></tr>',
    '<tr><td style="padding:16px 8px 16px 20px;background:#ede1cc;"><div style="font-size:30px;line-height:36px;font-weight:bold;">' + money(row.total) + '</div>' +
      '<div style="' + small + '">' + pieces + '</div></td>' +
      '<td align="right" style="padding:16px 20px 16px 8px;background:#ede1cc;"><div style="font-size:15px;line-height:21px;word-break:break-word;">City: ' + html_(mailCity_(row.city)) + '</div></td></tr>',
  ];
  if (words) rows.push(box('<b>Please check:</b> ' + html_(words), '#fbe9dc', '#b5603a'));
  if (row.giftMessage) rows.push(box('There is a <b>gift message</b>. It is in the Sheet.', '#faf3e7', '#c99a44'));
  if (row.note) rows.push(box('There is a <b>note</b>. It is in the Sheet.', '#faf3e7', '#c99a44'));

  rows.push(heading('Pieces'));
  items.forEach(function (item, i) {
    const choices = mailText_(item.personalisation, 500);
    const edge = i > 0 ? line : '';
    rows.push(
      '<tr><td valign="top" style="padding:10px 8px 10px 20px;' + edge + 'font-size:16px;line-height:22px;word-break:break-word;">' + html_(mailText_(item.name || item.slug, 100)) +
        (choices ? '<div style="' + small + '">' + html_(choices) + '</div>' : '') +
        '</td><td valign="top" align="right" style="padding:10px 20px 10px 8px;' + edge + 'font-size:16px;line-height:22px;font-weight:bold;white-space:nowrap;">&times; ' + Number(item.qty) + '</td></tr>',
    );
  });

  rows.push(
    heading('Amounts'),
    pair('Price of the pieces', money(row.itemsSubtotal), ''),
    pair('Discount', (Number(row.discount) > 0 ? '&minus; ' : '') + money(row.discount), ''),
    pair('Delivery', money(row.delivery), ''),
    pair('Gift wrap', money(row.wrapFee), ''),
    pair('Total', money(row.total), line + 'font-size:18px;line-height:26px;font-weight:bold;'),
    box('Look for the payment in your UPI app before you start.', '#eef0e8', '#6b7a5e'),
    '<tr><td colspan="2" style="padding:16px 20px 22px;">' +
      // Only an address of Google can be behind the button.
      (/^https:\/\/docs\.google\.com\//.test(link || '')
        ? '<a href="' + html_(link) + '" style="display:block;padding:13px 16px;background:#4d3126;color:#faf3e7;text-align:center;text-decoration:none;font-size:16px;line-height:22px;font-weight:bold;border-radius:6px;">Open the Sheet</a>'
        : '') +
      '<div style="padding-top:10px;' + small + '">Name, phone and address are in the Sheet.</div></td></tr>',
  );
  return (
    '<div style="margin:0;padding:16px 8px;background:#faf3e7;">' +
    '<table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #ede1cc;border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:21px;color:#33241e;">' +
    rows.join('') +
    '</table></div>'
  );
}

/* ------------------------------ Sending ------------------------------ */

/**
 * Sends the email for an order or a request that was just saved, after the lock; `work` is that of Saving.gs. It
 * goes to OWNER_EMAIL and nobody else; empty means that the owner wants none. A marked one gets none, the digest
 * has it. Never throws: the row is saved, and nothing here may change the reply (R-14, R-18).
 */
function emailOwner_(work, row, run) {
  if (row.check) return;
  const to = soft_(function () {
    return prop_('OWNER_EMAIL').trim();
  }, null);
  if (to === '') return;
  const isSent = soft_(function () {
    // Google counts recipients. What is kept back is for the digest and the warnings.
    if (MailApp.getRemainingDailyQuota() - to.split(',').length < NUMBERS_.emailReserve) return false;
    const link = soft_(function () {
      return SpreadsheetApp.getActiveSpreadsheet().getUrl();
    }, '');
    const mail = work.mail(row, link);
    if (mail.html) MailApp.sendEmail(to, mail.subject, mail.body, { htmlBody: mail.html });
    else MailApp.sendEmail(to, mail.subject, mail.body);
    return true;
  }, false);
  if (isSent) return;
  run.error = [run.error, 'NO_EMAIL'].filter(Boolean).join(' '); // AFTER_SAVE may be there already
  soft_(function () {
    inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
      markNoEmail_(work, row[work.id]);
    });
  });
}

/** Inside the lock: puts it in the digest, unless something else did already. */
function markNoEmail_(work, ref) {
  const tab = openTab_(work.tab.name);
  const row = findRow_(tab, work.id, ref, work.action);
  if (row.check !== '') return;
  setCells_(tab, row.row, { check: 'no-email' });
  SpreadsheetApp.flush();
}

/* ------------------------------ A fault of the set-up ------------------------------ */

/** The words of stop_ that mean: no customer can go on until somebody puts the set-up right. */
var SETUP_FAULTS_ = ['SETUP', 'SECRET', 'SITE_URL'];

/**
 * Tells the owner that the site cannot save orders: fixed words, and nothing of the message. One email a day at most,
 * by the property SETUP_TOLD, because the cache can forget. The cache keeps a flood away from the properties: one look
 * in six hours. It uses none of the emails that are kept back.
 */
function tellSetupFault_() {
  if (isDayFull_('setup')) return;
  markDayFull_('setup', Date.now());
  const to = prop_('OWNER_EMAIL').trim();
  if (to === '' || MailApp.getRemainingDailyQuota() - to.split(',').length < NUMBERS_.emailReserve) return;
  const today = indiaDay_(Date.now());
  const isMine = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
    if (prop_('SETUP_TOLD') === today) return false;
    setProps_({ SETUP_TOLD: today }); // before the email: rather none than two, and the next day tells again
    return true;
  });
  if (!isMine) return;
  MailApp.sendEmail(
    to,
    'Tantu Kala, the shop cannot save orders now',
    'A customer could not go on, because something in the set-up is not right: a tab or its first row was changed, or a Script Property is missing. ' +
      'Open the Sheet and look at the last word of the newest rows in Log: SETUP, SECRET or SITE_URL. The README says what to do for each. ' +
      'This email comes once a day at most, until it is put right.',
  );
}
