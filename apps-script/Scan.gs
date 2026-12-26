/**
 * The job of each night (LLD-06 section 7): looks for rows that cannot be right (R-08), clears old rows
 * of the Log, and makes the weekly backup. It repairs nothing. The email holds references and fixed words (R-28).
 */

var SCAN_AGAIN_DAYS_ = 7; // the same list comes again after this many days

function nightlyJob() {
  const startedAt = Date.now();
  const words = [];
  runSteps_(words, {
    COUNTS_FAILED: keepSkipped_,
    SCAN_FAILED: function () {
      const lists = inLock_(NUMBERS_.lockWaitSeconds * 1000, findProblems_);
      if (!lists) stop_(serverError_(true), 'LOCK');
      mailProblems_(lists);
    },
    LOG_FAILED: function () {
      const isDone = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
        deleteOldLogRows_(startedAt - NUMBERS_.logKeepDays * 24 * 60 * 60 * 1000);
        return true;
      });
      if (!isDone) stop_(serverError_(true), 'LOCK');
    },
    BACKUP_FAILED: backUpWeekly_, // last: with a large Sheet it takes the longest
  });
  endJob_('nightlyJob', startedAt, words);
}

/**
 * One email for a list, and none for the same list on the next nights. It comes again when anything in it
 * changes, or after a week. SCAN_SEEN moves only after the email went out.
 */
function mailProblems_(lists) {
  const to = prop_('OWNER_EMAIL').trim();
  const seen = prop_('SCAN_SEEN').split(' ');
  if (lists.length === 0) {
    if (seen[0] !== '') setProps_({ SCAN_SEEN: '' });
    return;
  }
  if (to === '') return;
  const today = indiaDay_(Date.now());
  const print = hash_(JSON.stringify(lists));
  const days = (Date.parse(today) - Date.parse(seen[1])) / (24 * 60 * 60 * 1000);
  if (seen[0] === print && days >= 0 && days < SCAN_AGAIN_DAYS_) return;
  sendLists_(to, 'Tantu Kala, rows to put right in the Sheet', lists);
  setProps_({ SCAN_SEEN: print + ' ' + today });
}

/** Inside the lock, so that no order is half saved while the tabs are read. */
function findProblems_() {
  const now = Date.now();
  const orders = readRows_(openTab_('Orders'), [
    'ref', 'key', 'createdAt', 'channel', 'itemsSubtotal', 'discount', 'delivery', 'wrapFee', 'total', 'status', 'statusAt', 'claimedAt', 'paidAt',
    'paymentRef', 'shippedAt', 'deliveredAt', 'quoteValidUntil',
  ]).filter(function (row) {
    return row.ref !== '' || row.status !== '' || row.total !== '';
  });
  const items = groupItems_();
  const refs = {};
  const payments = {};
  const keys = {};
  const siteTimes = {}; // createdAt of the orders from the site: no two are the same to the millisecond
  orders.forEach(function (row) {
    refs[row.ref] = (own_(refs, row.ref) || 0) + 1;
    if (row.key !== '') keys[row.key] = (own_(keys, row.key) || 0) + 1;
    if (row.key !== '' && isDate_(row.createdAt)) siteTimes[row.createdAt.getTime()] = true;
    paymentKeys_(row.paymentRef).forEach(function (key) {
      payments[key] = (own_(payments, key) || 0) + 1;
    });
  });
  const list = function (title, test) {
    return { title: title, lines: orders.filter(test).map(safeRef_) };
  };
  const hasRef = function (row) {
    return row.ref !== '';
  };

  return [
    list('A status that is not on the list. Choose the right one', function (row) {
      return STATUSES_.Orders.indexOf(row.status) === -1;
    }),
    list('No reference. Put it back from File, Version history', function (row) {
      return !hasRef(row);
    }),
    list('A reference that is in two rows. Give the copy another ref', function (row) {
      return hasRef(row) && refs[row.ref] > 1;
    }),
    list('No total, or a total that is not a whole number. Put it back from File, Version history', function (row) {
      return !isWhole_(row.total, 0);
    }),
    list('A total that is not itemsSubtotal less discount, plus delivery and wrapFee. Put the amounts back from File, Version history', function (row) {
      return isWhole_(row.total, 0) && !addsUp_(row);
    }),
    list('itemsSubtotal is not the sum of its rows in OrderItems. Put the amounts back from File, Version history', function (row) {
      const mine = own_(items, row.ref);
      return hasRef(row) && mine !== undefined && mine.sum !== row.itemsSubtotal;
    }),
    list('An order without rows in OrderItems. Put them back from File, Version history, or type them', function (row) {
      return hasRef(row) && !own_(items, row.ref);
    }),
    {
      title: 'Rows in OrderItems without an order: it broke off while it was saved, or its row was deleted. Delete these rows in OrderItems',
      lines: Object.keys(items)
        .filter(function (ref) {
          return !own_(refs, ref);
        })
        .map(function (ref) {
          return safeRef_(items[ref]).replace('the order in row', 'OrderItems, row');
        }),
    },
    list('Paid without a payment number. Choose Mark paid', function (row) {
      return PAID_STATUSES_.indexOf(row.status) !== -1 && row.paymentRef === '' && row.channel !== 'legacy';
    }),
    list(
      'Cancelled after it was paid, without a payment number. If the money came, choose Mark paid, then set it back to Cancelled: so the payment stays used. ' +
        'It never came: set the status to Paid, choose Undo Mark paid, then set it back to Cancelled',
      function (row) {
        return row.status === 'Cancelled' && row.paidAt !== '' && row.paymentRef === '' && row.channel !== 'legacy';
      },
    ),
    // Cancelled with its number is a refund, and right so.
    list(
      'A payment number on an order that is not paid. If it is paid, choose Mark paid and type the same number. If you sent the money back, set it to Cancelled. ' +
        'Only if the number was noted by mistake, set it to Paid, choose Undo Mark paid, then set back the status it had',
      function (row) {
        return isUnpaidWithNumber_(row) && row.status !== 'Cancelled';
      },
    ),
    list('One payment number on two orders. Look in your UPI app which one it paid, also when you sent it back. Set the other one to Paid, choose Undo Mark paid, and Mark paid if it has a payment of its own. Then set back the status it had', function (row) {
      return paymentKeys_(row.paymentRef).some(function (key) {
        return payments[key] > 1;
      });
    }),
    list('Never closes by itself: statusAt or quoteValidUntil cannot be right. Type them like 2026-01-31 09:30 and 2026-01-31', function (row) {
      if (row.status !== 'Placed') return false;
      if (row.quoteValidUntil !== '') return dayOf_(row.quoteValidUntil) === null;
      return !isDate_(row.statusAt) || row.statusAt > now + 24 * 60 * 60 * 1000;
    }),
    list('A time that cannot be read, in createdAt, claimedAt, paidAt, shippedAt or deliveredAt. Type it like 2026-01-31 09:30', function (row) {
      const isBad = function (time) {
        return time !== '' && !isDate_(time);
      };
      return !isDate_(row.createdAt) || [row.claimedAt, row.paidAt, row.shippedAt, row.deliveredAt].some(isBad);
    }),
    list('A copied row that still has the times of the other order. Type createdAt, empty the status, then choose it again', function (row) {
      const isOpen = row.status === 'Placed' || row.status === 'Payment claimed';
      return isOpen && row.key === '' && isDate_(row.createdAt) && own_(siteTimes, row.createdAt.getTime()) === true;
    }),
    list('One "key" in two rows of Orders. One is a copied row: empty "key" in the copy', function (row) {
      return row.key !== '' && keys[row.key] > 1;
    }),
    { title: 'A request with a status that is not on the list. Choose the right one', lines: badRequests_() },
    { title: 'A photo that was not saved. Ask the customer to send it on WhatsApp', lines: lostPhotos_(now) },
    { title: 'The row "couriers" in Settings has a mistake, so only India Post is offered. See Mark shipped in the README', lines: readCouriers_().isBad ? ['Settings'] : [] },
  ].filter(function (found) {
    return found.lines.length > 0;
  });
}

/** { ref: { ref, row, sum } } of OrderItems. sum is null when one of the amounts is no amount. */
function groupItems_() {
  const items = {};
  readRows_(openTab_('OrderItems'), ['ref', 'lineTotal']).forEach(function (row) {
    if (row.ref === '') return;
    const mine = own_(items, row.ref) || { ref: row.ref, row: row.row, sum: 0 };
    mine.sum = mine.sum !== null && isWhole_(row.lineTotal, 0) ? mine.sum + row.lineTotal : null;
    items[row.ref] = mine;
  });
  return items;
}

function badRequests_() {
  return readRows_(openTab_('Requests'), ['id', 'status'])
    .filter(function (row) {
      return (row.id !== '' || row.status !== '') && STATUSES_.Requests.indexOf(row.status) === -1;
    })
    .map(function (row) {
      return matches_('requestId', String(row.id)) ? row.id : 'Requests, row ' + row.row;
    });
}

/**
 * A photo has its row first and its file a moment later. After an hour it will not come any more. Named for a week:
 * by then the owner has asked for it, and the row can stay.
 */
function lostPhotos_(now) {
  return readRows_(openTab_('Uploads'), ['id', 'index', 'createdAt', 'fileId'])
    .filter(function (row) {
      const hours = isDate_(row.createdAt) ? (now - row.createdAt) / (60 * 60 * 1000) : 0;
      return row.id !== '' && row.fileId === '' && hours >= NUMBERS_.uploadTokenHours && hours < 7 * 24;
    })
    .map(function (row) {
      const id = matches_('uploadId', String(row.id)) ? row.id : 'Uploads, row ' + row.row;
      return id + ', photo ' + (isWhole_(row.index, 0) ? row.index + 1 : '?');
    });
}
