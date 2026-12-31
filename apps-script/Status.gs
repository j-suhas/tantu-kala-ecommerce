/**
 * order.status, "where is my order?" (LLD-06 sections 2a and 3, R-22). It answers only for a reference and a
 * phone that belong together, and changes nothing. Whatever does not fit gets one and the same NOT_FOUND.
 */

/** Statuses in which courier and number are those of this parcel. In others the cells are left over. */
var SENT_STATUSES_ = ['Shipped', 'Delivered'];

/** Columns that a lookup needs. */
var STATUS_COLUMNS_ = ['ref', 'phone', 'status', 'statusAt', 'paidAt', 'shippedAt', 'deliveredAt', 'courier', 'consignment'];

function orderStatus_(message, run) {
  const given = readLookup_(message, 'order.status');
  countTry_(given);
  try {
    const reply = statusReply_(given, run);
    forgetTry_(given);
    return reply;
  } catch (err) {
    // Only a try that ends in NOT_FOUND stays counted: a fault at Google is not the customer's.
    if (!(err && err.reply && err.reply.error.code === 'NOT_FOUND')) forgetTry_(given);
    throw err;
  }
}

function statusReply_(given, run) {
  // One read for everything. A tab that is sorted meanwhile cannot mix two rows, and a reference that exists
  // takes the same steps as one that does not.
  const orders = readRows_(openTab_('Orders'), STATUS_COLUMNS_);
  const order = matchingOrder_(orders, given);
  const time = statusTime_(order);
  if (STATUSES_.Orders.indexOf(order.status) === -1 || !time) stop_(serverError_(false), 'BAD_ROW');
  const data = { status: order.status, updatedAt: time.toISOString() };
  if (SENT_STATUSES_.indexOf(order.status) !== -1) addParcel_(data, order, orders, run);
  return ok_(data);
}

/** The one order with this reference, if the phone is right. Two rows with one reference are never a guess. */
function matchingOrder_(orders, given) {
  const found = orders.filter(function (row) {
    return row.ref === given.ref;
  });
  if (found.length === 1 && wholePhone_(found[0].phone) === given.phone) return found[0];
  const word = found.length === 0 ? 'NO_ORDER' : found.length > 1 ? 'REF_TWICE' : 'OTHER_PHONE';
  return stop_(notFound_('order.status'), word);
}

/**
 * The ten digits of a cell that holds one Indian phone, however it is typed, else ''. Stricter than
 * phoneDigits_: the last ten digits of two phones, or of a foreign one, belong to somebody else.
 */
function wholePhone_(value) {
  const digits = plainDigits_(value).replace(/\D/g, '').replace(/^(?:0?0?91|0)(?=[0-9]{10}$)/, '');
  return matches_('phone', digits) ? digits : '';
}

/** When the order got this status, or null when the Sheet does not say it. */
function statusTime_(order) {
  const column = own_(STATUS_TIMES_, order.status);
  const times = [order.statusAt, column ? order[column] : ''].filter(function (time) {
    // An hour typed without a day is a time in 1899.
    return isDate_(time) && time.getTime() > Date.UTC(2020, 0, 1) && time.getTime() <= Date.now();
  });
  return times[0] || null;
}

/* ------------------------------ The parcel ------------------------------ */

/** Adds courier, number and link. What cannot be shown is left out, and the Log has a word for it. */
function addParcel_(data, order, orders, run) {
  const courier = shownCourier_(order.courier);
  const number = shownNumber_(order, orders);
  if (courier === null || number === null) run.error = 'TRACKING';
  if (courier) data.courier = courier;
  if (!number) return;
  data.trackingNumber = number;
  // The number helps without a link too.
  const link = soft_(function () {
    const known = findCourier_(readCouriers_().list, courier);
    return known ? courierLink_(known, number).url : '';
  }, '');
  if (isCourierUrl_(link)) data.trackingUrl = link;
}

/** The name of the courier, '' for an empty cell, null when it may not be shown. */
function shownCourier_(value) {
  if (value === '') return '';
  const name = cleanValue_(String(value), { rule: 'line', min: 1, max: 60 });
  return name && mailText_(name, 60) !== '(see the Sheet)' ? name : null;
}

/** The tracking number, '' for an empty cell, null when it may not be shown. */
function shownNumber_(order, orders) {
  if (order.consignment === '') return '';
  // Sheets keeps 15 digits of a number that is typed as one. After that it holds another number.
  if (typeof order.consignment === 'number' && order.consignment >= 1e15) return null;
  const number = tidyNumber_(order.consignment);
  const isNumber = /[0-9]/.test(number) && cleanValue_(number, { rule: 'consignment', min: 4, max: 40 }) !== null;
  if (!isNumber || isReference_(number) || isPhoneTyped_(order)) return null;
  // A copied row can still have the number of the other customer's parcel.
  const isOfTwo = orders.some(function (row) {
    return tidyNumber_(row.consignment) === number && wholePhone_(row.phone) !== wholePhone_(order.phone);
  });
  return isOfTwo ? null : number;
}

/** An order, request or review of the shop: half of what opens the status of another customer. */
function isReference_(number) {
  return /^(?:TK|RQ|RV)-/.test(number);
}

function tidyNumber_(value) {
  return plainDigits_(value).replace(/\s/g, '').toUpperCase();
}

/**
 * Is a phone typed in the cell of the tracking number? Real numbers can be ten digits and more, so ten digits
 * inside a longer number, or right behind letters, are no phone. Alone, between spaces or dashes, or more than
 * one in a row they are, and the phone of this customer is one anywhere.
 */
function isPhoneTyped_(order) {
  const typed = plainDigits_(order.consignment);
  const groups = typed.match(/(?:^|[\s-])[0-9](?:[\s-]*[0-9])*(?=$|[\s-])/g) || [];
  const isPhone = groups.concat(typed.split(/[\s-]+/)).some(function (part) {
    return /^(?:(?:0?0?91|0)?[6-9][0-9]{9})+$/.test(part.replace(/[\s-]/g, ''));
  });
  const own = wholePhone_(order.phone);
  return isPhone || (own !== '' && typed.replace(/[\s-]/g, '').indexOf(own) !== -1);
}

/* ------------------------------ Tries ------------------------------ */

/** The two counts of a try. review.create asks the same question, so it uses the same ones (LLD-06 section 2a). */
function triesOf_(given) {
  return [
    ['lookup.ref', given.ref],
    ['lookup.phone', given.phone],
  ];
}

/**
 * Counts a try, or refuses it. It is counted before the Sheet is read, and taken back when it was right:
 * so few of many tries sent together get through. Those of the very same moment can (LLD-06 section 2a accepts it).
 */
function countTry_(given) {
  const tries = triesOf_(given);
  const isPast = tries.some(function (t) {
    return isPast_(t[0], t[1]);
  });
  if (isPast) stop_(error_('RATE_LIMITED'), 'LOOKUPS');
  tries.forEach(function (t) {
    take_(t[0], t[1], 1);
  });
}

/** Takes the try back. When it was the only one, its ten minutes go too. */
function forgetTry_(given) {
  triesOf_(given).forEach(function (t) {
    soft_(function () {
      const name = cacheName_(t[0], t[1]);
      const counter = readCount_(name);
      if (counter && counter.count > 1) addCount_(name, LIMITS_[t[0]].window, -1);
      else cache_().remove(name);
    });
  });
}
