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
  if (isMarkedPaid_(order)) return alreadyPaid_(order) + settlePaid_(order);
  checkPayable_(order);

  const number = askPayment_(ui, order);
  if (number === null) return '';
  let isPaidBefore = false;
  const paid = changeOrder_(order.ref, function (row, tab) {
    if (isMarkedPaid_(row)) say_(alreadyPaid_(row));
    checkPayable_(row);
    if (row.total !== order.total) say_('Nothing was changed: the total changed while this window was open. Start again.');
    checkUnused_(tab, order.ref, number);
    isPaidBefore = PAID_STATUSES_.indexOf(row.status) !== -1;
    if (isPaidBefore) return { paymentRef: number }; // set by hand: only the number was missing
    const now = new Date();
    return cellsBetween_(row, 'status', 'paymentRef', { status: 'Paid', statusAt: now, paidAt: now, paymentRef: number });
  });
  const text = isPaidBefore ? ' has its payment number now. Its status is still "' + paid.status + '".' : ' is Paid.';
  return order.ref + text + settlePaid_(paid);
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

/* ------------------------------ Undo ------------------------------ */

function undoMarkPaid() {
  ownerTask_('Undo Mark paid', undoMarkPaid_);
}

/** The one way back from a wrong Mark paid: it frees the number and works the customer out again. */
function undoMarkPaid_(ui) {
  const order = chosenOrder_(ui, 'Undo Mark paid');
  if (!order) return '';
  checkUndo_(order);
  const text = orderWords_(order) + '\nPayment: ' + (order.paymentRef === '' ? 'no number' : order.paymentRef);
  const answer = ui.alert('Undo Mark paid', text + '\n\nIs this order not paid after all?', ui.ButtonSet.YES_NO);
  if (answer !== ui.Button.YES) return '';
  const row = changeOrder_(order.ref, function (now) {
    checkUndo_(now);
    if (now.paymentRef !== order.paymentRef) say_('Nothing was changed: the payment number changed while this window was open. Start again.');
    const status = isDate_(now.claimedAt) ? 'Payment claimed' : 'Placed';
    return cellsBetween_(now, 'status', 'paymentRef', { status: status, statusAt: new Date(), paidAt: '', paymentRef: '' });
  });
  return order.ref + ' is "' + row.status + '" again, without a payment number.' + settleUnpaid_(row);
}

function checkUndo_(row) {
  if (row.status === 'Paid') return;
  say_(
    'Nothing was changed: ' + row.ref + ' is "' + row.status + '", and Undo Mark paid works only from Paid. ' +
      'If its payment was noted by mistake, set its status to Paid first.',
  );
}

/* ------------------------------ The payment number ------------------------------ */

function askPayment_(ui, order) {
  const text =
    orderWords_(order) + '\n\nLook in your own bank or UPI app, not at a screenshot. Did exactly \u20b9' + order.total +
    ' arrive?\nThen type the UPI transaction number, 12 digits (also called UTR).\n' +
    'Not paid by UPI? Type cash, or bank and its reference.';
  let problem = '';
  for (;;) {
    const typed = ask_(ui, 'Mark paid', problem + text);
    if (typed === null) return null;
    const number = readPayment_(typed);
    if (number) return number;
    problem = 'That is not a UPI transaction number: it has 12 digits. Some apps also show a longer ID, do not take that one.\n\n';
  }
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

/** Inside the lock: refuses a number that another order has, whatever its status is. */
function checkUnused_(tab, ref, number) {
  const keys = paymentKeys_(number);
  if (keys.length === 0) return;
  const other = readRows_(tab, ['ref', 'status', 'paymentRef']).filter(function (row) {
    return (
      row.ref !== ref &&
      paymentKeys_(row.paymentRef).some(function (key) {
        return keys.indexOf(key) !== -1;
      })
    );
  })[0];
  if (!other) return;
  const name = other.ref || 'row ' + other.row;
  say_(
    'Nothing was changed: this payment number is already used for ' + name + '. If it was noted there by mistake, ' +
      (other.status === 'Paid' ? 'select ' + name : 'set ' + name + ' to Paid') + ', then choose Undo Mark paid.',
  );
}

/* ------------------------------ Customers and the request ------------------------------ */

function settlePaid_(order) {
  const again = ': choose Mark paid once more for ' + order.ref + '.';
  return settle_(order, [
    [refreshCustomer_, 'Its customer in Customers may not be up to date' + again],
    [acceptRequest_, 'Its row in Requests may not say Accepted yet' + again],
  ]);
}

function settleUnpaid_(order) {
  return settle_(order, [
    [
      refreshCustomer_,
      'Its customer in Customers may not be up to date. Set ' + order.ref + ' to Paid, then choose Undo Mark paid once more.',
    ],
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

/**
 * Inside the lock. Works the customer's row out again from all paid orders of this phone. Nothing is added
 * to what stands there, so doing it twice, or again after a fault, counts no order twice.
 */
function refreshCustomer_(order) {
  const phone = phoneDigits_(order.phone);
  if (phone.length < 10) return 'It has no phone, so Customers was not changed.';
  const tab = openTab_('Customers');
  const seen = {};
  const paid = readRows_(openTab_('Orders'), ['ref', 'createdAt', 'channel', 'name', 'phone', 'itemsSubtotal', 'discount', 'status'])
    .filter(function (row) {
      if (PAID_STATUSES_.indexOf(row.status) === -1 || phoneDigits_(row.phone) !== phone || own_(seen, row.ref)) return false;
      seen[row.ref] = true;
      return true;
    })
    .sort(function (a, b) {
      return (isDate_(a.createdAt) ? a.createdAt : 0) - (isDate_(b.createdAt) ? b.createdAt : 0);
    });
  const mine = findCustomers_(tab, phone);
  if (paid.length === 0 && mine.length === 0) return '';
  const first = paid[0];
  const last = paid[paid.length - 1];
  // Nothing paid any more: the row stays, with its name and first order, and counts nothing.
  const totals = {
    name: last ? last.name : '',
    firstOrderAt: first && isDate_(first.createdAt) ? first.createdAt : '',
    paidOrders: paid.length,
    // Without delivery and gift wrap (METRICS section 1).
    netRevenue: paid.reduce(function (sum, row) {
      return isWhole_(row.itemsSubtotal, 0) && isWhole_(row.discount, 0) ? sum + row.itemsSubtotal - row.discount : sum;
    }, 0),
    lastOrderAt: last && isDate_(last.createdAt) ? last.createdAt : '',
  };

  if (mine.length > 1) return 'Its phone is in two rows of Customers, so neither was changed. Delete one, then choose Mark paid for one of its paid orders once more.';
  if (mine.length === 0) {
    addRows_(tab, [Object.assign({ phone: '+91' + phone, channelFirst: first.channel }, totals)]);
    SpreadsheetApp.flush();
    return '';
  }
  if (isDate_(mine[0].firstOrderAt)) totals.firstOrderAt = mine[0].firstOrderAt;
  if (totals.name === '') totals.name = mine[0].name;
  setCells_(tab, mine[0].row, totals);
  SpreadsheetApp.flush();
  const now = findCustomers_(tab, phone);
  if (now.length === 1 && holds_(now[0], totals)) return '';
  return (
    'Customers was sorted or changed at that moment, and another customer may have got the new values. Look in File, Version ' +
    'history, and put back these cells of that customer: ' + Object.keys(totals).join(', ') + '. Then choose Mark paid for one of its paid orders once more.'
  );
}

function findCustomers_(tab, phone) {
  return readRows_(tab, ['phone', 'name', 'firstOrderAt', 'paidOrders', 'netRevenue', 'lastOrderAt']).filter(function (row) {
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

/** Inside the lock. Sets the request of a quote when its status is one of `from`. Gives a text or ''. */
function setRequest_(ref, from, to) {
  const tab = openTab_('Requests');
  const find = function () {
    return readRows_(tab, ['status', 'orderRef']).filter(function (row) {
      return row.orderRef === ref;
    });
  };
  const mine = find();
  if (mine.length > 1) return ref + ' is in two rows of Requests: set their status by hand.';
  if (mine.length === 0 || mine[0].status === to || from.indexOf(mine[0].status) === -1) return '';
  setCells_(tab, mine[0].row, { status: to });
  SpreadsheetApp.flush();
  const now = find();
  if (now.length === 1 && now[0].status === to) return '';
  return (
    'Requests was sorted or changed at that moment, and another request may now say ' + to + '. Look in File, Version history, ' +
    'put back its status, and set the request of ' + ref + ' to ' + to + ' by hand.'
  );
}
