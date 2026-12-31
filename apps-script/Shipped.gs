/** "Mark shipped" and the couriers (LLD-06 section 6, OPS-8, R-48). */

var SHIPPABLE_ = ['Paid', 'In making'];

/** Used when Settings has no list of its own. No link with a number in it was checked yet, so it has none. */
var INDIA_POST_ = { name: 'India Post Speed Post', trackingPageUrl: 'https://www.indiapost.gov.in/' };

/** The only sites a tracking link may lead to. A new courier is added here first, by a reviewed change. */
var COURIER_HOSTS_ = [
  'www.indiapost.gov.in', 'www.dtdc.com', 'www.dtdc.in', 'www.delhivery.com', 'www.bluedart.com',
];

function markShipped() {
  ownerTask_('Mark shipped', markShipped_);
}

function markShipped_(ui) {
  const order = chosenOrder_(ui, 'Mark shipped');
  if (!order) return '';
  const couriers = readCouriers_();
  if (order.status === 'Shipped') {
    return order.ref + ' is already Shipped. Nothing was changed.' + shippedMessage_(order, couriers.list);
  }
  checkShippable_(order);
  const missing = noAddress_(order);
  if (missing) {
    const text = orderWords_(order) + missing + '\n\nGo on without an address?';
    if (ui.alert('Mark shipped', text, ui.ButtonSet.YES_NO) !== ui.Button.YES) return '';
  }
  const courier = askCourier_(ui, order, couriers);
  if (courier === null) return '';
  const number = askConsignment_(ui, order, courier);
  if (number === null) return '';
  const row = changeOrder_(order.ref, function (now, tab) {
    checkShippable_(now);
    checkUnused_(tab, now, now.paymentRef); // a copied row does not ship on the payment of another order
    const time = new Date();
    const changes = { status: 'Shipped', statusAt: time, shippedAt: time, courier: courier, consignment: number };
    return cellsBetween_(now, 'status', 'consignment', changes);
  });
  return order.ref + ' is Shipped.' + shippedMessage_(row, couriers.list);
}

function checkShippable_(row) {
  if (SHIPPABLE_.indexOf(row.status) !== -1) return;
  say_('Nothing was changed: ' + row.ref + ' is "' + row.status + '", and Mark shipped works only from Paid or In making.');
}

/* ------------------------------ Questions ------------------------------ */

function askCourier_(ui, order, couriers) {
  const names = couriers.list
    .map(function (courier) {
      return courier.name;
    })
    .concat('Another courier');
  const lines = names.map(function (name, i) {
    return i + 1 + '  ' + name;
  });
  const text =
    orderWords_(order) +
    (order.paymentRef === '' ? '\nThere is no payment number in this row. Did you see the money?' : '') +
    (couriers.isBad ? '\n\nThe couriers in Settings have a mistake, so they are not used.' : '') +
    '\n\nWhich courier? Type its number. Empty means 1.\n' + lines.join('\n');
  let problem = '';
  for (;;) {
    const typed = ask_(ui, 'Mark shipped', problem + text);
    if (typed === null) return null;
    const place = typed === '' ? 1 : Number(plainDigits_(typed));
    if (isWhole_(place, 1, couriers.list.length)) return names[place - 1];
    if (place === names.length) return askName_(ui);
    problem = 'Type a number from 1 to ' + names.length + '.\n\n';
  }
}

function askName_(ui) {
  let problem = '';
  for (;;) {
    const typed = ask_(ui, 'Mark shipped', problem + 'Name of the courier. The customer sees it.');
    if (typed === null) return null;
    const name = cleanValue_(typed, { rule: 'line', min: 2, max: 60 });
    if (name && !looksPersonal_(name)) return name;
    problem = 'A name has 2 to 60 letters.\n\n';
  }
}

function askConsignment_(ui, order, courier) {
  let problem = '';
  for (;;) {
    const typed = ask_(ui, 'Mark shipped', problem + order.ref + ' with ' + courier + '\n\nType the tracking number on the receipt.');
    if (typed === null) return null;
    const number = tidyNumber_(typed);
    // The customer sees it, so a phone typed here by mistake is refused. After this the spaces that show it are gone.
    const isOther = isPhoneTyped_({ consignment: typed, phone: order.phone }) || isReference_(number);
    if (!isOther && cleanValue_(number, { rule: 'consignment', min: 4, max: 40 })) return number;
    problem = 'A tracking number has 4 to 40 letters and digits, without a phone number or an order number.\n\n';
  }
}

/* ------------------------------ Couriers ------------------------------ */

/**
 * { list, isBad }: the couriers of the Settings row "couriers" (LLD-07 section 4), a list as JSON text like the
 * offers. One mistake and none of them is used. India Post is always there, and first.
 */
function readCouriers_() {
  const cells = readRows_(openTab_('Settings'), ['key', 'value']).filter(function (row) {
    return String(row.key).trim().toLowerCase() === 'couriers';
  });
  if (cells.length === 0) return { list: [INDIA_POST_], isBad: false };
  const list = soft_(function () {
    return JSON.parse(cells[0].value);
  }, null);
  const isGood =
    cells.length === 1 &&
    Array.isArray(list) &&
    list.every(function (courier, i) {
      return isCourier_(courier) && !findCourier_(list.slice(0, i), courier.name);
    });
  if (!isGood) return { list: [INDIA_POST_], isBad: true };
  const others = list.filter(function (courier) {
    return courier.name !== INDIA_POST_.name;
  });
  return { list: [findCourier_(list, INDIA_POST_.name) || INDIA_POST_].concat(others), isBad: false };
}

function findCourier_(list, name) {
  return list.filter(function (courier) {
    return courier.name === name;
  })[0];
}

/** A name, and either a link with {number} in it or the courier's page. Nothing else. */
function isCourier_(courier) {
  if (!isObject_(courier) || typeof courier.name !== 'string' || courier.name === '') return false;
  if (cleanValue_(courier.name, { rule: 'line', min: 1, max: 60 }) !== courier.name) return false;
  const names = Object.keys(courier).sort().join(' ');
  if (names === 'name trackingPageUrl') return isCourierUrl_(courier.trackingPageUrl);
  if (names !== 'name trackingUrlTemplate' || typeof courier.trackingUrlTemplate !== 'string') return false;
  const longest = new Array(41).join('X');
  return courier.trackingUrlTemplate.indexOf('{number}') !== -1 && isCourierUrl_(courierLink_(courier, longest).url);
}

/** https, one of the known hosts, and nothing between the host and the path. */
function isCourierUrl_(url) {
  if (typeof url !== 'string' || url.length > 300 || !matches_('httpsUrl', url)) return false;
  return COURIER_HOSTS_.indexOf(url.slice('https://'.length).split('/')[0]) !== -1;
}

/** { url, hasNumber } for a courier of the list. */
function courierLink_(courier, number) {
  if (!courier.trackingUrlTemplate) return { url: courier.trackingPageUrl, hasNumber: false };
  return { url: courier.trackingUrlTemplate.split('{number}').join(encodeURIComponent(number)), hasNumber: true };
}

/** The text for the customer. It holds no name, phone or address: she may paste it into the wrong chat. */
function shippedMessage_(row, couriers) {
  const courier = findCourier_(couriers, row.courier);
  const lines = ['Your Tantu Kala order ' + row.ref + ' is on its way' + (row.courier === '' ? '.' : ' with ' + row.courier + '.')];
  if (row.consignment !== '') {
    lines.push('Tracking number: ' + row.consignment);
    const link = courier ? courierLink_(courier, String(row.consignment)) : null;
    if (link) lines.push((link.hasNumber ? 'Follow it here: ' : 'Enter the number here: ') + link.url);
  }
  return '\n\nCopy this for the customer:\n\n' + lines.join('\n');
}
