/**
 * "Quote a request" (LLD-06 section 6): a custom or bulk request becomes an order at the price the owner types, with a
 * payment link. It is saved by the function that saves every order (Saving.gs), as an own price of Offsite.gs.
 * The key of such an order names its request. So an order is found again when the script stopped before the request knew
 * of it, and one request never has two open orders.
 */

var QUOTE_ = 'Quote a request';

/** Statuses of a request that can get a price. Expired: nobody paid the last one in time. */
var QUOTABLE_ = ['New', 'Quoted', 'Expired'];

var QUOTE_COLUMNS_ = [
  'key', 'ref', 'status', 'name', 'phone', 'address', 'pincode', 'city', 'state', 'channel', 'createdAt', 'itemsSubtotal', 'discount',
  'delivery', 'wrapFee', 'total', 'claimedAt', 'paymentRef', 'quoteValidUntil', 'ownerNotes',
];

var NUMBER_WORDS_ =
  'Type one in "id", in capital letters: RQ, the day and four signs, like RQ-260101-AAAA. The four signs are letters or digits, but not 0, 1, I or O, ' +
  'because they look alike. Then choose Quote a request again.';

function quoteRequest() {
  ownerTask_(QUOTE_, quoteARequest_);
}

function quoteARequest_(ui) {
  checkLinks_();
  const id = chosenRequest_(ui);
  if (id === null) return '';
  const seen = readQuote_(id);
  const channel = askQuoteChannel_(ui, seen);
  if (channel === null) return '';
  const price = askQuote_(ui, seen);
  if (price === null) return '';
  return saveQuote_(seen, channel, price);
}

/** Without a link there is no use in a quote, so this comes before she types anything. */
function checkLinks_() {
  try {
    payUrl_('');
  } catch (err) {
    if (!err || !err.tell) throw err;
    say_('Nothing was changed. ' + err.tell + ' Then choose Quote a request again.');
  }
}

/* ------------------------------ The request and its order ------------------------------ */

/** The number of the request in the one row that is selected in Requests, else the one she types. Or null. */
function chosenRequest_(ui) {
  const tab = openTab_('Requests');
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const range = sheet.getName() === 'Requests' ? sheet.getActiveRange() : null;
  const row = range && range.getNumRows() === 1 ? readRowAt_(tab, range.getRow())[0] : null;
  if (row && row.id !== '') return row.id;
  const isFilled = row && ['name', 'phone', 'description'].some(function (column) {
    return row[column] !== '';
  });
  if (isFilled) say_('Nothing was changed: the request in row ' + row.row + ' has no number. ' + NUMBER_WORDS_);
  const typed = ask_(ui, QUOTE_, 'No request is selected. Type its number from the column "id" in Requests, for example RQ-260101-AAAA.');
  return typed === null ? null : plainDigits_(typed).toUpperCase();
}

/**
 * What stands in the Sheet now, or a refusal: { request, order, isOpen, highest, customer, others, print }. order: the one
 * that counts for this request, else the last one, or null. isOpen: Placed or Expired, so it can be renewed or has to be
 * cancelled first. highest: the highest number that Orders shows for this request. print: changes when anything changes
 * that the windows show.
 */
function readQuote_(id) {
  const request = findRequest_(openTab_('Requests'), id);
  checkRequest_(request);
  const orders = readRows_(openTab_('Orders'), QUOTE_COLUMNS_);
  // By the number in the key: the tab can be sorted by anything.
  const mine = ordersOf_(orders, id).sort(function (a, b) {
    return quoteNumber_(a, id) - quoteNumber_(b, id);
  });
  checkCopies_(request, orders, mine);
  checkLinked_(request, orders, mine);
  let alive = mine.filter(function (row) {
    return row.status !== 'Cancelled';
  });
  // A refund counts only when nothing else does: it may be that of an order that was replaced.
  if (alive.length === 0) {
    alive = mine
      .filter(function (row) {
        return row.paymentRef !== '';
      })
      .slice(-1);
  }
  if (alive.length > 1) {
    say_(
      'Nothing was changed: ' + id + ' has more than one order that is not cancelled: ' + refsOf_(alive) +
        '. Look in your UPI app which one is paid. Set each one that does not count to Cancelled, then choose Quote a request again.',
    );
  }
  const order = alive[0] || mine[mine.length - 1] || null;
  if (order) checkSamePerson_(request, order);
  if (alive[0]) checkQuotable_(order, id);
  const customer = quoteCustomer_(request, order);
  const notes = [];
  orders.forEach(function (row) {
    notes.push(row.key, row.ownerNotes);
  });
  const highest = highestNumber_(notes, id);
  const shown = ['key', 'type', 'quantity', 'budget', 'neededBy', 'description', 'cart', 'status', 'orderRef'].map(function (column) {
    return request[column];
  });
  return {
    request: request,
    order: order,
    isOpen: alive.length === 1,
    highest: highest,
    keys: mine.map(function (row) {
      return row.key;
    }),
    customer: customer,
    others: orders.filter(function (row) {
      return mine.indexOf(row) === -1 && wholePhone_(row.phone) === customer.phone && row.status !== 'Cancelled' && row.status !== 'Expired';
    }),
    print: JSON.stringify([shown, customer, highest, order && Object.assign({}, order, { row: 0, ownerNotes: '' })]),
  };
}

/** How the key of each order starts that was made from this request. */
function quoteKey_(id) {
  return 'quote:' + id + ':';
}

/** The rows of Orders that were made from this request. */
function ordersOf_(orders, id) {
  return orders.filter(function (row) {
    return String(row.key).indexOf(quoteKey_(id)) === 0;
  });
}

function quoteNumber_(row, id) {
  return highestNumber_([row.key], id);
}

var LAST_NUMBER_ = 999999; // more digits are a slip of the hand, and no number

/** The highest number of a quote for this request in these cells: in a key, or in the reason of an own price. */
function highestNumber_(values, id) {
  const pattern = new RegExp('quote:' + id + ':([0-9]{1,6})(?![0-9])|(?<![0-9])quote ([0-9]{1,6}) for ' + id, 'g');
  let highest = 0;
  values.forEach(function (value) {
    if (typeof value !== 'string' || value.indexOf(id) === -1) return;
    Array.from(value.matchAll(pattern)).forEach(function (found) {
      highest = Math.max(highest, Number(found[1] || found[2]));
    });
  });
  return highest;
}

/**
 * The number after the highest one that was used and can still be seen: in Orders, or in a tab of the owner where she
 * moved rows, such as an archive. A row that comes back from there must not meet another one with its key. A tab that Google
 * does not let us read is left out.
 */
function nextNumber_(seen) {
  let highest = seen.highest;
  tabsWithCells_().forEach(function (sheet) {
    soft_(function () {
      if (own_(TABS_, sheet.getName())) return;
      allCells_(sheet).forEach(function (row) {
        highest = Math.max(highest, highestNumber_(row, seen.request.id));
      });
    });
  });
  let number = highest < LAST_NUMBER_ ? highest + 1 : 1;
  while (seen.keys.indexOf(quoteKey_(seen.request.id) + number) !== -1) number++;
  return number;
}

/** A row of Orders that was copied, and still has the key or the reference of the first one. */
function checkCopies_(request, orders, mine) {
  mine.forEach(function (row, i) {
    if (!matches_('orderRef', String(row.ref))) {
      say_(
        'Nothing was changed: row ' + row.row + ' of Orders was made from ' + request.id + ', but its "ref" is empty or cannot be right. ' +
          'Put it back from File, Version history, then choose Quote a request again.',
      );
    }
    const places = orders.filter(function (other) {
      return other.ref === row.ref;
    });
    if (places.length > 1) {
      say_(
        'Nothing was changed: ' + row.ref + ' is in two rows of Orders, ' + rowsOf_(places) + '. One is a copy. In the copy give "ref" another last letter, from A to H, and empty "key". ' +
          'Then choose Quote a request again.',
      );
    }
    const twin = mine[i + 1];
    if (!twin || twin.key !== row.key) return;
    say_('Nothing was changed: ' + twinWords_(row, twin, request) + ' Then choose Quote a request again.');
  });
}

function twinWords_(row, twin, request) {
  const first = [row, twin].filter(function (one) {
    return request && one.ref === request.orderRef;
  })[0];
  return (
    safeRef_(row) + ' and ' + safeRef_(twin) + ' have the same "key" in Orders, ' + rowsOf_([row, twin]) + '. One is a copied row. Empty "key" in the copy' +
    (first ? '. ' + first.ref + ' stands in orderRef of ' + request.id + ', so the copy is the other one.' : '.')
  );
}

/**
 * An order that is found only by the number of the request can be that of another one with the same number. After a run
 * that stopped half way the phones are the same.
 */
function checkSamePerson_(request, order) {
  if (request.orderRef !== '' || wholePhone_(request.phone) === wholePhone_(order.phone)) return;
  say_(
    'Nothing was changed: ' + order.ref + ' was made from the number ' + request.id + ', but "orderRef" of this request is empty, and the phones are not the same. ' +
      'Compare name and phone in both rows. The same customer? Type ' + order.ref + ' in "orderRef" of this request. Another customer? Then this request needs a number of its own: ' +
      'give "id" another last letter, from A to H. Then choose Quote a request again.',
  );
}

function rowsOf_(rows) {
  return (
    'rows ' +
    rows
      .map(function (row) {
        return row.row;
      })
      .join(' and ')
  );
}

/** The request that this order was made from, or ''. */
function quotedIn_(row) {
  const id = String(row.key).indexOf('quote:') === 0 ? String(row.key).split(':')[1] : '';
  return matches_('requestId', id) ? id : '';
}

function refsOf_(rows) {
  return rows
    .map(function (row) {
      return safeRef_(row);
    })
    .join(', ');
}

function findRequest_(tab, id) {
  try {
    return findRow_(tab, 'id', id, '');
  } catch (err) {
    if (err && err.name === 'NO_REQUEST') say_('Nothing was changed: there is no request with this number in Requests. Click its row there, then choose Quote a request again.');
    if (err && err.name === 'REF_TWICE') {
      say_(
        'Nothing was changed: this number is in two rows of Requests. Is one of them a copy? Delete the copy. Are they two requests? Then one needs a new number in "id": ' +
          'give it another last letter, from A to H. If one of them has something in "orderRef", that one keeps its number. Then choose Quote a request again.',
      );
    }
    throw err;
  }
}

function checkRequest_(request) {
  if (!matches_('requestId', String(request.id))) {
    say_('Nothing was changed: the number of this request cannot be used. Put the right one in "id". ' + NUMBER_WORDS_);
  }
  if (QUOTABLE_.indexOf(request.status) !== -1) return;
  const steps = {
    Accepted: ', which means that its order is paid. Is it not paid? Set the request to Quoted, then choose Quote a request again.',
    Declined: '. Does the customer want it after all? Set the request to New, then choose Quote a request again.',
  };
  say_(
    'Nothing was changed: ' + request.id + ' is "' + request.status + '"' +
      (own_(steps, request.status) || ', and that status is not on the list. Choose the right one, then choose Quote a request again.'),
  );
}

/** An order that somebody noted by hand can belong to another customer, so it is never touched. */
function checkLinked_(request, orders, mine) {
  const has = function (rows) {
    return rows.some(function (row) {
      return row.ref === request.orderRef;
    });
  };
  if (request.orderRef === '' || has(mine)) return;
  const ref = safeRef_({ ref: request.orderRef });
  say_(
    has(orders)
      ? 'Nothing was changed: ' + ref + ' stands in orderRef of ' + request.id + ', but it was not made with Quote a request. ' +
          'Is it the order for this request? Then go on with that order. Otherwise empty orderRef, and choose Quote a request again.'
      : 'Nothing was changed: ' + ref + ' stands in orderRef of ' + request.id + ', but it is not in Orders. Was its row deleted by mistake? ' +
          'Put it back from File, Version history. Otherwise empty orderRef, and choose Quote a request again.',
  );
}

/** Only an order that nobody paid gets a new price. */
function checkQuotable_(order, id) {
  const is = 'Nothing was changed: ' + safeRef_(order) + ', the order of ' + id + ', is "' + order.status + '"';
  if (STATUSES_.Orders.indexOf(order.status) === -1) say_(is + ', and that status is not on the list. Choose the right one, then choose Quote a request again.');
  if (PAID_STATUSES_.indexOf(order.status) !== -1) {
    say_(is + ', so it is paid and its price stays. Set the request to Accepted if it is not. For something more, choose Log off-site order.');
  }
  if (order.paymentRef !== '') {
    say_(is + ', and a payment is noted in paymentRef. Look at that payment first, see Mark paid in the README. You sent it back, and the customer orders again? Choose Log off-site order.');
  }
  if (order.status === 'Payment claimed') {
    say_(is + ': the customer says it is paid. Look in your UPI app, then choose Mark paid. No money there? Set the order to Placed, then choose Quote a request again.');
  }
}

/** Who gets it. The order comes first: the owner corrects phone and address there. */
function quoteCustomer_(request, order) {
  const last = order || {};
  const phone = wholePhone_(last.phone || '') || wholePhone_(request.phone);
  if (phone === '') {
    say_('Nothing was changed: ' + request.id + ' has no phone, or not exactly one Indian mobile number. Type it in "phone" in Requests, then choose Quote a request again.');
  }
  const place = last.address ? last : request;
  return { name: String(last.name || request.name), phone: phone, address: place.address, pincode: String(place.pincode), city: place.city, state: place.state };
}

/* ------------------------------ The questions ------------------------------ */

/** What stands in `channel`. A request of the site came through the site; one she wrote down herself has no key. */
function askQuoteChannel_(ui, seen) {
  if (seen.order) return seen.order.channel;
  if (seen.request.key !== '') return 'website';
  const names = CHANNELS_.map(function (channel) {
    return channel[1];
  });
  const got = askNumber_(ui, seen.request.id + ': where does this request come from? Type its number. Empty means 1.', names, QUOTE_);
  return got && CHANNELS_[got.value][0];
}

/** { goods, delivery } after she said yes to everything, or null. */
function askQuote_(ui, seen) {
  const max = ACTIONS_['order.create'].fields['clientTotals.total'].max;
  const last = seen.order;
  const isAmount = last && isWhole_(last.itemsSubtotal, 1, max - 1) && isWhole_(last.delivery, 0, max - last.itemsSubtotal);
  let [goods, delivery] = isAmount ? [last.itemsSubtotal, last.delivery] : [];
  for (;;) {
    const first = askMoney_(ui, QUOTE_, requestWords_(seen) + '\n\nPrice of all pieces together in \u20b9, without delivery.', 1, max - 1, goods);
    if (!first) return null;
    goods = first.value;
    const usual = delivery !== undefined && delivery <= max - goods ? delivery : undefined;
    const second = askMoney_(ui, QUOTE_, 'Pieces: \u20b9' + goods + '\n\nDelivery in \u20b9. Type 0 for none.', 0, max - goods, usual);
    if (!second) return null;
    delivery = second.value;
    const price = { goods: goods, delivery: delivery };
    const answer = ui.alert(QUOTE_, quoteWords_(seen, price), ui.ButtonSet.YES_NO);
    if (answer === ui.Button.YES) return price;
    if (answer !== ui.Button.NO) return null;
  }
}

/** Text of a customer on one line, so that it cannot look like a line of ours. */
function short_(value, max) {
  const signs = Array.from(oneLine_(String(value).replace(/\n/g, '; ')));
  return signs.length > max ? signs.slice(0, max - 1).join('') + '\u2026' : signs.join('');
}

function requestWords_(seen) {
  const { request, order } = seen;
  const pieces = piecesAsked_(request);
  const lines = [
    'Request: ' + request.id + ', ' + short_(request.type, 10),
    'Customer: ' + (short_(seen.customer.name, 60) || 'no name'),
    'Wants: ' + (short_(request.description, 300) || 'no text'),
    request.cart === '' ? '' : 'Bag: ' + short_(request.cart, 300),
    'Pieces: ' + pieces.count + (pieces.isKnown ? '' : ' (no number in "quantity", so it counts as 1)'),
    request.budget === '' ? '' : 'Budget: ' + short_(request.budget, 60),
    request.neededBy === '' ? '' : 'Needed by: ' + (dayOf_(request.neededBy) || short_(request.neededBy, 20)),
    isWhole_(request.photoCount, 1) ? 'With photos: the link is in "photosFolderUrl" in its row' : '',
  ].filter(Boolean);
  if (order) {
    lines.push(
      '',
      'It has the order ' + safeRef_(order) + ' already, \u20b9' + order.total + ', "' + order.status + '".' +
        (isDate_(order.claimedAt) ? ' The customer said on ' + timeWords_(order.claimedAt) + ' that it is paid.' : ''),
      'Look in your UPI app first. Is the money there? Then close this window and choose Mark paid for that order.',
    );
  }
  return lines.join('\n');
}

/** How many pieces she makes, for the numbers of the shop. The price is for all of them. */
function piecesAsked_(request) {
  const typed = plainDigits_(request.quantity).trim();
  const count = /^[0-9]{1,6}$/.test(typed) ? Number(typed) : 0;
  return count > 0 ? { count: count, isKnown: true } : { count: 1, isKnown: false };
}

/**
 * Does the order keep its row and its link? Only with the same price, and when its row still adds up (R-08). An order
 * that she cancelled gets a new one: the customer may know that the old one is over.
 */
function isRenewed_(seen, price) {
  if (!seen.isOpen) return false;
  const { goods, delivery } = price;
  const state = payState_(Object.assign({}, seen.order, { status: 'Placed', quoteValidUntil: indiaDay_(Date.now()) }));
  return seen.order.itemsSubtotal === goods && seen.order.delivery === delivery && state.amount === goods + delivery;
}

function lastQuoteDay_(now) {
  return indiaDay_(now + NUMBERS_.quoteDays * 24 * 60 * 60 * 1000);
}

/** The last window before it is saved. */
function quoteWords_(seen, price) {
  const { request, order, customer } = seen;
  const total = price.goods + price.delivery;
  const day = lastQuoteDay_(Date.now());
  const isRenewed = isRenewed_(seen, price);
  const other = seen.others.filter(function (row) {
    return isDate_(row.createdAt) && Date.now() - row.createdAt < 24 * 60 * 60 * 1000;
  });
  let what = 'An order of \u20b9' + total + ' is written in Orders, and ' + request.id + ' becomes Quoted.';
  if (isRenewed) what = order.ref + ' keeps its price and its link, and can be paid until the last day above.';
  else if (seen.isOpen) {
    what =
      safeRef_(order) + ' becomes Cancelled, and its link shows no amount any more. A new order of \u20b9' + total +
      ' is written, with a new link. Send that one to the customer.';
  }
  return [
    'Request: ' + request.id,
    'Customer: ' + (short_(customer.name, 60) || 'no name') + ', ' + customer.phone,
    'Send to: ' + (customer.address === '' ? 'no address yet, you type it in the order later' : short_(customer.address, 300) + ', ' + short_(customer.pincode, 10)),
    'Pieces (' + piecesAsked_(request).count + '): \u20b9' + price.goods,
    'Delivery: \u20b9' + price.delivery,
    'TOTAL: \u20b9' + total,
    'Last day to pay: ' + day,
    '',
    other.length === 0 ? '' : 'This phone also has an order from the last 24 hours: ' + refsOf_(other) + '. Is it the same wish? Then close this window.\n',
    'With Yes: ' + what + (isRenewed ? '' : ' The total cannot be changed after that.'),
    'Nothing is sent to the customer. You get a text with the link to copy.',
    '',
    'Yes saves it. No goes back to the price.',
  ]
    .filter(function (line, i, all) {
      return line !== '' || all[i - 1] !== '';
    })
    .join('\n');
}

/* ------------------------------ Saving ------------------------------ */

/**
 * All in one hold of the lock, and in this order: the old order is closed, the new one is saved, the request learns of
 * it. Wherever it stops, at most one order is open, and the same menu item once more finds it by its key.
 */
function saveQuote_(seen, channel, price) {
  const id = seen.request.id;
  const now = new Date();
  const isRenewed = isRenewed_(seen, price);
  const work = isRenewed ? null : quoteWork_(seen, channel, price, now);
  const [orders, requests] = [openTab_('Orders'), openTab_('Requests')];
  const day = lastQuoteDay_(now.getTime());
  let isWriting = false;
  let row;
  try {
    row = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
      checkColumns_(orders);
      checkColumns_(requests);
      if (readQuote_(id).print !== seen.print) say_('Nothing was changed: the request or its order changed while this window was open. Choose Quote a request again.');
      isWriting = true;
      let order;
      if (isRenewed) {
        order = setQuoteCells_(orders, 'ref', seen.order.ref, function (old) {
          const status = old.status === 'Placed' ? {} : { status: 'Placed', statusAt: now };
          return cellsBetween_(old, 'status', 'quoteValidUntil', Object.assign(status, { quoteValidUntil: day }));
        });
      } else {
        if (seen.isOpen) {
          setQuoteCells_(orders, 'ref', seen.order.ref, function () {
            return { status: 'Cancelled', statusAt: now };
          });
        }
        order = saveNew_(work, { after: [], kind: 'other', error: '' });
      }
      setQuoteCells_(requests, 'id', id, function () {
        return { status: 'Quoted', quotedValue: price.goods + price.delivery, quoteValidUntil: day, orderRef: order.ref };
      });
      return order;
    });
  } catch (err) {
    if (!isWriting || (err && err.tell)) throw err;
    say_('Google did not answer, so it is not sure whether everything was saved. Choose Quote a request once more for ' + id + ': it goes on from there, and never makes two open orders.');
  }
  if (!row) stop_(serverError_(true), 'LOCK');
  return savedQuoteWords_(seen, row, isRenewed);
}

/** The work for saveNew_: that of an own price in Log off-site order, with the key and the place of the request. */
function quoteWork_(seen, channel, price, now) {
  const { request, customer } = seen;
  const number = nextNumber_(seen);
  const text = short_([request.description, request.cart].filter(Boolean).join('\n'), 200) || 'Quote for ' + request.id;
  const draft = {
    key: quoteKey_(request.id) + number,
    channel: [channel],
    lines: [],
    other: { text: text, pieces: piecesAsked_(request).count },
    own: { goods: price.goods, delivery: price.delivery, reason: 'quote ' + number + ' for ' + request.id + (seen.isOpen ? ', in place of ' + safeRef_(seen.order) : '') },
    extras: {},
  };
  Object.assign(draft, { name: customer.name, phone: customer.phone, address: customer.address, pincode: customer.pincode });
  const run = { after: [], kind: 'other', error: '' };
  const work = draftWork_(draft, priceDraft_(draft, run), run, now);
  const rowOf = work.row;
  work.row = function (ref) {
    return Object.assign(rowOf(ref), { city: customer.city, state: customer.state });
  };
  work.prepare();
  return work;
}

/** Inside the lock. Changes cells of the row with this reference, and looks whether that row got them. */
function setQuoteCells_(tab, column, ref, decide) {
  const row = findRow_(tab, column, ref, '');
  const cells = decide(row);
  setCells_(tab, row.row, cells);
  SpreadsheetApp.flush();
  let now = null;
  try {
    now = findRow_(tab, column, ref, '');
  } catch (err) {
    // The row is gone: then another one was written. Any other error: only this look failed.
    if (!err || ['NO_ORDER', 'NO_REQUEST'].indexOf(err.name) === -1) throw err;
  }
  if (now && holds_(now, cells)) return now;
  return say_(
    tab.name + ' was sorted or changed at that moment, and another row may have got what belongs to ' + ref + '. Look in File, Version history, ' +
      'and put back these cells of that row: ' + Object.keys(cells).join(', ') + '. Then choose Quote a request again.',
  );
}

/** The last text: what was done, what is still missing, and the message for the customer. */
function savedQuoteWords_(seen, saved, isRenewed) {
  const row = soft_(function () {
    SpreadsheetApp.flush();
    return findOrder_(openTab_('Orders'), saved.ref, '');
  }, saved);
  const day = row.quoteValidUntil === '' ? '' : ' until ' + dayOf_(row.quoteValidUntil);
  let text = isRenewed ? row.ref + ' stays at \u20b9' + row.total + ' and can be paid' + day + '. The link is the same as before.' : row.ref + ' is saved, \u20b9' + row.total + '. It can be paid' + day + '.';
  if (!isRenewed && seen.isOpen) text += ' ' + safeRef_(seen.order) + ' is cancelled, so its old link shows no amount any more.';
  if (row.address === '') text += '\n\nThere is no address yet. Ask the customer, and type address and pincode in the row of ' + row.ref + ' in Orders.';
  try {
    const state = payState_(row);
    text += state.amount ? paymentMessage_(row) : '\n\nNo link was made: ' + noLinkWords_(row, state.code);
  } catch (err) {
    text += '\n\n' + ((err && err.tell) || 'The payment link could not be made just now: choose Make payment link for it.');
  }
  return text;
}

/* ------------------------------ The other orders of the same request ------------------------------ */

/**
 * For Mark paid: is another order of the same request paid too, or still open, or does the request not learn by itself that it is paid,
 * because it names the other one? Gives { before, after } for the windows, both '' when there is nothing to do.
 */
function siblingWords_(order) {
  const id = quotedIn_(order);
  if (id === '') return { before: '', after: '' };
  const mine = ordersOf_(readRows_(openTab_('Orders'), ['ref', 'key', 'phone', 'total', 'status']), id);
  const requests = readRows_(openTab_('Requests'), ['id', 'phone', 'status', 'orderRef']).filter(function (row) {
    return row.id === id;
  });
  const request = requests.length === 1 ? requests[0] : null; // two with one number: which one is meant?
  // With a copied row it cannot be known whose order each one is, so nothing is said about cancelling (R-08).
  for (let i = 0; i < mine.length; i++) {
    const twin = mine.slice(i + 1).filter(function (row) {
      return row.key === mine[i].key;
    })[0];
    if (!twin) continue;
    const words = '\n\n' + twinWords_(mine[i], twin, request);
    return { before: words, after: words + ' Then choose Mark paid once more for ' + order.ref + ': it says whether there is more to do.' };
  }
  const twice = paidTwice_(order, mine);
  const open = mine.filter(function (row) {
    return row.ref !== order.ref && (row.status === 'Placed' || row.status === 'Payment claimed');
  });
  const steps = [];
  if (open.length > 0) steps.push('set ' + refsOf_(open) + ' to Cancelled');
  const isBehind = request !== null && request.status !== 'Accepted' && request.orderRef !== order.ref;
  if (isBehind) steps.push('set ' + id + ' in Requests to Accepted');
  if (steps.length === 0) return { before: twice, after: twice };
  // The first row of the copy can be gone. Then only the phones show that this may be somebody else.
  const isApart = open.concat(isBehind ? [request] : []).some(function (row) {
    return wholePhone_(row.phone) !== wholePhone_(order.phone);
  });
  if (isApart) {
    const apart =
      '\n\nThe "key" of ' + order.ref + ' says that it was made from ' + id + (open.length > 0 ? ', like ' + refsOf_(open) : '') + ', but the phones are not the same. Compare name and phone in these rows. ' +
      'Another customer? Then ' + order.ref + ' is a copied row: empty its "key", and leave the others as they are. The same customer? Then ' + steps.join(', and ') + '.';
    return { before: twice + apart, after: twice + apart };
  }
  const isClaimed = open.some(function (row) {
    return row.status === 'Payment claimed';
  });
  const what =
    '\n\nThis order was made from ' + id + '.' + (open.length > 0 ? ' For the same request ' + refsOf_(open) + ' is open too.' : '') +
    (isClaimed ? ' The customer says that one is paid as well. Is the money there twice? Then choose Mark paid for it too, before you cancel it, and send that money back.' : '');
  const end = steps.join(', and ') + (open.length > 0 ? '. Otherwise the customer is asked to pay again.' : '.');
  return { before: twice + what + ' When this payment is saved, ' + end, after: twice + what + ' Now ' + end };
}

/** The customer paid the replaced quote and the new one. '' when no other order of the request is paid. */
function paidTwice_(order, mine) {
  return mine
    .filter(function (row) {
      return row.ref !== order.ref && PAID_STATUSES_.indexOf(row.status) !== -1;
    })
    .map(function (row) {
      const other = '\n\nAnother order of this request is already paid: ' + safeRef_(row) + ', \u20b9' + row.total + '. ';
      return wholePhone_(row.phone) === wholePhone_(order.phone)
        ? other + 'One of the two payments probably has to go back.'
        : other + 'But the phones are not the same, so it can be of somebody else. Compare name and phone in the two rows before you send money back.';
    })
    .join('');
}
