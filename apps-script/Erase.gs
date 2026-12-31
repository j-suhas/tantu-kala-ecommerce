/**
 * "Erase a customer" (R-57): empties the personal cells of one phone in every tab, archives too, and deletes the
 * photos. Reference, pieces, amounts, dates and payment number stay.
 *
 * The rows that hold the phone come last. So after a run that broke off the phone still leads to the rest, and the
 * same menu item once more finishes it. Emails and copies of the Sheet are out of reach: the last window says so.
 */

var ERASE_TITLE_ = 'Erase a customer';

/** What is emptied, by kind of tab, in this order. erasedCells_ has the cells that get another value. */
var ERASED_ = {
  Uploads: ['id', 'photoHash', 'fileId'],
  OrderItems: ['personalisation'],
  Reviews: ['key', 'payloadHash', 'text', 'displayName', 'photosFolderUrl'],
  Log: ['error'],
  Customers: ['phone', 'name'],
  Requests: [
    'key', 'payloadHash', 'name', 'phone', 'email', 'company', 'budget', 'occasion', 'description', 'address',
    'pincode', 'city', 'state', 'photosFolderUrl',
  ],
  Orders: [
    'key', 'payloadHash', 'name', 'phone', 'address', 'pincode', 'city', 'state', 'note', 'giftMessage',
    'consignment', 'ownerNotes',
  ],
};

/** The columns of the old shop's tab, by the names of the new ones. */
var V1_COLUMNS_ = {
  'Order Ref': 'ref', Name: 'name', Phone: 'phone', Address: 'address', Pincode: 'pincode', Note: 'note', Status: 'status',
};

function eraseCustomer() {
  ownerTask_(ERASE_TITLE_, eraseCustomer_);
}

function eraseCustomer_(ui) {
  keeperOnly_();
  Object.keys(ERASED_).forEach(openTab_); // a changed first row would hide a column, so it stops here
  const phone = askErasePhone_(ui);
  if (phone === null) return '';
  const found = findCustomer_(phone);
  const whole = eraseJob_(found);
  if (countOpen_(found, whole).length === 0) return nothingFound_(found);
  const wrong = wrongStatuses_(found, whole);
  if (wrong.length > 0) {
    return (
      'Nothing was changed: the status of a row is not on the list, and Google Sheets would refuse the change. ' +
      'Choose the right status in the list of that cell, then start again:\n- ' + wrong.join('\n- ')
    );
  }
  const typed = ask_(ui, ERASE_TITLE_, foundWords_(found, whole));
  if (typed === null) return '';
  if (wholePhone_(typed) !== phone) say_('Nothing was changed: that was not the same phone. Start again.');

  if (found.running.length > 0) {
    const answer = ui.alert(ERASE_TITLE_, runningWords_(found.running), ui.ButtonSet.YES_NO);
    if (answer === ui.Button.NO) return 'Nothing was changed. Not finished yet: ' + runningList_(found.running) + '. Choose Erase a customer again when it is delivered or settled.';
    if (answer !== ui.Button.YES) return '';
  }
  const now = findCustomer_(phone);
  if (now.print !== found.print) say_('Nothing was changed: an order or a request of this phone came in or changed while the windows were open. Start again.');
  const job = eraseJob_(now);
  const count = countOpen_(now, job);
  if (count.length === 0) return nothingFound_(now);

  noteErase_(job, 'STARTED');
  try {
    eraseAll_(now, job);
  } catch (err) {
    job.turns.forEach(freeTurn_);
    noteErase_(job, 'STOPPED');
    const known = err && err.reply ? own_(FAULT_WORDS_, err.name) || (err.name === 'PHOTO_BUSY' ? PHOTO_BUSY_WORDS_ : '') : '';
    return (
      'It is not finished: ' + ((err && err.tell) || known || 'Something went wrong at Google.') +
      '\n\nA part of it can be erased already. Choose Erase a customer again with the same phone: it goes on where it stopped. ' +
      (oldRows_(now.tabs, phone).length > 0 ? '' : 'Finds it nothing then? Then all of it is erased in this Sheet.') +
      '\n\nKeep this for afterwards.' + halvesWords_(now) + oldShopWords_(now.tabs, phone) + lostWords_(job) + mailWords_(job)
    );
  }
  noteErase_(job, 'OK');
  return doneWords_(now, job);
}

var PHOTO_BUSY_WORDS_ = 'A photo of this customer is coming in just now. Wait two minutes.';

/** Date and references, never a phone or a name (R-27). They are the way to the emails if the last window got lost. */
function noteErase_(job, code) {
  soft_(function () {
    appendLogRow_({ time: new Date(), action: 'erase', code: code, error: eraseRefs_(job).join(' ').slice(0, 2000) });
  });
}

/* ------------------------------ Finding ------------------------------ */

/**
 * Every tab as it is now: { name, kind, isOld, sheet, left, head, rows }. isOld: a copy from the old shop. rows[0] is the
 * first row of the Sheet. left: the column where head and rows start.
 */
function readTabs_() {
  return tabsWithCells_().map(readAnyTab_);
}

function readAnyTab_(sheet) {
  const name = sheet.getName();
  const base = name === 'Orders v1' ? 'Orders' : name.replace(/ archive \d{4}-\d\d-\d\d \d{4}(?: \(\d+\))?$/, '');
  const kind = own_(ERASED_, base) ? base : '';
  // Log can have very many rows, and only "error" can hold what somebody typed.
  const left = kind === 'Log' ? columnNamed_(sheet, 'error') : 0;
  const rows = left > 0 ? sheet.getRange(1, left, sheet.getLastRow(), 1).getValues() : allCells_(sheet);
  const head = (rows[0] || []).map(function (title) {
    return own_(V1_COLUMNS_, title) || title;
  });
  const isOld = kind === '' && (name === OLD_TAB_ || isOldHead_(rows[0] || []));
  return { name: name, kind: kind, isOld: isOld, sheet: sheet, left: left || 1, head: head, rows: rows };
}

/** The number of the column with this title in the first row, or 0. */
function columnNamed_(sheet, title) {
  const last = sheet.getLastColumn();
  return last < 1 ? 0 : sheet.getRange(1, 1, 1, last).getValues()[0].indexOf(title) + 1;
}

/** The cell of a row in this column, '' when the tab has no such column. */
function inRow_(tab, row, column) {
  const place = tab.head.indexOf(column);
  return place === -1 ? '' : row[place];
}

function idOf_(tab, row) {
  return String(inRow_(tab, row, tab.kind === 'Requests' ? 'id' : 'ref'));
}

/** Calls work(tab, row) for each row below the first one of the tabs of these kinds. */
function eachRow_(tabs, kinds, work) {
  tabs.forEach(function (tab) {
    if (kinds.indexOf(tab.kind) === -1) return;
    tab.rows.slice(1).forEach(function (row) {
      work(tab, row);
    });
  });
}

/**
 * What has this phone: { phone, tabs, orders, requests, others, names, running, print }. others: references that are also in
 * a row with another phone. print: changes when an order or a request comes in or gets another status.
 */
function findCustomer_(phone) {
  SpreadsheetApp.flush();
  const found = { phone: phone, tabs: readTabs_(), orders: {}, requests: {}, others: {}, names: 0, running: [] };
  const prints = [];
  const names = {};
  eachRow_(found.tabs, ['Orders', 'Requests'], function (tab, row) {
    const id = idOf_(tab, row);
    const cell = inRow_(tab, row, 'phone');
    if (wholePhone_(cell) !== phone) {
      if (cell !== '') found.others[id] = true;
      return;
    }
    const name = String(inRow_(tab, row, 'name')).trim().replace(/\s+/g, ' ').toLowerCase();
    if (name !== '') names['name ' + name] = true;
    const status = String(inRow_(tab, row, 'status'));
    prints.push([tab.name, id, status].join(' '));
    if (tab.kind === 'Requests') {
      found.requests[id] = String(inRow_(tab, row, 'orderRef'));
      return;
    }
    found.orders[id] = true;
    if (isRunning_(tab, row)) found.running.push({ ref: id, status: status });
  });
  found.names = Object.keys(names).length;
  found.print = prints.sort().join('\n');
  return found;
}

/** Is there still something to make, to send or to pay back? A status that nobody knows counts as one. */
function isRunning_(tab, row) {
  const status = String(inRow_(tab, row, 'status')).trim().toLowerCase();
  if (status === 'placed' || status === 'new') return inRow_(tab, row, 'paymentRef') !== '';
  if (status === 'delivered') return false;
  if (status !== 'expired' && status !== 'cancelled') return true;
  // Closed, but this customer says they paid, and nobody has looked yet.
  const claimedAt = inRow_(tab, row, 'claimedAt');
  return isDate_(claimedAt) && !isSettled_({ claimedAt: claimedAt, statusAt: inRow_(tab, row, 'statusAt') }, Date.now());
}

/** Rows of this customer in tabs with a list for the status, whose status is not on it: Sheets refuses to write those. */
function wrongStatuses_(found, job) {
  const wrong = [];
  found.tabs.forEach(function (tab) {
    const list = tab.name === 'Orders v1' ? undefined : own_(STATUSES_, tab.kind);
    if (!list) return;
    openRows_(tab, job).forEach(function (n) {
      const row = tab.rows[n - 1];
      const status = inRow_(tab, row, 'status');
      if (status === '' || list.indexOf(status) !== -1) return;
      const id = idOf_(tab, row);
      wrong.push(tab.name + ', ' + (matches_('orderRef', id) || matches_('requestId', id) ? id : 'row ' + n));
    });
  });
  return wrong;
}

/**
 * What will be erased. lost and lostFiles: requests and files whose photos were not
 * found. Their trace stays in the Sheet, so that somebody can still look for them.
 */
function eraseJob_(found) {
  const job = { phone: found.phone, orders: {}, requests: {}, pieces: {}, photos: {}, shared: [], turns: [], lost: {}, lostFiles: {} };
  const mayLead = function (id) {
    if (own_(found.others, id)) job.shared.push(id);
    return id !== '' && !own_(found.others, id);
  };
  Object.keys(found.orders).forEach(function (ref) {
    job.orders[ref] = true;
    if (mayLead(ref)) job.pieces[ref] = true;
  });
  Object.keys(found.requests).forEach(function (id) {
    job.requests[id] = true;
    if (mayLead(id)) job.photos[id] = true;
  });
  eachRow_(found.tabs, ['Reviews'], function (tab, row) {
    const id = String(inRow_(tab, row, 'id'));
    if (id !== '' && isTheirs_(tab, row, job)) job.photos[id] = true;
  });
  return job;
}

function isTheirs_(tab, row, job) {
  const hasPhone = function () {
    return wholePhone_(inRow_(tab, row, 'phone')) === job.phone;
  };
  switch (tab.kind) {
    case 'Orders':
      return own_(job.orders, idOf_(tab, row)) === true && hasPhone();
    case 'Requests':
      return own_(job.requests, idOf_(tab, row)) === true && hasPhone();
    case 'Customers':
      return hasPhone();
    case 'OrderItems':
    case 'Reviews':
      return own_(job.pieces, idOf_(tab, row)) === true;
    case 'Uploads':
      return own_(job.photos, String(inRow_(tab, row, 'id'))) === true;
    case 'Log':
      return hasThisPhone_(inRow_(tab, row, 'error'), job.phone);
    default:
      return false;
  }
}

/** The new values of the cells that still have to change, as column: value. Empty when the row is done. */
function erasedCells_(tab, row, job) {
  const get = function (column) {
    return inRow_(tab, row, column);
  };
  const out = {};
  if (tab.kind === 'Uploads' && own_(job.lostFiles, String(get('fileId')))) return out;
  ERASED_[tab.kind].forEach(function (column) {
    if (column === 'photosFolderUrl' && own_(job.lost, String(get('id')))) return;
    if (get(column) !== '') out[column] = '';
  });
  if (['Requests', 'Reviews'].indexOf(tab.kind) !== -1 && get('photoCount') !== '' && get('photoCount') !== 0) out.photoCount = 0;
  if (tab.kind === 'Reviews' && get('approved') !== '' && get('approved') !== false) out.approved = false;
  // Not the name of a piece of the shop, but free text, perhaps with a name or an address in it: the line of an order at an
  // own price (ownPriced_), and items of the old shop that could not be split.
  const isFreeText = get('slug') === 'quote' || (get('slug') === '' && get('unitPrice') === '');
  if (tab.kind === 'OrderItems' && get('name') !== '' && isFreeText) out.name = '';
  if (tab.kind === 'Requests') {
    const cart = piecesOnly_(get('cart'));
    if (cart !== get('cart')) out.cart = cart;
  }
  // Otherwise the morning email asks her to remind or answer somebody she cannot reach any more.
  if (tab.name === 'Orders' && get('status') === 'Placed' && get('paymentRef') === '') Object.assign(out, { status: 'Cancelled', statusAt: new Date() });
  if (tab.name === 'Requests' && ['New', 'Quoted'].indexOf(get('status')) !== -1) out.status = 'Declined';
  return out;
}

/** "2 × slug (name: …)" without what was chosen. A line of another form goes. */
function piecesOnly_(cart) {
  return String(cart)
    .split('\n')
    .map(function (line) {
      return (/^\d+ \u00d7 [a-z0-9-]+(?= \(|$)/.exec(line) || [''])[0];
    })
    .filter(Boolean)
    .join('\n');
}

function openRows_(tab, job) {
  const rows = [];
  tab.rows.forEach(function (row, i) {
    if (i > 0 && isOpenRow_(tab, row, job)) rows.push(i + 1);
  });
  return rows;
}

function isOpenRow_(tab, row, job) {
  return isTheirs_(tab, row, job) && Object.keys(erasedCells_(tab, row, job)).length > 0;
}

/** "2 orders", "1 photo", … for what there is. Photos that were not found do not count. Without pieces of an order and the Log: their numbers say nothing to her. */
function countOpen_(found, job) {
  const count = {};
  found.tabs.forEach(function (tab) {
    if (tab.kind === '') return;
    const rows = openRows_(tab, job).filter(function (n) {
      return tab.kind !== 'Uploads' || inRow_(tab, tab.rows[n - 1], 'fileId') !== '';
    });
    count[tab.kind] = (count[tab.kind] || 0) + rows.length;
  });
  const words = { Orders: ['order', 'orders'], Requests: ['request', 'requests'], Uploads: ['photo', 'photos'], Reviews: ['review', 'reviews'], Customers: ['row in Customers', 'rows in Customers'] };
  return Object.keys(words)
    .filter(function (kind) {
      return count[kind] > 0;
    })
    .map(function (kind) {
      return count[kind] + ' ' + words[kind][count[kind] === 1 ? 0 : 1];
    });
}

/** Does this cell hold the phone, with or without spaces and signs between the digits? Not inside a longer number. */
function hasThisPhone_(value, phone) {
  if (typeof value !== 'string' && typeof value !== 'number') return false;
  const digits = phone.split('').join('[\\s().\\/_-]*');
  return new RegExp('(?<![0-9])(?:(?:0?0?91|0)[\\s().\\/_-]*)?' + digits + '(?![0-9])').test(plainDigits_(value));
}

/**
 * A request and the orders made from it, when only a part of them has this phone: it was put right in one row and not in
 * the other. Gives the places of the others that still hold something of a customer. Read before anything is erased, because
 * the keys that join them go too. The first save put the wrong phone in Customers as well, so its row is named with them.
 */
function otherHalves_(found) {
  const pairs = [];
  eachRow_(found.tabs, ['Orders'], function (tab, row) {
    const id = quotedIn_({ key: inRow_(tab, row, 'key') });
    if (id !== '') pairs.push(['order ' + idOf_(tab, row), 'request ' + id]);
  });
  eachRow_(found.tabs, ['Requests'], function (tab, row) {
    const ref = String(inRow_(tab, row, 'orderRef'));
    if (ref !== '') pairs.push(['order ' + ref, 'request ' + idOf_(tab, row)]);
  });
  const joined = {};
  Object.keys(found.orders).forEach(function (ref) {
    if (ref !== '') joined['order ' + ref] = true;
  });
  Object.keys(found.requests).forEach(function (id) {
    if (id !== '') joined['request ' + id] = true;
  });
  // Again and again, because a request can lead to one more order.
  for (let isMore = true; isMore; ) {
    isMore = false;
    pairs.forEach(function (pair) {
      if (Boolean(own_(joined, pair[0])) === Boolean(own_(joined, pair[1]))) return;
      joined[pair[0]] = joined[pair[1]] = isMore = true;
    });
  }
  const places = [];
  const phones = {};
  eachRow_(found.tabs, ['Orders', 'Requests'], function (tab, row) {
    const id = idOf_(tab, row);
    if (!own_(joined, (tab.kind === 'Orders' ? 'order ' : 'request ') + id) || wholePhone_(inRow_(tab, row, 'phone')) === found.phone) return;
    const isFilled = ERASED_[tab.kind].some(function (column) {
      return column !== 'key' && column !== 'payloadHash' && inRow_(tab, row, column) !== '';
    });
    const name = tab.name + ', ' + (matches_('orderRef', id) || matches_('requestId', id) ? id : 'a row without a right reference');
    if (!isFilled) return;
    phones[wholePhone_(inRow_(tab, row, 'phone'))] = true;
    if (places.indexOf(name) === -1) places.push(name);
  });
  found.tabs.forEach(function (tab) {
    if (tab.kind !== 'Customers') return;
    tab.rows.forEach(function (row, i) {
      const phone = wholePhone_(inRow_(tab, row, 'phone'));
      if (phone !== '' && own_(phones, phone)) places.push(tab.name + ', row ' + (i + 1));
    });
  });
  return places;
}

function halvesWords_(found) {
  const halves = otherHalves_(found);
  if (halves.length === 0) return '';
  return (
    '\n\nLeft alone, because the phone there is another one: ' + halves.join(', ') + '. It seems to belong to what you erase here. Is it the same customer? Then type the phone you just used in "phone" ' +
    'there, in each of these rows, and choose Erase a customer again with that phone.'
  );
}

/** Where the phone still stands, outside the rows of this customer. */
function placesOf_(tabs, phone) {
  const places = [];
  tabs.forEach(function (tab) {
    tab.rows.forEach(function (row, i) {
      if (wholePhone_(inRow_(tab, row, 'phone')) === phone && ['Orders', 'Requests', 'Customers'].indexOf(tab.kind) !== -1) return;
      const isIn = row.some(function (value) {
        return hasThisPhone_(value, phone) || (tab.isOld && wholePhone_(value) === phone); // as Migrate.gs reads it
      });
      if (!isIn) return;
      const id = tab.kind === '' ? '' : idOf_(tab, row);
      places.push(tab.name + ', ' + (matches_('orderRef', id) || matches_('requestId', id) ? id : 'row ' + (i + 1)));
    });
  });
  return places;
}

/* ------------------------------ Erasing ------------------------------ */

function eraseAll_(found, job) {
  Object.keys(job.photos).forEach(function (id) {
    erasePhotos_(id, found.tabs, job);
  });
  Object.keys(ERASED_).forEach(function (kind) {
    found.tabs.forEach(function (tab) {
      if (tab.kind === kind) eraseTab_(tab, job);
    });
  });
}

/**
 * Deletes the photos of one request or review for good: first each file that Uploads names, if its name says that it
 * belongs here, then the folder with this name. Never by the link in the row: that can be a wrong one. The turn of
 * Uploads.gs is taken, and after a good end it is kept until it ends by itself: a photo on its way comes too late.
 */
function erasePhotos_(id, tabs, job) {
  const work = { id: id };
  const isMine = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
    takeTurn_(work);
    return true;
  });
  if (!isMine) stop_(serverError_(true), 'LOCK');
  job.turns.push(work);
  let named = 0;
  let wasFound = false;
  eachRow_(tabs, ['Uploads'], function (tab, row) {
    const fileId = String(inRow_(tab, row, 'fileId'));
    if (String(inRow_(tab, row, 'id')) !== id || fileId === '') return;
    named++;
    if (driveName_(fileId).indexOf(id + '-photo-') === 0) {
      Drive.Files.remove(fileId);
      wasFound = true;
    } else {
      job.lost[id] = job.lostFiles[fileId] = true;
    }
  });
  if (matches_('uploadId', id)) { // one typed by hand has no folder of the script
    for (let i = 0, folder = ''; (folder = findItem_({ name: id, mimeType: FOLDER_TYPE_ })); i++) {
      if (i === 10) throw new Error('the folder does not go');
      Drive.Files.remove(folder);
      wasFound = true;
    }
  }
  if (!wasFound && named === 0 && hasFolderLink_(tabs, id)) job.lost[id] = true;
}

/** Does a request or review with this number have a link to a folder? */
function hasFolderLink_(tabs, id) {
  let hasLink = false;
  eachRow_(tabs, ['Requests', 'Reviews'], function (tab, row) {
    if (String(inRow_(tab, row, 'id')) === id && inRow_(tab, row, 'photosFolderUrl') !== '') hasLink = true;
  });
  return hasLink;
}

/** The name of a file, or '' when it is not there any more. Any other fault stops the run. */
function driveName_(id) {
  try {
    return Drive.Files.get(id, { fields: 'name' }).name;
  } catch (err) {
    if (/File not found/.test(String(err && err.message))) return '';
    throw err;
  }
}

/**
 * Some rows for each hold of the lock, so that a customer waits a few seconds at most. Log can be so long that reading it
 * takes seconds too, so that is done before and after the lock. Nobody else writes this phone there meanwhile.
 */
function eraseTab_(tab, job) {
  const isLog = tab.kind === 'Log';
  let seen = isLog ? seeOpen_(tab.sheet, job) : null;
  for (let round = 0; round < 1000; round++) {
    if (seen && seen.open.length === 0) return;
    const written = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
      if (isLog) return eraseSome_(seen, job);
      const before = seeOpen_(tab.sheet, job);
      if (before.open.length === 0) return 'none';
      checkErased_(before, eraseSome_(before, job), job);
      return 'some';
    });
    if (written === null) stop_(serverError_(true), 'LOCK');
    if (written === 'none') return;
    if (isLog) seen = checkErased_(seen, written, job);
  }
  throw new Error('no end');
}

/** The tab as it is now, and the numbers of its rows that still have to be emptied: { tab, open }. */
function seeOpen_(sheet, job) {
  SpreadsheetApp.flush();
  const tab = readAnyTab_(sheet);
  return { tab: tab, open: openRows_(tab, job) };
}

/** Inside the lock: empties the first few of these rows, each looked at once more. Gives how many. */
function eraseSome_(seen, job) {
  const tab = seen.tab;
  const sheet = tab.sheet;
  let written = 0;
  seen.open.slice(0, AT_ONCE_).forEach(function (n) {
    SpreadsheetApp.flush();
    const row = sheet.getRange(n, tab.left, 1, tab.head.length).getValues()[0];
    if (!isOpenRow_(tab, row, job)) return; // moved: the next round finds it
    const changes = erasedCells_(tab, row, job);
    const places = Object.keys(changes).map(function (column) {
      return tab.head.indexOf(column);
    });
    const first = Math.min.apply(null, places);
    const values = row.slice(first, Math.max.apply(null, places) + 1).map(function (value, i) {
      const change = own_(changes, tab.head[first + i]);
      return change === undefined ? value : change;
    });
    setCellsAt_(sheet, n, tab.left + first, values); // one write: the whole row is erased, or nothing of it
    written++;
  });
  return written;
}

/** The lock does not hold back the owner's hand: did the right rows get it? Gives the tab as it is after that. */
function checkErased_(seen, written, job) {
  const after = seeOpen_(seen.tab.sheet, job);
  if (after.open.length <= seen.open.length - written) return after;
  return say_(
    'The tab ' + seen.tab.name + ' was sorted or changed at that moment, and a row of somebody else may have got the cells of this customer. ' +
      'Look in File, Version history, and put that row back.',
  );
}

/* ------------------------------ Words ------------------------------ */

function askErasePhone_(ui) {
  let problem = '';
  for (;;) {
    const typed = ask_(ui, ERASE_TITLE_, problem + 'For a customer who asks you to delete their details. Type their phone, 10 digits.');
    if (typed === null) return null;
    const phone = wholePhone_(typed);
    if (phone) return phone;
    problem = 'That is not a mobile number of 10 digits.\n\n';
  }
}

function listWords_(words) {
  return words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
}

/** The references that go into Log and into the search for emails. */
function eraseRefs_(job) {
  return Object.keys(job.orders).concat(Object.keys(job.requests)).filter(function (ref) {
    return /^[A-Za-z0-9-]{4,40}$/.test(ref);
  });
}

function foundWords_(found, job) {
  const hasMore = oldRows_(found.tabs, found.phone).some(function (row) {
    return !row.isIn;
  });
  const halves = otherHalves_(found);
  return (
    'With this phone there are ' + listWords_(countOpen_(found, job)) + '.\n' + eraseRefs_(job).join(', ') +
    '\n\nThese rows have ' + (found.names === 1 ? 'one name' : found.names === 0 ? 'no name' : found.names + ' different names') + '. Only if the message came from this phone.' +
    '\n\nName, phone, address, notes (yours in ownerNotes too), what they wrote and chose, the tracking number and the photos are erased. ' +
    'Reference, pieces, amounts, dates and the payment number stay. An unpaid order is cancelled, an open request declined.\n\n' +
    'There is no way back from this menu. Is a note about a refund in ownerNotes? Write it down first, without the name.\n\n' +
    (halves.length > 0
      ? 'The phone is another one in ' + halves.join(', ') + ', which seems to belong to these rows. Is it the same customer? Then close this window, type this phone in "phone" there, in each of these rows, and start again. Otherwise it is left alone.\n\n'
      : '') +
    (hasMore ? 'Old orders of this phone are not in Orders yet: close this window, bring in first, then start again.\n\n' : '') +
    'To erase it, type the phone once more.'
  );
}

function runningList_(running) {
  return running
    .map(function (order) {
      return (order.ref || 'an order without a reference') + ' (' + (order.status || 'no status') + ')';
    })
    .join(', ');
}

function runningWords_(running) {
  return (
    'Not finished yet: ' + runningList_(running) + '.\n\nIt can be paid and not delivered. Without name, phone and address you cannot send it, ask, or pay back.\n\n' +
    'Erase it too?\n\nYes: everything goes.\nNo: nothing is changed. Come back after the delivery.'
  );
}

/** The exact searches for Gmail. Lists of the day hold references of others too and no details, so they stay. */
function mailWords_(job) {
  const refs = eraseRefs_(job);
  const searches = [];
  for (let i = 0; i === 0 || i < refs.length; i += 40) {
    const words = refs.slice(i, i + 40).concat(i === 0 ? [job.phone, '91' + job.phone] : []);
    searches.push('in:anywhere {"' + words.join('" "') + '"} -subject:"daily list" -subject:"rows to put right"');
  }
  return (
    '\n\nEmails: the script cannot see them. In each mailbox that gets the emails of the shop, copy this into the search of Gmail:\n\n' + searches.join('\n\n') +
    '\n\nLook at what it finds, delete what is about this customer, then delete it in the Bin too.'
  );
}

function placesWords_(places) {
  if (places.length === 0) return '';
  const lines = places.slice(0, 20).concat(places.length > 20 ? ['and ' + (places.length - 20) + ' more: search the Sheet for the phone'] : []);
  return '\n\nThe phone also stands here, and was left alone. Look yourself:\n- ' + lines.join('\n- ');
}

/** The rows of copies from the old shop that have this phone: [{ tab, isIn }]. isIn: Orders has this reference already. */
function oldRows_(tabs, phone) {
  const refs = {};
  eachRow_(tabs, ['Orders'], function (tab, row) {
    refs[idOf_(tab, row)] = true;
  });
  const found = [];
  tabs.forEach(function (tab) {
    if (!tab.isOld) return;
    const titles = tab.rows.length > 0 ? tab.rows[0].map(oldText_) : [];
    tab.rows.slice(1).forEach(function (row) {
      const hasPhone = row.some(function (value) {
        return hasThisPhone_(value, phone) || wholePhone_(value) === phone;
      });
      const ref = oldText_(row[titles.indexOf('Order Ref')]).toUpperCase().replace(/^#/, '');
      if (hasPhone) found.push({ tab: tab.name, isIn: own_(refs, ref) === true });
    });
  });
  return found;
}

/** What the old shop still has of this customer. On the live copy always: the old Sheet is kept for good. */
function oldShopWords_(tabs, phone) {
  const rows = oldRows_(tabs, phone);
  let hasOld = rows.length > 0 || !soft_(isTestCopy_, false); // no fault here: she would read that nothing was erased
  tabs.forEach(function (tab) {
    if (tab.isOld) hasOld = true;
  });
  eachRow_(tabs, ['Orders'], function (tab, row) {
    if (inRow_(tab, row, 'channel') === 'legacy') hasOld = true;
  });
  if (!hasOld) return '';
  const names = rows
    .map(function (row) {
      return '"' + row.tab + '"';
    })
    .filter(function (name, i, all) {
      return all.indexOf(name) === i;
    })
    .join(', ');
  const isAllIn = rows.every(function (row) {
    return row.isIn;
  });
  let here = '';
  if (rows.length > 0 && isAllIn) here = '\n\nNot everything is erased: this customer is also in the tab ' + names + ', a copy from the old shop. Their orders there are in Orders already, so delete the tab ' + names + '.';
  if (!isAllIn) {
    here =
      '\n\nNot everything is erased: old orders of this customer are in the tab ' + names + ' and not in Orders yet. Choose Old orders: bring in first, then Erase a customer again, ' +
      'then delete that tab. Otherwise their details come back with the old orders.';
  }
  return (
    here +
    '\n\nThe old Sheet still has everything of a customer who ordered in the old shop. ' + (isAllIn ? 'Open it' : 'When that is done, open it') +
    ', tab Orders, and delete the rows with this phone by hand, before you copy that tab here again. Is an order there not in this Sheet? Bring it in first.'
  );
}

function nothingFound_(found) {
  const isOld = oldRows_(found.tabs, found.phone).length > 0;
  return (
    'Nothing was changed: no order, request or customer has this phone.' + placesWords_(placesOf_(found.tabs, found.phone)) + oldShopWords_(found.tabs, found.phone) +
    '\n\nDid an earlier run break off? ' + (isOld ? '' : 'Then all of it is erased in this Sheet now. ') + 'The references for the emails are in Log, in the rows "erase".' +
    mailWords_(eraseJob_(found))
  );
}

/** Also after a run that broke off: the next one may not find these requests any more. */
function lostWords_(job) {
  const lost = Object.keys(job.lost);
  if (lost.length === 0) return '';
  return (
    '\n\nPhotos not found: ' + lost.join(', ') + '. They were deleted before, or are in the Drive of the account that set up the shop. ' +
    'Search that Drive for the number, and delete what you find for good. Their rows in Uploads and the link to the folder stay.'
  );
}

function doneWords_(before, job) {
  const notes = [];
  const count = countOpen_(before, job);
  if (job.shared.length > 0) {
    notes.push(job.shared.join(', ') + ' is in rows of two phones. So its pieces, review and photos were left alone: look yourself in OrderItems, Reviews and Uploads.');
  }
  const papers = [];
  let wasPublic = false;
  eachRow_(before.tabs, ['Orders', 'Reviews'], function (tab, row) {
    if (!isTheirs_(tab, row, job)) return;
    if (inRow_(tab, row, 'receiptUrl') !== '' || inRow_(tab, row, 'labelUrl') !== '') papers.push(idOf_(tab, row));
    if (inRow_(tab, row, 'approved') === true) wasPublic = true;
  });
  if (papers.length > 0) notes.push('There is a receipt or a label for ' + papers.join(', ') + '. Open the link in the row, delete the file in Drive and in the Bin, then empty the cell.');
  if (wasPublic) notes.push('Their review is off, but the site still shows it: choose Publish.');
  const places = soft_(function () {
    const after = findCustomer_(job.phone);
    const came = eraseRefs_(eraseJob_(after));
    // Mark paid of another window can count an order that had its phone a moment ago.
    if (came.length === 0 && countOpen_(after, eraseJob_(after)).length > 0) came.push('a row in Customers. Choose Erase a customer again with this phone');
    if (came.length > 0) notes.push('Something of this phone came in meanwhile and was not erased: ' + came.join(', ') + '.');
    return placesWords_(placesOf_(after.tabs, job.phone));
  }, '\n\nIt could not be seen whether the phone stands anywhere else. Search the Sheet for it.');
  const old = oldShopWords_(before.tabs, job.phone);
  return (
    ['Erased: ' + listWords_(count) + '.'].concat(notes).join('\n\n') + halvesWords_(before) + lostWords_(job) + places + old + mailWords_(job) +
    '\n\nThe weekly backups still have the details. Those copies go by themselves within 8 weeks, as long as the weekly backup works. File, Version history has them too: Google has no button to delete that.'
  );
}
