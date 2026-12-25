/**
 * Moving the live shop to this script (LLD-06 section 9, R-45): the tabs of the live Sheet, and the orders that the
 * old script wrote. The old Sheet and the old script are never touched: Suhas copies the old tab "Orders" into the new
 * Sheet with Google's own "Copy to" and names it "Old orders". The steps are in docs/v2/guides/GO-LIVE-SHEET.md.
 *
 * Windows, Log and faults hold counts, sums, row numbers and references, never a name, phone or address.
 */

var OLD_TAB_ = 'Old orders';
var OLD_AT_ONCE_ = 50; // orders for each hold of the lock, so that a customer waits a few seconds at most
var OLD_ORDERS_MINUTES_ = 4; // of the 6 that Google gives a run
var OLD_CUSTOMERS_MINUTES_ = 4.5; // both counted from her Yes; the rest is for comparing
var OLD_ROWS_SHOWN_ = 40; // row numbers in one line of a window

/** What the old script writes, in the first row of its tab (appendOrderRow_ in Code.gs). */
var OLD_COLUMNS_ = [
  'Timestamp', 'Order Ref', 'Items', 'Item Count', 'Subtotal (INR)', 'Coupon', 'To Pay (client)', 'Verified Total', 'Match?',
  'Name', 'Phone', 'Address', 'Pincode', 'Note', 'Status',
];

/** Old status, in capitals: new status. The old script writes NEW and CLAIMED PAID, all others were typed by hand. */
var OLD_STATUSES_ = {
  '': 'Placed',
  NEW: 'Placed',
  PLACED: 'Placed',
  CLAIMED: 'Payment claimed',
  'CLAIMED PAID': 'Payment claimed',
  'PAYMENT CLAIMED': 'Payment claimed',
  VERIFIED: 'Paid',
  PAID: 'Paid',
  'PAYMENT VERIFIED': 'Paid',
  'IN MAKING': 'In making',
  MAKING: 'In making',
  SHIPPED: 'Shipped',
  DISPATCHED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  CANCELED: 'Cancelled',
  EXPIRED: 'Expired',
};

/** Why a row stays out, and what to do about it. */
var OLD_FAULTS_ = {
  ref: 'Order Ref is empty or not like TK-0101-A1B2. Type one that no other row has',
  time: 'Timestamp is no time that can be right. Type it like 2026-01-31 09:30',
  phone: 'Phone is not one whole Indian phone. Leave one in the cell, and move a second one to Note',
  amounts: 'Subtotal, Coupon and To Pay do not fit together, or are no whole numbers',
  status: 'Status is a word that is not in the table of the guide',
  error: 'A cell shows an error like #NAME? in place of its text. Type the text again, with an apostrophe in front',
  twice: 'The same Order Ref is in rows that are not the same. One order: delete the wrong row. Two orders: give one another Order Ref',
  other: 'Orders already has another order with this reference. Look at both',
  items: 'OrderItems has rows of this reference with other contents. Delete them there',
};

/* ------------------------------ First set-up ------------------------------ */

function makeLiveTabs() {
  ownerTask_('First set-up', makeLiveTabs_);
}

/** Makes the tabs of the live Sheet. It never moves, empties or renames a tab that holds something. */
function makeLiveTabs_() {
  const problems = setupProblems_();
  if (problems.length > 0) {
    say_('Nothing was changed. First put this right, in the editor under Project Settings, Script Properties:\n\n- ' + problems.join('\n\n- '));
  }
  let isBegun = false;
  let done;
  try {
    done = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
      const plan = tabsToMake_(SpreadsheetApp.getActiveSpreadsheet());
      if (plan.missing.length === 0) return { open: [], isNew: false };
      isBegun = true;
      if (plan.book.getSpreadsheetTimeZone() !== 'Asia/Kolkata') plan.book.setSpreadsheetTimeZone('Asia/Kolkata');
      const open = makeTabs_(plan.book, false);
      SpreadsheetApp.flush();
      return { open: open, isNew: true };
    });
  } catch (err) {
    if (!isBegun) throw err;
    say_('It is not finished: something went wrong at Google. Choose First set-up once more, it goes on where it stopped.');
  }
  if (!done) stop_(serverError_(true), 'LOCK');
  if (!done.isNew) return 'All tabs are there already. Nothing was changed.';
  return 'The tabs are there. The next step in the guide is copying the old orders.' + notProtected_(done.open);
}

/** { book, missing }, or stops. Inside the lock. */
function tabsToMake_(book) {
  const missing = [];
  const strange = [];
  const filled = [];
  Object.keys(TABS_).forEach(function (name) {
    const sheet = book.getSheetByName(name);
    if (!sheet || sheet.getLastRow() === 0) missing.push(name);
    else if (!hasRightColumns_(sheet, name)) strange.push(name);
    else if (sheet.getLastRow() > 1 && name !== 'Log' && name !== 'PriceList') filled.push(name); // those two fill by themselves
  });
  if (strange.length > 0) {
    say_(
      'Nothing was changed. These tabs hold something else: ' + strange.join(', ') + '. Is one of them the copy of the old orders? ' +
        'Then rename it to "' + OLD_TAB_ + '". Otherwise look what it is, and rename it yourself.',
    );
  }
  if (missing.length > 0 && filled.length > 0) {
    say_(
      'Nothing was changed. The Sheet is in use already (' + filled.join(', ') + '), but these tabs are missing or empty: ' + missing.join(', ') +
        '. Look in File, Version history, where they went.',
    );
  }
  return { book: book, missing: missing };
}

/** The Script Properties that are missing, wrong or still an example. Names them and never shows a value. */
function setupProblems_() {
  const props = PropertiesService.getScriptProperties();
  const read = function (name) {
    return (props.getProperty(name) || '').trim();
  };
  const isExample = function (text) {
    return /^fake/i.test(text);
  };
  const problems = [];
  const check = function (isGood, text) {
    if (!isGood) problems.push(text);
  };

  const isLive = read('ENV').toLowerCase() === 'production';
  check(isLive, 'ENV must be production. On the test Sheet choose "Test Sheet: make missing tabs" in place of this.');
  check(
    (props.getProperty('SITE_URL') || '') === LIVE_SITE_,
    'SITE_URL must be the address of the live shop, with https:// in front and without a / at the end.',
  );
  const secret = props.getProperty('PAY_TOKEN_SECRET') || '';
  check(
    secret.length >= NUMBERS_.secretMinLength && !isExample(secret),
    'PAY_TOKEN_SECRET is missing, shorter than ' + NUMBERS_.secretMinLength + ' characters, or an example.',
  );
  const token = props.getProperty('BUILD_TOKEN') || '';
  const isToken = cleanValue_(token, ACTIONS_['site.export'].fields.buildToken) !== null;
  check(isToken && !isExample(token), 'BUILD_TOKEN is missing, an example, or not 22 to 64 letters, digits, _ or -.');
  check(!token || token !== secret, 'BUILD_TOKEN and PAY_TOKEN_SECRET are the same. Make a second secret.');
  const areEmails = read('OWNER_EMAIL')
    .split(',')
    .every(function (email) {
      return matches_('email', email.trim()) && !/@example\./i.test(email);
    });
  check(areEmails, 'OWNER_EMAIL is missing, an example, or not an email address. Put a comma between two.');
  check(!read('TEST_SHEET_ID'), 'TEST_SHEET_ID belongs to the test copy. Delete it here.');
  const isTestHook = read('DEPLOY_HOOK_TEST') !== '';
  check(!isTestHook, 'DEPLOY_HOOK_TEST belongs to the test copy. Delete it here.');
  if (isLive && !isTestHook) {
    check(soft_(deployAddress_, ''), 'DEPLOY_HOOK_PRODUCTION is missing or not a deploy hook of Cloudflare.');
  }
  // An old page that reaches this script must get no ok (R-59).
  const takesOld = typeof V1_ENABLED !== 'undefined' && V1_ENABLED;
  check(!takesOld, 'No property, but a line in Code.gs: V1_ENABLED must be false in the live copy. The old site keeps its own script.');
  return problems;
}

/* ------------------------------ Old orders: the two menu items ------------------------------ */

/** Counts only. It changes no cell, not even in Log. */
function tryOldOrders() {
  ownerTask_('Old orders: a trial', function () {
    checkIndiaTime_();
    return 'This is a trial. Nothing was changed.\n\n' + oldOrdersInWords_(sortOldOrders_(readOldTab_()));
  });
}

function bringInOldOrders() {
  ownerTask_('Old orders: bring in', bringInOldOrders_);
}

function bringInOldOrders_(ui) {
  checkIndiaTime_();
  const old = readOldTab_();
  const before = sortOldOrders_(old);
  const words = oldOrdersInWords_(before);
  if (before.bring.length + before.there.length === 0) return 'Nothing was changed: there is no order to bring in.\n\n' + words;
  // With none left it still goes on: a run that broke off may not have reached Customers.
  const question =
    before.bring.length > 0
      ? '\n\nBring in ' + before.bring.length + ' now? No customer gets a message. It takes up to five minutes. Do not work in this Sheet until the next window.'
      : '\n\nAll of them are in. Work out Customers again and compare?';
  if (!saysYes_(ui, 'Old orders: bring in', words + question)) return '';

  const startedAt = Date.now();
  SpreadsheetApp.flush();
  if (readOldTab_().print !== old.print) say_('Nothing was changed: the tab "' + OLD_TAB_ + '" changed while the window was open. Start again.');
  let text;
  let code = 'OK';
  try {
    text = bringIn_(old, startedAt);
  } catch (err) {
    code = 'STOPPED';
    const known = (err && err.reply && own_(FAULT_WORDS_, err.name)) || 'Something went wrong at Google.';
    text =
      'It stopped before the end. ' + known + '\n\nOrders that were brought in stay. How many that are cannot be said here. ' +
      'Choose "Old orders: bring in" once more: it looks what is there and brings only the rest.';
  }
  soft_(function () {
    appendLogRow_({ time: new Date(startedAt), action: 'migrate', code: code, ms: Date.now() - startedAt });
  });
  return text;
}

/** Orders first, then Customers, then the comparison. Gives the text of the last window. */
function bringIn_(old, startedAt) {
  const tried = {};
  const hasOrders = inTurns_(startedAt + OLD_ORDERS_MINUTES_ * 60 * 1000, function () {
    return bringSome_(old, tried);
  });
  const seen = {};
  const notes = [];
  const hasCustomers =
    hasOrders &&
    inTurns_(startedAt + OLD_CUSTOMERS_MINUTES_ * 60 * 1000, function () {
      return countSome_(seen, notes);
    });
  SpreadsheetApp.flush();
  const after = sortOldOrders_(old);
  const isDone = hasCustomers && after.bring.length === 0;
  return (
    (isDone ? 'Finished. ' : 'Not finished yet: the time was up, or the Sheet was busy. Choose "Old orders: bring in" once more, it goes on from here. ') +
    comparedInWords_(after) +
    '\n\n' + oldOrdersInWords_(after) +
    notes
      .map(function (note) {
        return '\n\n' + note;
      })
      .join('')
  );
}

/** The old times are India time without saying so. In a Sheet with another zone each of them would be hours off. */
function checkIndiaTime_() {
  if (SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() === 'Asia/Kolkata') return;
  say_('Nothing was changed: the time zone of this Sheet is not India. Set it in File, Settings, to (GMT+05:30) India Standard Time, then start again.');
}

/* ------------------------------ Writing ------------------------------ */

/**
 * Inside the lock: brings in the next orders. False when none is left. The rows of OrderItems go first. So a run that
 * breaks off in between leaves items without an order, and the next run finds them and adds only the order.
 */
function bringSome_(old, tried) {
  const orders = openTab_('Orders');
  const items = openTab_('OrderItems');
  const next = sortOldOrders_(old)
    .bring.filter(function (found) {
      return !own_(tried, found.ref);
    })
    .slice(0, OLD_AT_ONCE_);
  if (next.length === 0) return false;
  next.forEach(function (found) {
    tried[found.ref] = true; // never a second time in this run, whatever the Sheet says
  });
  const lines = next.reduce(function (all, found) {
    return found.hasItems ? all : all.concat(found.items);
  }, []);
  if (lines.length > 0) addRowsAtOnce_(items, lines);
  SpreadsheetApp.flush();
  addRowsAtOnce_(
    orders,
    next.map(function (found) {
      return found.order;
    }),
  );
  SpreadsheetApp.flush();
  return true;
}

/**
 * Inside the lock: the next customers who paid for an old order. False when all are right. The totals come from the
 * same functions as in Mark paid, so they are worked out from Orders, and twice counts nothing twice.
 */
function countSome_(seen, notes) {
  const orders = readRows_(openTab_('Orders'), COUNTED_COLUMNS_);
  const tab = openTab_('Customers');
  const known = {};
  readRows_(tab, CUSTOMER_COLUMNS_).forEach(function (row) {
    const phone = phoneDigits_(row.phone);
    known[phone] = (own_(known, phone) || []).concat(row);
  });
  const fresh = [];
  const wrong = [];
  orders.some(function (order) {
    const phone = phoneDigits_(order.phone);
    if (order.channel !== 'legacy' || PAID_STATUSES_.indexOf(order.status) === -1 || phone.length < 10 || own_(seen, phone)) return false;
    seen[phone] = true;
    const paid = paidOrders_(orders, phone);
    const mine = own_(known, phone) || [];
    if (mine.length === 0) fresh.push(newCustomer_(phone, paid));
    else if (mine.length > 1 || !holds_(mine[0], customerTotals_(paid, mine[0]))) wrong.push(order);
    return fresh.length === OLD_AT_ONCE_ || wrong.length === AT_ONCE_;
  });
  if (fresh.length + wrong.length === 0) return false;
  if (fresh.length > 0) addRowsAtOnce_(tab, fresh);
  SpreadsheetApp.flush();
  wrong.forEach(function (order) {
    const text = refreshCustomer_(order, 'choose "Old orders: bring in" once more.');
    if (text) notes.push(safeRef_(order) + ': ' + text.replace(/^Its/, 'its'));
  });
  return true;
}

/* ------------------------------ Sorting out ------------------------------ */

/**
 * What to do with each row of the old tab, by what is in the Sheet now. Nothing is remembered from an earlier run.
 * { rows, empty, bring, there, repeats, out, claimed, orders }: bring and there hold each order once, repeats is the
 * number of rows that say the same again, claimed the rows whose customer pressed "I've paid" after they were brought in.
 */
function sortOldOrders_(old) {
  const orders = readRows_(openTab_('Orders'), ['ref', 'createdAt', 'total', 'status']);
  const byRef = groupBy_(orders);
  const itemsByRef = groupBy_(readRows_(openTab_('OrderItems'), ['ref', 'name', 'qty', 'lineTotal']));
  const oldByRef = groupBy_(old.found);
  const counted = {};
  const sorted = { rows: old.found.length, empty: old.empty, bring: [], there: [], repeats: 0, out: [], claimed: [], orders: byRef };

  old.found.forEach(function (found) {
    const whys = found.whys.slice();
    const same = found.ref === '' ? [found] : own_(oldByRef, found.ref);
    const isEqual = same.every(function (other) {
      return other.print === found.print;
    });
    const isRepeat = isEqual && same[0] !== found;
    const saved = own_(byRef, found.ref) || [];
    const mine = saved.filter(function (row) {
      return isDate_(found.createdAt) && holds_(row, { createdAt: found.createdAt, total: found.total });
    });
    if (mine.length > 0) {
      if (own_(counted, found.ref)) {
        sorted.repeats++;
        return;
      }
      counted[found.ref] = true;
      sorted.there.push(found);
      // Only a press of the customer: she works with the new Sheet, so there another status is right.
      if (own_(OLD_STATUSES_, found.status) === 'Payment claimed' && mine[0].status === 'Placed') sorted.claimed.push(found.row);
      return;
    }
    if (saved.length > 0) whys.push('other');
    if (!isEqual) whys.push('twice');
    const items = own_(itemsByRef, found.ref) || [];
    const hasItems = items.length > 0;
    if (whys.length === 0 && hasItems && itemsPrint_(items) !== itemsPrint_(found.items)) whys.push('items');
    if (whys.length > 0) sorted.out.push({ row: found.row, whys: whys });
    else if (isRepeat) sorted.repeats++;
    else sorted.bring.push({ row: found.row, ref: found.ref, order: found.order, total: found.total, items: found.items, hasItems: hasItems });
  });
  return sorted;
}

function groupBy_(rows) {
  const groups = {};
  rows.forEach(function (row) {
    if (row.ref === '') return;
    if (!own_(groups, row.ref)) groups[row.ref] = [];
    groups[row.ref].push(row);
  });
  return groups;
}

function itemsPrint_(items) {
  return JSON.stringify(
    items
      .map(function (item) {
        return JSON.stringify([item.name, item.qty, item.lineTotal]);
      })
      .sort(),
  );
}

/* ------------------------------ Reading the old tab ------------------------------ */

/** Every row of the old tab, from one read. { found, empty, print } */
function readOldTab_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(OLD_TAB_);
  if (!sheet) {
    say_(
      'Nothing was changed: there is no tab "' + OLD_TAB_ + '" here. In the old Sheet click the small arrow on the tab Orders, then Copy to, ' +
        'Existing spreadsheet, and choose this Sheet. Then rename the copy here to: ' + OLD_TAB_,
    );
  }
  const cells = sheet.getLastRow() > 0 ? sheet.getRange(1, 1, sheet.getLastRow(), sheet.getLastColumn()).getValues() : [[]];
  const head = cells[0].map(function (title) {
    return String(title).trim();
  });
  const bad = OLD_COLUMNS_.filter(function (name) {
    return head.indexOf(name) === -1 || head.indexOf(name) !== head.lastIndexOf(name);
  });
  if (bad.length > 0) {
    say_('Nothing was changed: in the first row of "' + OLD_TAB_ + '" each of these names must be there once: ' + bad.join(', ') + '. Is it the right tab?');
  }
  const now = Date.now();
  const rows = cells.slice(1).map(function (values, i) {
    return readOldRow_(head, values, i + 2, now);
  });
  const found = rows.filter(Boolean);
  return { found: found, empty: rows.length - found.length, print: hash_(JSON.stringify(cells)) };
}

/** One row of the old tab, or null when it is empty. whys: what is wrong with it. */
function readOldRow_(head, values, row, now) {
  const texts = values.map(oldText_);
  const isEmpty = texts.every(function (text) {
    return text === '' || text === 'false'; // tick boxes filled down the tab
  });
  if (isEmpty) return null;
  const cell = function (name) {
    return values[head.indexOf(name)];
  };
  const text = function (name) {
    return texts[head.indexOf(name)];
  };

  const ref = text('Order Ref').toUpperCase().replace(/^#/, '');
  const createdAt = oldTime_(cell('Timestamp'), now);
  const phone = wholePhone_(cell('Phone'));
  const amounts = oldAmounts_(cell('Subtotal (INR)'), text('Coupon'), cell('To Pay (client)'));
  const word = text('Status').toUpperCase().replace(/[\s_-]+/g, ' ');
  const status = own_(OLD_STATUSES_, word);
  const whys = [];
  if (!matches_('orderRef', ref)) whys.push('ref');
  if (!createdAt) whys.push('time');
  if (!phone) whys.push('phone');
  if (!amounts) whys.push('amounts');
  if (!status) whys.push('status');
  if (texts.some(isErrorShown_)) whys.push('error');

  const found = {
    row: row,
    ref: matches_('orderRef', ref) ? ref : '',
    createdAt: createdAt,
    total: oldAmount_(cell('To Pay (client)')),
    status: word,
    print: JSON.stringify(texts),
    whys: whys,
  };
  if (whys.length > 0) return found;
  found.items = oldItems_(ref, text('Items'), oldAmount_(cell('Item Count')), amounts.itemsSubtotal);
  found.order = Object.assign(
    {
      ref: ref,
      createdAt: createdAt,
      channel: 'legacy',
      name: text('Name'),
      phone: '+91' + phone,
      address: text('Address'), // city and state are in it, and cannot be told apart safely
      pincode: text('Pincode'),
      note: text('Note'),
      giftWrap: false,
      wrapFee: 0,
      status: status,
      statusAt: createdAt, // the only time that the old Sheet knows
      ownerNotes: oldNotes_(head, texts, amounts.total),
    },
    amounts,
  );
  return found;
}

/** A cell as text. A date that Sheets made of a text like 1/2 is written as a day. */
function oldText_(value) {
  if (isDate_(value)) return isNaN(value.getTime()) ? '' : Utilities.formatDate(value, 'Asia/Kolkata', 'yyyy-MM-dd HH:mm');
  return String(value).trim();
}

/** The live script had no protection against formulas at first: "=..." or "+..." of a customer shows as an error. */
function isErrorShown_(text) {
  return /^#(?:ERROR!|NAME\?|REF!|N\/A|VALUE!|DIV\/0!|NUM!|NULL!)$/.test(text);
}

var OLD_MONTHS_ = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** "30 Jul 2026, 01:49 AM" as istStamp_ writes it, 2026-07-30 01:49, or the date that Sheets made of one. Else null. */
function oldTime_(value, now) {
  let time = isDate_(value) ? value : null;
  if (!time) {
    const text = String(value).trim();
    const old = /^(\d{1,2})\s([A-Za-z]{3,9})\s(\d{4}),?\s(\d{1,2}):(\d\d)\s?([AaPp])\.?[Mm]\.?(?:\s\(server time\))?$/.exec(text);
    const plain = /^(\d{4}-\d\d-\d\d)\s(\d\d?):(\d\d)(?::\d\d)?$/.exec(text);
    if (old && Number(old[4]) >= 1 && Number(old[4]) <= 12) {
      const month = OLD_MONTHS_.indexOf(old[2].slice(0, 3).toLowerCase()) + 1;
      const hour = (Number(old[4]) % 12) + (old[6].toLowerCase() === 'p' ? 12 : 0);
      time = indiaTime_([old[3], twoDigits_(month), twoDigits_(old[1])].join('-'), hour, old[5]);
    } else if (plain) {
      time = indiaTime_(plain[1], plain[2], plain[3]);
    }
  }
  // The same limits as in statusTime_: with another time a customer could not look the order up.
  return time && time.getTime() > Date.UTC(2020, 0, 1) && time.getTime() <= now ? time : null;
}

function indiaTime_(day, hour, minute) {
  if (!isRealDay_(day) || Number(hour) > 23 || Number(minute) > 59) return null;
  return new Date(day + 'T' + twoDigits_(hour) + ':' + minute + ':00+05:30');
}

function twoDigits_(value) {
  return String(value).padStart(2, '0');
}

/** A whole amount, as a number or as digits, else null. */
function oldAmount_(value) {
  const amount = typeof value === 'string' && /^\d{1,7}$/.test(value.trim()) ? Number(value) : value;
  return isWhole_(amount, 0, 9999999) ? amount : null;
}

/**
 * The amounts of an order that add up, else null. The old tab has no delivery: To Pay was the subtotal less the coupon
 * plus delivery, so delivery is what is left. More than the shop can charge for it means that a cell is wrong.
 */
function oldAmounts_(subtotalCell, coupon, totalCell) {
  const subtotal = oldAmount_(subtotalCell);
  const total = oldAmount_(totalCell);
  const cut = /^(\d{1,2})% \(-(\d{1,7})\)$/.exec(coupon);
  if (!subtotal || !total || (coupon !== '' && !cut)) return null;
  const discount = cut ? Number(cut[2]) : 0;
  const delivery = total - (subtotal - discount);
  if (discount > subtotal || !isWhole_(delivery, 0, SETTINGS_FIELDS_['shipping.standard'].max)) return null;
  return { itemsSubtotal: subtotal, offerLabel: cut ? cut[1] + '% off' : '', discount: discount, delivery: delivery, total: total };
}

/**
 * The rows for OrderItems. Lines like "2x Name @180" are split only when each of them can be read and they add up to
 * the subtotal. Otherwise the whole text stays together in the name of one row, with the subtotal. The old text has no
 * slug, and does not say how many pieces are in a pack: those cells stay empty.
 */
function oldItems_(ref, text, count, subtotal) {
  const lines = text.split(/\r?\n/).map(function (line) {
    const part = /^(\d{1,4})x (.*\S) @(\d{1,7})$/.exec(line.trim());
    if (!part) return null;
    const qty = Number(part[1]);
    const price = Number(part[3]);
    return { ref: ref, name: part[2], qty: qty, unitPrice: price, lineTotal: qty * price };
  });
  const sum = function (column) {
    return lines.reduce(function (all, line) {
      return all + line[column];
    }, 0);
  };
  const isSafe =
    lines.every(function (line) {
      return line !== null && line.qty > 0;
    }) &&
    sum('lineTotal') === subtotal &&
    (count === null || sum('qty') === count);
  if (isSafe) return lines;
  return [{ ref: ref, name: text, qty: count === null ? '' : count, lineTotal: subtotal }];
}

/** What has no column of its own: a total that the old script doubted, and columns that were added by hand. */
function oldNotes_(head, texts, total) {
  const notes = [];
  if (texts[head.indexOf('Match?')].toUpperCase() === 'MISMATCH') {
    const other = texts[head.indexOf('Verified Total')];
    notes.push('Old shop: MISMATCH, the customer was asked for ' + total + (other === '' ? '' : ', the price list said ' + other));
  }
  head.forEach(function (title, i) {
    if (OLD_COLUMNS_.indexOf(title) !== -1 || texts[i] === '' || texts[i] === 'false') return;
    notes.push((title || 'No title') + ': ' + texts[i]);
  });
  return notes.join('\n');
}

/* ------------------------------ Words ------------------------------ */

function totalOf_(rows) {
  return rows.reduce(function (sum, row) {
    return isWhole_(row.total, 0) ? sum + row.total : sum;
  }, 0);
}

function countAndSum_(rows) {
  return rows.length + (rows.length === 1 ? ' order' : ' orders') + ', together \u20b9' + totalOf_(rows);
}

function rowNumbers_(rows) {
  const shown = rows.slice(0, OLD_ROWS_SHOWN_).join(', ');
  return 'row ' + shown + (rows.length > OLD_ROWS_SHOWN_ ? ' and ' + (rows.length - OLD_ROWS_SHOWN_) + ' more' : '');
}

function oldOrdersInWords_(sorted) {
  const lines = [
    'Rows in "' + OLD_TAB_ + '": ' + sorted.rows + (sorted.empty > 0 ? ', and ' + sorted.empty + ' empty' : ''),
    'To bring in: ' + countAndSum_(sorted.bring),
    'Already in Orders: ' + countAndSum_(sorted.there),
    'The same order again, counted once: ' + sorted.repeats,
    'Left out: ' + sorted.out.length,
  ];
  Object.keys(OLD_FAULTS_).forEach(function (why) {
    const rows = sorted.out
      .filter(function (found) {
        return found.whys.indexOf(why) !== -1;
      })
      .map(function (found) {
        return found.row;
      });
    if (rows.length > 0) lines.push('- ' + OLD_FAULTS_[why] + ': ' + rowNumbers_(rows));
  });
  const statuses = STATUSES_.Orders.map(function (status) {
    const count = sorted.bring.filter(function (found) {
      return found.order.status === status;
    }).length;
    return count > 0 ? status + ' ' + count : '';
  }).filter(Boolean);
  if (statuses.length > 0) lines.push('Status of those to bring in: ' + statuses.join(', '));
  if (sorted.claimed.length > 0) {
    lines.push('Already in Orders as Placed, but the customer has pressed "I\'ve paid" in the old shop: ' + rowNumbers_(sorted.claimed) + '. Look in your UPI app');
  }
  return lines.join('\n');
}

/** Old against new, in one sentence. The new side is counted from Orders, so a row too many shows. */
function comparedInWords_(sorted) {
  const was = sorted.bring.concat(sorted.there);
  const is = was.reduce(function (all, found) {
    return all.concat(own_(sorted.orders, found.ref) || []);
  }, []);
  const isSame = was.length === is.length && totalOf_(was) === totalOf_(is);
  return (
    'The old tab has ' + countAndSum_(was) + ', and Orders has ' + countAndSum_(is) + ' of them: that is ' + (isSame ? 'the same.' : 'NOT the same.')
  );
}
