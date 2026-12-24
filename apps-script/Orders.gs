/** order.create: from a checked message to a saved order (LLD-06 sections 2 and 3). */

function createOrder_(message, run) {
  const key = readKey_(message);
  const order = readFields_(message.payload, 'order.create');
  tokenSecret_(); // without it there is no claim token, so nothing may be saved
  const hash = payloadHash_(message.payload);
  const tab = openTab_('Orders');
  const items = openTab_('OrderItems');
  // now: the one time of this order, for the price, the reference and its row.
  const work = { key: key, hash: hash, order: order, tab: tab, items: items, now: new Date(run.startedAt) };

  // First of all the key: a repeat gets its order, whatever has changed since.
  const saved = findSaved_(work);
  if (saved) return saved;

  try {
    if (PropertiesService.getScriptProperties().getProperty('ORDERS_OPEN') !== 'true') {
      stop_(serverError_(false), 'CLOSED');
    }
    if (soft_(isOrderDayFull_, false)) stop_(error_('RATE_LIMITED'), 'ORDER_DAY');
    work.priced = priceOrder_(work, run);
  } catch (err) {
    // The site takes a refusal as proof that this key saved nothing. Another copy of this message can
    // have been saved while this one waited for the price list, so look again. flush() makes sure that
    // the Sheet is read, not what this run remembers of it.
    if (!err || !err.reply) throw err;
    SpreadsheetApp.flush();
    const meanwhile = findSaved_(work);
    if (meanwhile) return meanwhile;
    throw err;
  }

  const reply = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
    return saveOrder_(work, run);
  });
  if (!reply) stop_(serverError_(true), 'LOCK');
  return reply;
}

function isOrderDayFull_() {
  return isDayFull_('order.day');
}

/* ------------------------------ Known key ------------------------------ */

/** The reply for a key that is saved, null for a new key. Another message with the key: INVALID_FIELD. */
function findSaved_(work) {
  const hint = soft_(function () {
    return JSON.parse(cache_().get(cacheName_('order.key', work.key)));
  }, null);
  // The cache only says where to look: the owner can have sorted the tab since.
  const row = hint && readRowAt_(work.tab, hint.row)[0];
  if (row && row.key === work.key && row.ref === hint.ref) return savedReply_(row, work);
  return savedAmong_(readRows_(work.tab, ['key']), work);
}

/** The same, from rows of the tab that have at least `row` and `key`. */
function savedAmong_(rows, work) {
  const places = rows.filter(function (row) {
    return row.key === work.key;
  });
  if (places.length === 0) return null;
  const found = places.map(function (place) {
    const row = readRowAt_(work.tab, place.row)[0];
    if (!row || row.key !== work.key) stop_(serverError_(true), 'ROW_MOVED'); // sorted between the two reads
    return row;
  });
  if (found.length === 1) return savedReply_(found[0], work);
  // The owner copied a row to write down another order, and the key went with it.
  const mine = found.filter(function (row) {
    return row.payloadHash === work.hash && hasSameDetails_(row, work.order);
  });
  const isOneOrder = mine.every(function (row) {
    return row.ref === mine[0].ref;
  });
  if (mine.length === 0 || !isOneOrder) stop_(badKey_(), 'KEY_TWICE');
  return savedReply_(mine[0], work);
}

function hasSameDetails_(row, order) {
  const c = order.customer;
  const wanted = { name: c.name, phone: '+91' + c.phone, address: c.address, pincode: c.pincode };
  wanted.total = order.clientTotals.total;
  return Object.keys(wanted).every(function (name) {
    return String(row[name]) === String(wanted[name]);
  });
}

function savedReply_(row, work) {
  if (row.payloadHash !== work.hash) stop_(badKey_(), 'KEY_REUSED');
  // A status or total that somebody typed wrong is our fault, and never a pay screen.
  if (STATUSES_.Orders.indexOf(row.status) === -1 || !isWhole_(row.total, 1) || !matches_('orderRef', row.ref)) {
    stop_(serverError_(false), 'BAD_ROW');
  }
  return orderReply_(row);
}

function orderReply_(row) {
  return ok_({ ref: row.ref, total: row.total, status: row.status, claimToken: token_('claim', row.ref, '') });
}

/* ------------------------------ Price ------------------------------ */

/** Gives { amounts, offerLabel, lines }. An order that does not fit gets one more look at the site's list. */
function priceOrder_(work, run) {
  let prices = priceList_(run, false);
  let priced = priceWith_(prices.list, work);
  if (priced.reply && prices.mayFetchAgain) {
    prices = priceList_(run, true);
    priced = priceWith_(prices.list, work);
  }
  if (!priced.reply) return priced;
  if (prices.isOld) stop_(serverError_(true), 'OLD_PRICE_LIST');
  return stop_(priced.reply, priced.name);
}

/**
 * Checks the order against one price list. When it does not fit, gives { reply, name } with the first of
 * these: a bad detail, a piece that cannot be sold, a quote, another total (LLD-05 section 4).
 */
function priceWith_(list, work) {
  const order = work.order;
  const refusal = function (reply, name) {
    return { reply: reply, name: name };
  };
  const lines = order.items.map(function (item) {
    return { item: item, product: findProduct_(list.products, item.slug) };
  });
  const totals = computeTotals_({
    lines: order.items,
    products: list.products,
    settings: list.settings,
    code: order.offerCode,
    giftWrap: order.giftWrap,
    now: work.now.getTime(),
  });

  const badChoices = lines
    .map(function (line, i) {
      const field = line.product ? choiceProblem_(line.product, line.item.personalisation || {}) : null;
      return field === null ? '' : 'items[' + i + '].personalisation' + field;
    })
    .filter(Boolean);
  if (badChoices.length > 0) return refusal(error_('INVALID_FIELD', { field: badChoices[0] }), 'CHOICE');

  const missing = lines
    .filter(function (line) {
      return lineProblem_(line.product, line.item.qty) || hasGap_(line.product, list.products);
    })
    .map(function (line) {
      return line.item.slug;
    });
  if (missing.length > 0) {
    const slugs = missing.filter(function (slug, i) {
      return missing.indexOf(slug) === i;
    });
    return refusal(error_('UNAVAILABLE', { detail: { slugs: slugs } }), 'UNAVAILABLE');
  }
  if (!totals.ok) stop_(serverError_(false), 'ENGINE'); // bad settings or a bad clock: always our fault
  if (totals.quoteOnly) {
    return refusal(error_('QUOTE_REQUIRED', { detail: { reason: totals.quoteReason } }), 'QUOTE');
  }

  const amounts = {
    itemsSubtotal: totals.itemsSubtotal,
    discount: totals.discount,
    delivery: totals.delivery,
    wrapFee: totals.wrapFee,
    total: totals.total,
  };
  const label = totals.offer ? cleanValue_(totals.offer.label, { rule: 'line', min: 1, max: 80 }) || null : null;
  const isSame = Object.keys(amounts).every(function (name) {
    return order.clientTotals[name] === amounts[name];
  });
  if (!isSame) {
    const detail = {
      totals: amounts,
      lines: totals.lines.map(function (line, i) {
        return { index: i, slug: line.slug, unitPrice: line.unitPrice, lineTotal: line.lineTotal };
      }),
      offerLabel: label,
      codeStatus: totals.codeResult ? totals.codeResult.status : null,
    };
    return refusal(error_('PRICE_CHANGED', { detail: detail }), 'PRICE');
  }
  return {
    amounts: amounts,
    offerLabel: label,
    lines: lines.map(function (line, i) {
      return { item: line.item, product: line.product, price: totals.lines[i] };
    }),
  };
}

/** Is a piece inside this combo gone or not for sale? */
function hasGap_(product, products) {
  const includes = Array.isArray(product.includes) ? product.includes : [];
  return includes.some(function (slug) {
    return lineProblem_(findProduct_(products, slug), 1) !== null;
  });
}

function choicesOf_(product) {
  return Array.isArray(product.personalisation) ? product.personalisation : [];
}

/** What is wrong with the choices made: null, '' for the whole group, or '.id' of the product's field. */
function choiceProblem_(product, given) {
  const fields = choicesOf_(product);
  const isKnown = Object.keys(given).every(function (name) {
    return fields.some(function (f) {
      return f.id === name;
    });
  });
  if (!isKnown) return '';
  const bad = fields.filter(function (f) {
    const value = own_(given, f.id);
    if (value === undefined) return true;
    if (f.type !== 'choice') return value.length > (isWhole_(f.maxLength, 1) ? f.maxLength : 20);
    return !(Array.isArray(f.options) ? f.options : []).some(function (option) {
      return clean_(String(option), 'line') === value;
    });
  })[0];
  if (!bad) return null;
  return matches_('slug', String(bad.id)) ? '.' + bad.id : '';
}

/* ------------------------------ Saving ------------------------------ */

/** Inside the lock: short, and no fetch, mail or Drive. `work` holds what createOrder_ prepared. */
function saveOrder_(work, run) {
  checkColumns_(work.tab);
  checkColumns_(work.items);
  const rows = readRows_(work.tab, ['ref', 'key', 'createdAt', 'channel']);
  const known = savedAmong_(rows, work);
  if (known) return known;

  const now = work.now;
  const today = indiaDay_(now);
  const savedToday = rows.filter(function (row) {
    return row.channel === 'website' && isDate_(row.createdAt) && indiaDay_(row.createdAt) === today;
  }).length;
  const rememberFull = function () {
    markDayFull_('order.day', now);
  };
  if (savedToday >= LIMITS_['order.day'].count) {
    soft_(rememberFull);
    stop_(error_('RATE_LIMITED'), 'ORDER_DAY');
  }

  // Items of an order that broke off have a reference without an Orders row: not free either.
  const taken = rows.concat(readRows_(work.items, ['ref'])).map(function (row) {
    return row.ref;
  });
  const row = orderRow_(work, newRef_('TK', taken, now), now);
  const reply = orderReply_(row); // before the write: it reads the secret, and that can fail too
  const items = itemRows_(work.priced, row.ref);
  addRows_(work.items, items);
  run.after.push(function () {
    // A fault right after the write can hide that the order is there. The next try then finds it and sends
    // nothing, so this run looks once more. Not there: findOrder_ stops, and there is no email.
    if (run.kind !== 'saved') {
      SpreadsheetApp.flush();
      findOrder_(work.tab, row.ref, 'order.create');
    }
    emailOwner_(row, items, run);
  });
  // The key is on this row, so a key that is found means that the order is complete.
  addRows_(work.tab, [row]);
  SpreadsheetApp.flush();
  run.kind = 'saved';

  // The order is safe now. Nothing below may change the reply.
  const steps = [
    function () {
      addCustomer_(row, now);
    },
    function () {
      take_('order.phone', row.phone, 1);
      take_('order.all', '', 1);
    },
    function () {
      const until = Date.now() + NUMBERS_.keyCacheHours * 60 * 60 * 1000;
      const hint = { row: work.tab.sheet.getLastRow(), ref: row.ref }; // only a hint, see findSaved_
      remember_(cacheName_('order.key', work.key), JSON.stringify(hint), until);
      if (savedToday + 1 >= LIMITS_['order.day'].count) rememberFull();
    },
  ];
  steps.forEach(function (step) {
    try {
      step();
    } catch (err) {
      run.error = 'AFTER_SAVE';
    }
  });
  return reply;
}

function orderRow_(work, ref, now) {
  const order = work.order;
  const customer = order.customer;
  const source = order.source || {};
  const amounts = work.priced.amounts;
  const phone = '+91' + customer.phone;
  return {
    ref: ref,
    key: work.key,
    payloadHash: work.hash,
    createdAt: now,
    channel: 'website',
    source: Object.keys(source)
      .map(function (name) {
        return name + '=' + source[name];
      })
      .join('; '),
    name: customer.name,
    phone: phone,
    address: customer.address,
    pincode: customer.pincode,
    city: customer.city,
    state: customer.state,
    note: order.note,
    giftMessage: order.giftMessage,
    giftWrap: order.giftWrap === true,
    itemsSubtotal: amounts.itemsSubtotal,
    offerLabel: work.priced.offerLabel,
    discount: amounts.discount,
    delivery: amounts.delivery,
    wrapFee: amounts.wrapFee,
    total: amounts.total,
    status: 'Placed',
    statusAt: now,
    check: orderMark_(phone),
  };
}

/** Why the owner should look twice: too many orders of one phone, or of everybody (R-14, R-15). */
function orderMark_(phone) {
  return soft_(function () {
    if (isPast_('order.phone', phone)) return 'phone';
    return isPast_('order.all', '') ? 'many' : '';
  }, '');
}

function itemRows_(priced, ref) {
  return priced.lines.map(function (line) {
    const product = line.product;
    const pieces = isWhole_(product.pieces, 1) ? product.pieces : 1;
    return {
      ref: ref,
      slug: line.item.slug,
      name: product.name,
      type: tagValues_(product, 'type:'),
      occasion: tagValues_(product, 'occasion:'),
      qty: line.item.qty,
      pieces: pieces,
      units: line.item.qty * pieces,
      unitPrice: line.price.unitPrice,
      lineTotal: line.price.lineTotal,
      personalisation: choicesOf_(product)
        .map(function (f) {
          return (f.label || f.id) + ': ' + line.item.personalisation[f.id];
        })
        .join('; '),
    };
  });
}

function tagValues_(product, start) {
  return (Array.isArray(product.tags) ? product.tags : [])
    .filter(function (tag) {
      return String(tag).indexOf(start) === 0;
    })
    .map(function (tag) {
      return tag.slice(start.length);
    })
    .join(', ');
}

/** The ten digits of a phone, whether the cell says +91…, 0… or is a number. */
function phoneDigits_(value) {
  return String(value).replace(/\D/g, '').slice(-10);
}

/** A phone that is there is never changed: anyone can order with any name (R-29). */
function addCustomer_(order, now) {
  const tab = openTab_('Customers');
  const isThere = readRows_(tab, ['phone']).some(function (row) {
    return phoneDigits_(row.phone) === phoneDigits_(order.phone);
  });
  if (isThere) return;
  const row = { phone: order.phone, name: order.name, firstOrderAt: now, paidOrders: 0, netRevenue: 0 };
  row.channelFirst = order.channel;
  addRows_(tab, [row]);
  SpreadsheetApp.flush(); // before the lock is free, or the next order would add this phone again
}
