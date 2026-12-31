/**
 * The job of each morning (LLD-06 section 7): closes unpaid orders, then sends the owner one email with what
 * needs her. The email holds references, amounts and fixed words, and nothing that a customer typed (R-28).
 */

var AT_ONCE_ = 10; // rows for each hold of the lock, so that a customer waits a few seconds at most
var EXPIRE_MINUTES_ = 3; // of the 6 that Google gives a run
var CUSTOMERS_MINUTES_ = 4; // both counted from the start; the rest is for the email
var SAVE_MINUTES_ = 10; // an order is in the Sheet at the latest this long after its createdAt
var LIST_MAX_ = 30; // lines of a list that comes again the next day; the others are never cut
var MAIL_MAX_ = 60000; // signs of one email: at most 180 KB, and Google takes 200

function dailyJob() {
  const startedAt = Date.now();
  const words = [];
  const notes = [];
  let gone = []; // lines about orders that a backup has and the Sheet not
  runSteps_(words, {
    EXPIRE_FAILED: function () {
      expireOrders_(startedAt, words, notes);
    },
    REQUESTS_FAILED: function () {
      expireRequests_(words, notes);
    },
    CUSTOMERS_FAILED: function () {
      uncountOrders_(startedAt, words, notes);
    },
    OLD_CODE_FAILED: function () {
      if (!hasOldCode_()) return;
      words.push('OLD_CODE');
      notes.push('This copy has an old Code.gs again, which can take orders of the old shop too. ' + NEW_CODE_);
    },
    ORDERS_NOT_COUNTED: function () {
      try {
        gone = fewerOrdersLines_();
      } catch (err) {
        notes.push('It could not be seen whether orders are gone. ' + ((err && err.tell) || 'Google did not answer. The next morning looks again.'));
        throw err;
      }
    },
    DIGEST_FAILED: function () {
      sendDigest_(notes, gone);
    },
  });
  endJob_('dailyJob', startedAt, words);
}

/** Runs each step, also after one that fails. `words` gets its name, and SETUP or LOCK when that is the reason. */
function runSteps_(words, steps) {
  Object.keys(steps).forEach(function (name) {
    try {
      steps[name]();
    } catch (err) {
      words.push(name);
      if (err && err.reply && words.indexOf(err.name) === -1) words.push(err.name);
    }
  });
}

/** One Log row for each run. After a fault the run ends as failed, and Google writes to its owner. */
function endJob_(name, startedAt, words) {
  soft_(function () {
    const code = words.length > 0 ? 'SERVER' : 'OK';
    appendLogRow_({ time: new Date(startedAt), action: name, code: code, ms: Date.now() - startedAt, error: words.join(' ') });
  });
  if (words.length > 0) throw new Error(name + ' did not do everything: ' + words.join(' ') + '. See the README.');
}

/* ------------------------------ Expiry ------------------------------ */

/**
 * The one rule (LLD-06 section 4). Only Placed orders, never one with a payment, or whose time cannot be read. Orders of
 * the old shop stay open: their status may be behind, and many would be closed in one night.
 */
function expires_(row, now) {
  if (row.channel === 'legacy') return false;
  if (row.status !== 'Placed' || row.paymentRef !== '') return false;
  if (row.quoteValidUntil !== '') {
    const lastDay = dayOf_(row.quoteValidUntil);
    return lastDay !== null && indiaDay_(now) > lastDay;
  }
  return isDate_(row.statusAt) && now - row.statusAt > NUMBERS_.expireOrderHours * 60 * 60 * 1000;
}

/** A day as YYYY-MM-DD from text, or from the date that Sheets made of it. Else null. */
function dayOf_(value) {
  if (isDate_(value)) return indiaDay_(value);
  return isRealDay_(value) ? value : null;
}

function expireOrders_(startedAt, words, notes) {
  const tab = openTab_('Orders');
  const tried = {};
  const isDone = inTurns_(startedAt + EXPIRE_MINUTES_ * 60 * 1000, function () {
    return expireSome_(tab, tried, words, notes);
  });
  if (!isDone) words.push('EXPIRE_NOT_ALL'); // the rest is closed tomorrow
}

/** Takes the lock again and again until step gives false: then all is done. Gives false when time or lock ran out. */
function inTurns_(until, step) {
  for (let busy = 0; Date.now() < until; ) {
    const isMore = inLock_(NUMBERS_.lockWaitSeconds * 1000, step);
    if (isMore === false) return true;
    if (isMore === null && ++busy === 3) return false;
  }
  return false;
}

/** Inside the lock: closes the next few orders. False when none is left. */
function expireSome_(tab, tried, words, notes) {
  checkColumns_(tab);
  const columns = ['ref', 'channel', 'status', 'statusAt', 'paymentRef', 'quoteValidUntil'];
  const due = readRows_(tab, columns)
    .filter(function (row) {
      return row.ref !== '' && !own_(tried, row.ref) && expires_(row, new Date());
    })
    .slice(0, AT_ONCE_);
  if (due.length === 0) return false;

  const written = {};
  let fault = null;
  try {
    due.forEach(function (place) {
      SpreadsheetApp.flush();
      const row = readRowAt_(tab, place.row)[0];
      const now = new Date();
      if (!row || row.ref === '' || !expires_(row, now) || own_(tried, row.ref)) return; // moved: the next round finds it
      tried[row.ref] = true;
      written[row.ref] = true;
      setCells_(tab, row.row, { status: 'Expired', statusAt: now });
    });
  } catch (err) {
    fault = err; // some may be written all the same, so look first
  }

  // The lock does not hold back the owner's hand: did each of them get it?
  SpreadsheetApp.flush();
  const after = readRows_(tab, columns);
  Object.keys(written).forEach(function (ref) {
    const isClosed = after.some(function (row) {
      return row.ref === ref && !expires_(row, new Date());
    });
    if (isClosed) return;
    words.push('EXPIRE_MOVED');
    notes.push(
      safeRef_({ ref: ref }) + ' was not closed. If Orders was sorted or a row deleted at that moment, another order may say Expired now. ' +
        'Look in File, Version history, and put back status and statusAt of that order.',
    );
  });
  if (fault) throw fault;
  return true;
}

/**
 * The request of each quote that is over, also of one that was closed on another day: then a fault came in between.
 * Expired: nobody paid in time. Cancelled by hand: Declined, unless another order of this request still counts.
 * A request that is not Quoted any more stays as it is.
 */
function expireRequests_(words, notes) {
  const next = {};
  const isDone = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
    const quoted = readRows_(openTab_('Requests'), ['id', 'status', 'orderRef']).filter(function (row) {
      return row.status === 'Quoted' && row.orderRef !== '';
    });
    if (quoted.length === 0) return true;
    const orders = readRows_(openTab_('Orders'), ['ref', 'key', 'status']);
    orders.forEach(function (row) {
      if (row.status === 'Expired') next[row.ref] = 'Expired';
      if (row.status === 'Cancelled') next[row.ref] = 'Declined';
    });
    quoted.forEach(function (row) {
      const to = own_(next, row.orderRef);
      // A new price cancels the old order. When that run broke off, the request still has the old reference.
      const isAlive = to === 'Declined' && ordersOf_(orders, row.id).some(function (order) {
        return order.status !== 'Cancelled';
      });
      if (!to || isAlive) return;
      next[row.orderRef] = ''; // once
      const name = safeRef_({ ref: row.orderRef, row: row.row }).replace('the order in row', 'the order in Requests, row');
      const text = setRequest_(row.orderRef, ['Quoted'], to, name);
      if (!text) return;
      words.push('REQUEST_NOT_SET');
      notes.push(text);
    });
    return true;
  });
  if (!isDone) stop_(serverError_(true), 'LOCK');
}

/* ------------------------------ Digest ------------------------------ */

/**
 * One email a day, only when there is something in it. LAST_DIGEST moves after the email went out, so a day
 * without a run and an email that failed lose nothing: the next one starts where the last one ended.
 */
function sendDigest_(notes, gone) {
  const to = prop_('OWNER_EMAIL').trim();
  if (to === '') return;
  const now = Date.now();
  const last = lastDigest_(now);
  if (last.isToday) return; // set up from two Google accounts, or started twice
  SpreadsheetApp.flush();
  const orders = readRows_(openTab_('Orders'), [
    'ref', 'key', 'createdAt', 'channel', 'total', 'status', 'statusAt', 'claimedAt', 'paymentRef', 'quoteValidUntil', 'check', 'address',
  ]).filter(function (row) {
    return row.channel !== 'legacy'; // the old script wrote about them, and the window after bringing them in counts them
  });
  const requests = readRows_(openTab_('Requests'), ['id', 'key', 'type', 'createdAt', 'status', 'check']);
  const fromSite = requests.filter(function (row) {
    return row.key !== '';
  });
  // Only a count comes from Uploads. A fault in that tab may not hold back the orders; the nightly check names it.
  const uploads = soft_(function () {
    return readRows_(openTab_('Uploads'), ['createdAt']);
  }, []);
  const siteOrders = orders.filter(function (row) {
    return isFromSite_(row); // the ones that count for the limit, see orderWork_
  });
  const fullDays = fullDays_(siteOrders, 'order.day', 'orders', last.at, now).concat(
    fullDays_(fromSite, 'request.day', 'requests', last.at, now),
    fullDays_(uploads, 'photo.day', 'photos', last.at, now),
  );
  const lists = digestLists_(orders, requests, fullDays, readSkipped_(), notes, gone, last, now).filter(function (list) {
    return list.lines.length > 0;
  });
  if (lists.length === 0) return;
  sendLists_(to, 'Tantu Kala, daily list of ' + indiaDay_(now), lists);

  // An order can be saved some minutes after its createdAt, behind the back of this run. So the next email
  // looks again at the last minutes, and these are the ones it knows already.
  const named = orders.filter(function (row) {
    return isDate_(row.createdAt) && row.createdAt > now - SAVE_MINUTES_ * 60 * 1000 && matches_('orderRef', String(row.ref));
  });
  const refs = named
    .slice(0, 400) // a property holds 9 KB
    .map(function (row) {
      return row.ref;
    })
    .join(' ');
  setProps_({ LAST_DIGEST: new Date(now).toISOString(), LAST_DIGEST_REFS: refs, SKIPPED: '' });
}

/** { at, refs, isToday }. Without a time that can be right: the last week. */
function lastDigest_(now) {
  const at = Date.parse(prop_('LAST_DIGEST'));
  if (!(at <= now)) return { at: now - NUMBERS_.lateClaimDays * 24 * 60 * 60 * 1000, refs: [], isToday: false };
  return { at: at, refs: prop_('LAST_DIGEST_REFS').split(' '), isToday: indiaDay_(at) === indiaDay_(now) };
}

/** The days on which the row that reached the limit came after the last digest, one line for each. */
function fullDays_(rows, limit, word, since, now) {
  const count = LIMITS_[limit].count;
  const days = {};
  rows.forEach(function (row) {
    if (!isDate_(row.createdAt)) return;
    const day = indiaDay_(row.createdAt);
    days[day] = (days[day] || []).concat(row.createdAt.getTime());
  });
  return Object.keys(days)
    .sort()
    .filter(function (day) {
      const times = days[day].sort(function (a, b) {
        return a - b;
      });
      return times.length >= count && times[count - 1] > since && times[count - 1] <= now;
    })
    .map(function (day) {
      return day + ': ' + count + ' ' + word;
    });
}

function digestLists_(orders, requests, fullDays, skipped, notes, gone, last, now) {
  const hour = 60 * 60 * 1000;
  const today = indiaDay_(now);
  const soon = indiaDay_(now + NUMBERS_.remindQuoteDays * 24 * hour);
  const pick = function (test, line, order) {
    const rows = orders.filter(test);
    if (order) rows.sort(order);
    return rows.map(function (row) {
      return orderLine_(row) + line(row);
    });
  };
  // These lists are cut at the end, and anybody can press "I've paid": older claims may not hide the new ones. One
  // without a time was set by hand, so it is real and comes first.
  const newestClaim = function (a, b) {
    const time = function (row) {
      return isDate_(row.claimedAt) ? row.claimedAt.getTime() : Number.MAX_VALUE;
    };
    return time(b) - time(a);
  };
  const since = function (row) {
    return ', since ' + timeWords_(row.claimedAt);
  };
  const isOpen = function (row) {
    return row.status === 'Placed' && row.paymentRef === ''; // with a payment, the night names it
  };
  // The request of an order was declined by hand. Two requests with one number: which one is meant? Then neither.
  const isDeclined = function (row) {
    const id = quotedIn_(row);
    const mine = requests.filter(function (request) {
      return id !== '' && request.id === id;
    });
    return mine.length === 1 && mine[0].status === 'Declined';
  };
  const fresh = orders
    .filter(function (row) {
      return isDate_(row.createdAt) && row.createdAt > last.at - SAVE_MINUTES_ * 60 * 1000 && last.refs.indexOf(row.ref) === -1;
    })
    // Those to look at first come first: a long list is cut at the end.
    .sort(function (a, b) {
      return (a.check === '') - (b.check === '');
    });

  return [
    { title: 'Something went wrong this morning', lines: notes, isOnce: true },
    {
      title: 'Says they paid, but the order was closed. Look in your UPI app: found, then Mark paid, also when you will send it back (see Refund in the README); not found, then a WhatsApp message',
      lines: pick(function (row) {
        if ((row.status !== 'Expired' && row.status !== 'Cancelled') || !isDate_(row.claimedAt)) return false;
        if (isSettled_(row, now)) return false;
        return row.claimedAt > now - NUMBERS_.lateClaimDays * 24 * hour || row.claimedAt > last.at;
      }, function (row) {
        return since(row) + (row.paymentRef === '' ? '' : '. A payment is noted in its row already: if you sent it back, do not send it again');
      }, newestClaim),
    },
    {
      title: 'Payment claimed, not checked yet. Look in your UPI app, then Mark paid',
      lines: pick(function (row) {
        return row.status === 'Payment claimed';
      }, since, newestClaim),
    },
    {
      title: 'Declined, but the customer can still pay. In Orders set the order to Cancelled too, or in Requests set the request back to Quoted',
      lines: pick(function (row) {
        return (isOpen(row) || row.status === 'Payment claimed') && isDeclined(row);
      }, function (row) {
        return ', made from ' + quotedIn_(row) + (row.status === 'Placed' ? '' : '. The customer says it is paid: look in your UPI app before you cancel');
      }),
    },
    {
      // Only orders made from a request: the forms of the site let a customer leave it out. In one she wrote down herself it is empty on purpose.
      title: 'Paid, but there is no address. Ask the customer, and type address and pincode in the row in Orders',
      lines: pick(function (row) {
        return SHIPPABLE_.indexOf(row.status) !== -1 && quotedIn_(row) !== '' && noAddress_(row) !== '';
      }, function () {
        return '';
      }),
    },
    {
      title: 'New orders since the last list',
      lines: fresh.map(function (row) {
        return orderLine_(row) + checkWords_(row.check);
      }),
      isOnce: true,
    },
    {
      title: 'Not paid yet. Send the customer a WhatsApp reminder',
      lines: pick(
        function (row) {
          if (!isOpen(row) || row.quoteValidUntil !== '' || !isDate_(row.statusAt)) return false;
          const due = row.statusAt.getTime() + NUMBERS_.remindOrderHours * hour;
          return due <= now && due > last.at;
        },
        function (row) {
          return orderedWords_(row) + (row.statusAt - row.createdAt > hour ? ', open again since ' + timeWords_(row.statusAt) : '');
        },
      ),
      isOnce: true,
    },
    {
      title: 'Closed since the last list, because nobody paid',
      lines: pick(function (row) {
        if (row.status !== 'Expired' || row.paymentRef !== '' || !isDate_(row.statusAt) || row.statusAt <= last.at || row.statusAt > now) return false;
        return !isDate_(row.claimedAt) || isSettled_(row, now); // else it is in the first list
      }, orderedWords_),
      isOnce: true,
    },
    {
      title: 'Quotes that end soon and are not paid. Send the customer a reminder',
      lines: pick(
        function (row) {
          const lastDay = isOpen(row) && row.quoteValidUntil !== '' ? dayOf_(row.quoteValidUntil) : null;
          return lastDay !== null && lastDay >= today && lastDay <= soon && !isDeclined(row);
        },
        function (row) {
          return dayOf_(row.quoteValidUntil) === today ? ', today is its last day' : ', its last day is ' + dayOf_(row.quoteValidUntil);
        },
      ),
      isOnce: true,
    },
    {
      title: 'Requests without an answer',
      lines: requests
        .filter(function (row) {
          return row.status === 'New';
        })
        // The list is cut at the end, so many made-up ones must not push out a real one. no-email is no such mark.
        .sort(function (a, b) {
          const isMarked = function (row) {
            return row.check === 'phone' || row.check === 'many';
          };
          const time = function (row) {
            return isDate_(row.createdAt) ? row.createdAt.getTime() : 0;
          };
          return isMarked(a) - isMarked(b) || time(b) - time(a);
        })
        .map(function (row) {
          const type = matches_('requestType', String(row.type)) ? ', ' + row.type : '';
          const id = matches_('requestId', String(row.id)) ? row.id : 'row ' + row.row;
          return id + type + ', ' + timeWords_(row.createdAt) + checkWords_(row.check).replace('orders', 'requests').replace('order', 'request');
        }),
    },
    { title: 'No good backup of the Sheet in the last 8 days. Choose Back up now in the menu; if that fails, see Backup in the README', lines: backupLines_(now) },
    { title: 'Orders are gone, or there are fewer orders than a backup of the last days has. Did you delete them yourself? If not, see Backup in the README before you change anything', lines: gone },
    { title: 'The limit of a day was reached. Customers after that were asked to write on WhatsApp, so look there', lines: fullDays, isOnce: true },
    { title: 'Messages that were refused and got no row in Log. Many of them can mean an attack', lines: skippedLines_(skipped) },
  ];
}

/** Claimed first and closed later. A statusAt still to come is a slip and settles nothing. */
function isSettled_(row, now) {
  return isDate_(row.statusAt) && row.statusAt <= now && row.claimedAt < row.statusAt;
}

function orderedWords_(row) {
  return ', ordered ' + timeWords_(row.createdAt);
}

/** Reference, amount and status. Each of them only in the form the script gives it. */
function orderLine_(row) {
  const status = STATUSES_.Orders.indexOf(row.status) === -1 ? 'status not known' : row.status;
  return safeRef_(row) + ', ' + (isWhole_(row.total, 0) ? '\u20b9' + row.total : 'no right total') + ', ' + status;
}

/** A reference typed by hand can hold anything, so then the email says only where the row is. */
function safeRef_(row) {
  if (matches_('orderRef', String(row.ref))) return row.ref;
  return row.row ? 'the order in row ' + row.row : 'an order with a reference of your own';
}

function timeWords_(time) {
  return isDate_(time) ? Utilities.formatDate(time, 'Asia/Kolkata', 'yyyy-MM-dd HH:mm') : 'time not known';
}

function checkWords_(check) {
  if (check === '') return '';
  return '. Please check: ' + (own_(CHECK_WORDS_, check) || 'see "check" in its row.');
}

/**
 * Sends the lists as one email, or as a few when it would be too long for Google. A fault in one of them stops the
 * job, and all of it comes again the next day.
 */
function sendLists_(to, subject, lists) {
  const parts = [];
  let rest = listsText_(lists);
  while (rest.length > MAIL_MAX_) {
    const end = rest.lastIndexOf('\n', MAIL_MAX_);
    parts.push(rest.slice(0, end));
    rest = rest.slice(end + 1);
  }
  parts.push(rest);
  parts.forEach(function (text, i) {
    MailApp.sendEmail(to, subject + (parts.length > 1 ? ' (' + (i + 1) + ' of ' + parts.length + ')' : ''), text);
  });
}

/** The text of an email made of lists. One that comes again is cut after some lines, with a count of the rest. */
function listsText_(lists) {
  const link = soft_(function () {
    return SpreadsheetApp.getActiveSpreadsheet().getUrl();
  }, '');
  return lists
    .map(function (list) {
      const max = list.isOnce ? list.lines.length : LIST_MAX_;
      const lines = list.lines.slice(0, max).map(function (line) {
        return '- ' + line;
      });
      if (list.lines.length > max) lines.push('- and ' + (list.lines.length - max) + ' more, see the Sheet');
      return list.title + ' (' + list.lines.length + ')\n' + lines.join('\n');
    })
    .concat('Names, phones and addresses are in the Sheet' + (link ? ':\n' + link : '.'))
    .join('\n\n');
}

/* ------------------------------ Refused messages ------------------------------ */

/** Late in the evening the counts of the day go in a property: the cache forgets them at midnight. */
function keepSkipped_() {
  const days = readSkipped_();
  const today = {};
  ['legacy', 'spam', 'other'].forEach(function (kind) {
    const count = skippedToday_(kind);
    if (count > 0) today[kind] = count;
  });
  if (Object.keys(today).length === 0) return;
  days[indiaDay_(Date.now())] = today;
  const kept = {};
  Object.keys(days)
    .sort()
    .slice(-10)
    .forEach(function (day) {
      kept[day] = days[day];
    });
  setProps_({ SKIPPED: JSON.stringify(kept) });
}

function readSkipped_() {
  const days = soft_(function () {
    return JSON.parse(prop_('SKIPPED'));
  }, null);
  return isObject_(days) ? days : {};
}

function skippedLines_(days) {
  const names = { legacy: 'from old pages', spam: 'from robots', other: 'other' };
  return Object.keys(names)
    .map(function (kind) {
      const count = Object.keys(days).reduce(function (sum, day) {
        const n = isObject_(days[day]) ? own_(days[day], kind) : 0;
        return isWhole_(n, 1) ? sum + n : sum;
      }, 0);
      return count > 0 ? 'at least ' + count + ' ' + names[kind] : '';
    })
    .filter(Boolean);
}
