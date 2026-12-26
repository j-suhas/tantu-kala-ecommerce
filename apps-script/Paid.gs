/**
 * "Mark paid" (LLD-06 section 6, R-07). The only way to a payment number, and the only place that changes
 * name, count and amount in Customers (R-29).
 */

function markPaid() {
  ownerTask_('Mark paid', markPaid_);
}

function markPaid_(ui) {
  const order = chosenOrder_(ui, 'Mark paid');
  if (!order) return '';
  if (isMarkedPaid_(order)) {
    checkUnused_(openTab_('Orders'), order, order.paymentRef);
    return alreadyPaid_(order) + shippedWords_(order, 'set the status back to Shipped or Delivered now.') + settlePaid_(order) + siblingWords_(order).after;
  }
  checkPayable_(order);

  const sibling = siblingWords_(order);
  const number = askPayment_(ui, order, sibling.before);
  if (number === null) return '';
  let isPaidBefore = false;
  const paid = changeOrder_(order.ref, function (row, tab) {
    if (isMarkedPaid_(row)) {
      checkUnused_(tab, row, row.paymentRef);
      say_(alreadyPaid_(row));
    }
    checkPayable_(row);
    if (row.total !== order.total) say_('Nothing was changed: the total changed while this window was open. Start again.');
    checkSame_(row, number);
    checkUnused_(tab, row, number);
    isPaidBefore = PAID_STATUSES_.indexOf(row.status) !== -1;
    if (isPaidBefore) return { paymentRef: number }; // set by hand: only the number was missing
    const now = new Date();
    return cellsBetween_(row, 'status', 'paymentRef', { status: 'Paid', statusAt: now, paidAt: now, paymentRef: number });
  });
  // Looked at again: the windows can have been open for long. When that fails, what was known before.
  const siblingNow = soft_(function () {
    return siblingWords_(paid).after;
  }, sibling.after);
  const text = isPaidBefore ? ' has its payment number now. Its status is still "' + paid.status + '".' : ' is Paid.';
  return order.ref + text + shippedWords_(paid, 'set the status back to Shipped or Delivered now.') + settlePaid_(paid) + siblingNow;
}

/** Went through Mark paid before. */
function isMarkedPaid_(row) {
  return PAID_STATUSES_.indexOf(row.status) !== -1 && row.paymentRef !== '';
}

function alreadyPaid_(row) {
  return row.ref + ' is already ' + row.status + ', with the payment "' + row.paymentRef + '". Its row was not changed.';
}

function checkPayable_(row) {
  if (STATUSES_.Orders.indexOf(row.status) === -1) {
    say_('Nothing was changed: the status of ' + row.ref + ' is "' + row.status + '", which is not on the list. Choose the right one first.');
  }
  if (!addsUp_(row)) {
    say_(
      'Nothing was changed: the amounts of ' + row.ref + ' do not add up. itemsSubtotal less discount, plus delivery and wrapFee, ' +
        'must be the total. Look in File, Version history, for the right amounts.',
    );
  }
}

/**
 * An order that was set back or cancelled by hand keeps its number, and another one may not take its place: the old
 * number would be free for a second order, also after a refund. Only Undo Mark paid frees it.
 */
function checkSame_(row, number) {
  if (row.paymentRef === '' || isSamePayment_(row.paymentRef, number)) return;
  say_(
    'Nothing was changed: ' + row.ref + ' already has the payment "' + row.paymentRef + '". If that was noted by mistake, set it to Paid, ' +
      'choose Undo Mark paid, then Mark paid again. If you sent it back and the customer paid again, write that down as a new order.',
  );
}

/** Does the new number hold all of the old one? cash, bank and other words have no number: then the word counts. */
function isSamePayment_(old, number) {
  const [was, is] = [paymentKeys_(old), paymentKeys_(number)];
  if (was.length === 0 && is.length === 0) return readPayment_(old) === number;
  return was.length > 0 && was.every(function (key) {
    return is.indexOf(key) !== -1;
  });
}

/* ------------------------------ Undo ------------------------------ */

var UNDO_WORDS_ =
  '\n\nUndo is only for a mistake: the wrong order, a wrong number or a wrong phone. It makes the number free for another order.\n' +
  'Did the money come for this order, and you sent it back? Then choose No, set the status to Cancelled, and leave the number.\n\n' +
  'Is there such a mistake?';

function undoMarkPaid() {
  ownerTask_('Undo Mark paid', undoMarkPaid_);
}

/** The one way back from a wrong Mark paid: it frees the number and works the customer out again. */
function undoMarkPaid_(ui) {
  const order = chosenOrder_(ui, 'Undo Mark paid');
  if (!order) return '';
  checkUndo_(order);
  const text = orderWords_(order) + '\nPayment: ' + (order.paymentRef === '' ? 'no number' : order.paymentRef);
  const answer = ui.alert('Undo Mark paid', text + UNDO_WORDS_, ui.ButtonSet.YES_NO);
  if (answer !== ui.Button.YES) return '';
  const row = changeOrder_(order.ref, function (now) {
    checkUndo_(now);
    if (now.paymentRef !== order.paymentRef) say_('Nothing was changed: the payment number changed while this window was open. Start again.');
    const status = isDate_(now.claimedAt) ? 'Payment claimed' : 'Placed';
    return cellsBetween_(now, 'status', 'paymentRef', { status: status, statusAt: new Date(), paidAt: '', paymentRef: '' });
  });
  const number = order.paymentRef === '' ? '' : ' The payment was "' + order.paymentRef + '".'; // to type it again
  const shipped = shippedWords_(row, 'after Mark paid, set the status back to Shipped or Delivered.');
  return order.ref + ' is "' + row.status + '" again, without a payment number.' + number + shipped + settleUnpaid_(row);
}

/** The way back leads over Paid, and from there Mark shipped would send a second parcel. */
function shippedWords_(row, step) {
  if (row.shippedAt === '' || row.status === 'Shipped' || row.status === 'Delivered') return '';
  return '\n\nIt was shipped already, so do not send it again: ' + step;
}

function checkUndo_(row) {
  if (row.status === 'Paid') return;
  say_(
    'Nothing was changed: ' + row.ref + ' is "' + row.status + '", and Undo Mark paid works only from Paid. ' +
      'If its payment was noted by mistake, ' + undoWords_(row.status, row.ref) + ' ' +
      'After a refund there is nothing to undo: the order stays Cancelled and keeps its number.',
  );
}

/* ------------------------------ The payment number ------------------------------ */

function askPayment_(ui, order, note) {
  const text =
    orderWords_(order) + '\n\nLook in your own bank or UPI app, not at a screenshot. Did exactly \u20b9' + order.total +
    ' arrive?\nDid you send it back? Then go on only for a refund: right after this, set the status to Cancelled.\nThen type the UPI transaction number, 12 digits (also called UTR).\n' +
    'Not paid by UPI? Type cash, or bank and its reference.' +
    (order.paymentRef === ''
      ? ''
      : '\n\nThis order already has the payment "' + order.paymentRef + '", and only the same one goes through. ' +
        'If you sent it back, the order is not paid: close this window.') +
    note;
  let problem = '';
  for (;;) {
    const typed = ask_(ui, 'Mark paid', problem + text);
    if (typed === null) return null;
    const number = readPayment_(typed) || sameNumbers_(order, typed);
    if (number && !isOwnPhone_(order, number)) return number;
    problem = number
      ? 'That is the phone number of this customer, not a payment number. Look for the UPI transaction number (UTR).\n\n'
      : 'That is not a UPI transaction number: it has 12 digits. Some apps also show a longer ID, do not take that one.\n\n';
  }
}

/** A cell typed by hand can hold two numbers. Then only both of them are the same payment, and the cell stays. */
function sameNumbers_(order, typed) {
  const [was, is] = [paymentKeys_(order.paymentRef), upiNumbers_(paymentText_(typed))];
  const isSame = was.length > 1 && was.length === is.length && isSamePayment_(order.paymentRef, typed);
  return isSame ? order.paymentRef : null;
}

/** 91 and a phone are 12 digits too, and stand next to the payment in many apps. */
function isOwnPhone_(order, number) {
  const phone = phoneDigits_(order.phone);
  return paymentKeys_(number).some(function (key) {
    return key.replace(/^(?:91|0)(?=[0-9]{10}$)/, '') === phone;
  });
}

/**
 * What is saved: the 12 digits of a UPI payment without the words around them, "cash", "bank", or "bank" with its
 * reference. null for anything else. An app's own longer ID would let one payment in twice, under two names.
 */
function readPayment_(typed) {
  const text = paymentText_(typed);
  const numbers = upiNumbers_(text);
  if (numbers.length > 0) return numbers.length === 1 ? numbers[0] : null;
  const word = text.replace(/ /g, '');
  if (word === 'CASH' || word === 'BANK') return word.toLowerCase();
  const bank = /^BANK([A-Z0-9]{8,30})$/.exec(word);
  return bank ? 'bank ' + bank[1] : null;
}

/** Capitals and plain digits. Marks that nobody sees go, and every dash is a space. */
function paymentText_(value) {
  return String(value)
    .normalize('NFKC')
    .replace(/[\u0966-\u096F]/g, function (digit) {
      return String(digit.charCodeAt(0) - 0x0966); // Devanagari
    })
    .replace(/\p{Cf}/gu, '')
    .replace(/[\s\p{Pd}]+/gu, ' ')
    .trim()
    .toUpperCase();
}

/** Each run of exactly 12 digits, once. Only when there is none, digits with spaces between them count as one. */
function upiNumbers_(text) {
  const find = function (from) {
    return from.match(/(?<![0-9])[0-9]{12}(?![0-9])/g) || [];
  };
  const runs = find(text);
  return (runs.length > 0 ? runs : find(text.replace(/([0-9]) (?=[0-9])/g, '$1'))).filter(function (run, i, all) {
    return all.indexOf(run) === i;
  });
}

/**
 * What makes a payment the same as another one: its 12 digits, else the longest number in a bank reference, else
 * the whole text. Empty for cash, bank and other words, which can be on many orders.
 */
function paymentKeys_(cell) {
  // Typed by hand, Sheets makes a number of it, and a 0 at the start is gone.
  const text = paymentText_(typeof cell === 'number' ? String(cell).padStart(12, '0') : cell);
  const numbers = upiNumbers_(text);
  if (numbers.length > 0) return numbers;
  const word = text.replace(/ /g, '');
  if (!/[0-9]/.test(word)) return [];
  const longest = (word.match(/[0-9]{8,}/g) || []).sort(function (a, b) {
    return b.length - a.length;
  })[0];
  return [longest || word.replace(/^BANK/, '')];
}

/** Refuses a number that another order has, whatever its status is: after a refund it stays used. */
function checkUnused_(tab, mine, number) {
  const keys = paymentKeys_(number);
  if (keys.length === 0) return;
  const other = readRows_(tab, ['ref', 'status', 'paymentRef']).filter(function (row) {
    return (
      row.ref !== mine.ref &&
      paymentKeys_(row.paymentRef).some(function (key) {
        return keys.indexOf(key) !== -1;
      })
    );
  })[0];
  if (!other) return;
  const name = other.ref || 'row ' + other.row;
  say_(
    'Nothing was changed: this payment number is already used for ' + name + '. One payment is for one order, also after a refund. ' +
      'Only if it was noted there by mistake, ' + undoWords_(other.status, name) +
      (mine.paymentRef === '' ? '' : ' If it is in ' + mine.ref + ' by mistake, ' + undoWords_(mine.status, mine.ref)),
  );
}

/** The way to Undo from each status, and back: Undo works from Paid and leaves the order open. */
function undoWords_(status, name) {
  if (status === 'Paid') return 'select ' + name + ', then choose Undo Mark paid.';
  const way = 'set ' + name + ' to Paid, then choose Undo Mark paid';
  if (PAID_STATUSES_.indexOf(status) !== -1) return way + ', then Mark paid with its own payment, and set it back to "' + status + '".';
  return way + (status === 'Expired' || status === 'Cancelled' ? ', and set it back to "' + status + '".' : '.');
}

/* ------------------------------ Customers and the request ------------------------------ */

function settlePaid_(order) {
  const again = 'choose Mark paid once more for ' + order.ref + '.';
  const refresh = function () {
    return refreshCustomer_(order, again);
  };
  return settle_(order, [
    [refresh, 'Its customer in Customers may not be up to date: ' + again],
    [acceptRequest_, 'Its row in Requests may not say Accepted yet: ' + again],
  ]);
}

function settleUnpaid_(order) {
  const again = 'set ' + order.ref + ' to Paid, and choose Undo Mark paid once more.';
  const refresh = function () {
    return refreshCustomer_(order, again);
  };
  return settle_(order, [
    [refresh, 'Its customer in Customers may not be up to date: ' + again],
    [quoteRequest_, 'Its row in Requests may still say Accepted: set it to Quoted by hand.'],
  ]);
}

/** After the order was changed. Gives what the owner has to know, and never throws: the order stays as it is now. */
function settle_(order, steps) {
  const words = [];
  steps.forEach(function (step) {
    try {
      const text = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
        return step[0](order);
      });
      if (text === null) throw new Error('busy');
      if (text) words.push(text);
    } catch (err) {
      words.push((err && err.tell) || step[1]);
    }
  });
  return words
    .map(function (text) {
      return '\n\n' + text;
    })
    .join('');
}

var COUNTED_COLUMNS_ = ['ref', 'createdAt', 'channel', 'name', 'phone', 'itemsSubtotal', 'discount', 'status', 'paidAt', 'paymentRef'];

/**
 * Inside the lock. Works the customer's row out again from all paid orders of this phone. Nothing is added
 * to what stands there, so doing it twice, or again after a fault, counts no order twice. `again` is what to do
 * after a fault, for the owner.
 */
function refreshCustomer_(order, again) {
  const phone = phoneDigits_(order.phone);
  if (phone.length < 10) return 'It has no phone, so Customers was not changed.';
  const tab = openTab_('Customers');
  const paid = paidOrders_(readRows_(openTab_('Orders'), COUNTED_COLUMNS_), phone);
  const mine = findCustomers_(tab, phone);
  if (paid.length === 0 && mine.length === 0) return '';
  if (mine.length > 1) return 'Its phone is in two rows of Customers, so neither was changed. Delete one, then ' + again;
  const totals = customerTotals_(paid, mine[0]);
  if (mine.length === 0) {
    addRows_(tab, [newCustomer_(phone, paid)]);
    SpreadsheetApp.flush();
    return '';
  }
  setCells_(tab, mine[0].row, totals);
  SpreadsheetApp.flush();
  const now = findCustomers_(tab, phone);
  if (now.length === 1 && holds_(now[0], totals)) return '';
  return (
    'Customers was sorted or changed at that moment, and another customer may have got the new values. Look in File, Version ' +
    'history, and put back these cells of that customer: ' + Object.keys(totals).join(', ') + '. Then ' + again
  );
}

/** The row for a phone that is not in Customers yet. */
function newCustomer_(phone, paid) {
  return Object.assign({ phone: '+91' + phone, channelFirst: paid[0].channel }, customerTotals_(paid));
}

/** The paid orders of a phone, each once, the oldest first. */
function paidOrders_(orders, phone) {
  const seen = {};
  return orders
    .filter(function (row) {
      if (PAID_STATUSES_.indexOf(row.status) === -1 || phoneDigits_(row.phone) !== phone || own_(seen, row.ref)) return false;
      seen[row.ref] = true;
      return true;
    })
    .sort(function (a, b) {
      return (isDate_(a.createdAt) ? a.createdAt : 0) - (isDate_(b.createdAt) ? b.createdAt : 0);
    });
}

/** Nothing paid any more: the row stays, with its name and first order, and counts nothing. */
function customerTotals_(paid, old) {
  const first = paid[0];
  const last = paid[paid.length - 1];
  const timeOf = function (row) {
    return row && isDate_(row.createdAt) ? row.createdAt : '';
  };
  // What is there stays. Only an order of the old shop, brought in after a first one in the new shop, can be earlier.
  const firstAt = timeOf(first);
  const isOldShop = first && first.channel === 'legacy' && firstAt !== '';
  const keepsFirst = old && isDate_(old.firstOrderAt) && !(isOldShop && firstAt < old.firstOrderAt);
  return {
    name: (last && last.name) || (old ? old.name : ''),
    firstOrderAt: keepsFirst ? old.firstOrderAt : firstAt,
    paidOrders: paid.length,
    // Without delivery and gift wrap (METRICS section 1).
    netRevenue: paid.reduce(function (sum, row) {
      return isWhole_(row.itemsSubtotal, 0) && isWhole_(row.discount, 0) ? sum + row.itemsSubtotal - row.discount : sum;
    }, 0),
    lastOrderAt: timeOf(last),
  };
}

/**
 * Each morning. A refund is Cancelled by hand, so it has to leave the totals of its customer here. A cancelled order
 * is never counted, whether it has a number or not. Only customers of such orders are looked at, and only a wrong
 * row is written.
 */
function uncountOrders_(startedAt, words, notes) {
  const seen = {};
  const isDone = inTurns_(startedAt + CUSTOMERS_MINUTES_ * 60 * 1000, function () {
    return uncountSome_(seen, words, notes);
  });
  if (!isDone) words.push('CUSTOMERS_NOT_ALL'); // the next morning finds the rest again
}

/** Inside the lock: puts the next few customers right. False when none is left. */
function uncountSome_(seen, words, notes) {
  const orders = readRows_(openTab_('Orders'), COUNTED_COLUMNS_);
  const customers = readRows_(openTab_('Customers'), CUSTOMER_COLUMNS_);
  const isOut = function (row) {
    return row.status === 'Cancelled' || isUnpaidWithNumber_(row) || (row.status === 'Expired' && row.paidAt !== '');
  };
  const isWrong = function (order) {
    const phone = phoneDigits_(order.phone);
    if (phone.length < 10 || own_(seen, phone)) return false;
    seen[phone] = true;
    const mine = customers.filter(function (row) {
      return phoneDigits_(row.phone) === phone;
    });
    if (mine.length === 0) return false;
    return mine.length > 1 || !holds_(mine[0], customerTotals_(paidOrders_(orders, phone), mine[0]));
  };
  let count = 0;
  return orders.filter(isOut).some(function (order) {
    if (!isWrong(order)) return false;
    const text = refreshCustomer_(order, 'the next morning the job tries again.');
    if (text) {
      words.push('CUSTOMER_NOT_SET');
      notes.push(safeRef_(order) + ': ' + text.replace(/^Its/, 'its'));
    }
    return ++count === AT_ONCE_;
  });
}

/** Cancelled after a refund, or set back or closed by hand. */
function isUnpaidWithNumber_(row) {
  return row.paymentRef !== '' && STATUSES_.Orders.indexOf(row.status) !== -1 && PAID_STATUSES_.indexOf(row.status) === -1;
}

var CUSTOMER_COLUMNS_ = ['phone', 'name', 'firstOrderAt', 'paidOrders', 'netRevenue', 'lastOrderAt'];

function findCustomers_(tab, phone) {
  return readRows_(tab, CUSTOMER_COLUMNS_).filter(function (row) {
    return phoneDigits_(row.phone) === phone;
  });
}

/** Inside the lock: the request that this order was made from, if there is one, becomes Accepted. */
function acceptRequest_(order) {
  return setRequest_(order.ref, STATUSES_.Requests, 'Accepted');
}

/** The opposite, after Undo Mark paid. */
function quoteRequest_(order) {
  return setRequest_(order.ref, ['Accepted'], 'Quoted');
}

/** Inside the lock. Sets the request of a quote when its status is one of `from`. Gives a text, with `name` in it, or ''. */
function setRequest_(ref, from, to, name) {
  const tab = openTab_('Requests');
  const find = function () {
    return readRows_(tab, ['status', 'orderRef']).filter(function (row) {
      return row.orderRef === ref;
    });
  };
  const mine = find();
  if (mine.length > 1) return (name || ref) + ' is in two rows of Requests: set their status by hand.';
  if (mine.length === 0 || mine[0].status === to || from.indexOf(mine[0].status) === -1) return '';
  setCells_(tab, mine[0].row, { status: to });
  SpreadsheetApp.flush();
  const now = find();
  if (now.length === 1 && now[0].status === to) return '';
  return (
    'Requests was sorted or changed at that moment, and another request may now say ' + to + '. Look in File, Version history, ' +
    'put back its status, and set the request of ' + (name || ref) + ' to ' + to + ' by hand.'
  );
}
