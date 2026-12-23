/**
 * The tabs, the one place that writes cells, and references (LLD-06 sections 3 to 5).
 * No other file writes a cell: tests/gs/sheet.test.mjs looks for it.
 */

/** Columns of each tab, in order. The script writes by place, so it checks the first row before it writes. */
var TABS_ = {
  Orders: [
    'ref', 'key', 'payloadHash', 'createdAt', 'channel', 'source', 'campaign', 'name', 'phone', 'address',
    'pincode', 'city', 'state', 'note', 'giftMessage', 'giftWrap', 'itemsSubtotal', 'offerLabel', 'discount',
    'delivery', 'wrapFee', 'total', 'status', 'statusAt', 'claimedAt', 'paidAt', 'shippedAt', 'deliveredAt',
    'quoteValidUntil', 'courier', 'consignment', 'receiptUrl', 'labelUrl', 'ownerNotes', 'check',
  ],
  OrderItems: [
    'ref', 'slug', 'name', 'type', 'occasion', 'qty', 'pieces', 'units', 'unitPrice', 'lineTotal',
    'personalisation',
  ],
  Customers: ['phone', 'name', 'firstOrderAt', 'paidOrders', 'netRevenue', 'lastOrderAt', 'channelFirst'],
  Requests: [
    'id', 'key', 'payloadHash', 'type', 'createdAt', 'name', 'phone', 'email', 'company', 'quantity',
    'budget', 'occasion', 'neededBy', 'description', 'cart', 'address', 'pincode', 'city', 'state',
    'photosFolderUrl', 'photoCount', 'status', 'quotedValue', 'quoteValidUntil', 'orderRef', 'check',
  ],
  Reviews: [
    'id', 'key', 'payloadHash', 'ref', 'createdAt', 'products', 'productSlug', 'rating', 'text',
    'displayName', 'consent', 'photosFolderUrl', 'photoCount', 'approved',
  ],
  Uploads: ['id', 'index', 'createdAt', 'photoHash', 'fileId'],
  Settings: ['key', 'value', 'notes'],
  Log: ['time', 'action', 'code', 'ms', 'buildId', 'error'],
  PriceList: ['part', 'fetchedAt', 'buildId', 'text'],
};

/** Columns that hold a moment. They are shown in India time. */
var TIME_COLUMNS_ = [
  'createdAt', 'statusAt', 'claimedAt', 'paidAt', 'shippedAt', 'deliveredAt', 'firstOrderAt', 'lastOrderAt',
  'time', 'fetchedAt',
];

var STATUSES_ = {
  Orders: ['Placed', 'Payment claimed', 'Paid', 'In making', 'Shipped', 'Delivered', 'Cancelled', 'Expired'],
  Requests: ['New', 'Quoted', 'Accepted', 'Declined', 'Expired'],
};

/**
 * The value to write for one cell (SECURITY T5, safeCell). Numbers, true/false and times go in as they
 * are. Everything else becomes text with an apostrophe in front, which Sheets hides and which keeps the
 * text as it was typed: "=1+1" does not run, "1/2" is no date and "0012" is not 12.
 */
function cell_(value) {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'number' || typeof value === 'boolean' || isDate_(value)) return value;
  const text = String(value);
  return text === '' ? '' : "'" + text;
}

function hasRightColumns_(sheet, name) {
  const columns = TABS_[name];
  if (sheet.getLastRow() < 1 || sheet.getMaxColumns() < columns.length) return false;
  const head = sheet.getRange(1, 1, 1, columns.length).getValues()[0];
  return columns.every(function (c, i) {
    return head[i] === c;
  });
}

/** A tab that is there and has the right columns. Otherwise the setup is not done: refuse, write nothing. */
function openTab_(name) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet || !hasRightColumns_(sheet, name)) stop_(serverError_(false), 'SETUP');
  return { name: name, sheet: sheet };
}

/** Rows as objects, { row: number in the sheet, column: value }. Reads the block that holds `columns`. */
function readRows_(tab, columns) {
  const places = columns.map(function (c) {
    return columnIndex_(tab.name, c);
  });
  const first = Math.min.apply(null, places);
  const width = Math.max.apply(null, places) - first + 1;
  const count = tab.sheet.getLastRow() - 1;
  if (count < 1) return [];
  return tab.sheet.getRange(2, first + 1, count, width).getValues().map(function (values, i) {
    const out = { row: i + 2 };
    columns.forEach(function (c, k) {
      out[c] = values[places[k] - first];
    });
    return out;
  });
}

/** One row with all columns, as a list of one. Empty when the tab is shorter. */
function readRowAt_(tab, row) {
  const columns = TABS_[tab.name];
  if (row < 2 || row > tab.sheet.getLastRow()) return [];
  const values = tab.sheet.getRange(row, 1, 1, columns.length).getValues()[0];
  const out = { row: row };
  columns.forEach(function (c, i) {
    out[c] = values[i];
  });
  return [out];
}

function columnIndex_(name, column) {
  const i = TABS_[name].indexOf(column);
  if (i === -1) throw new Error('no such column');
  return i;
}

function toCells_(name, row) {
  const cells = TABS_[name].map(function () {
    return '';
  });
  Object.keys(row).forEach(function (c) {
    cells[columnIndex_(name, c)] = cell_(row[c]);
  });
  return cells;
}

/** Adds rows at the end in one write. Only while holding the script lock: two at a time would overwrite. */
function addRows_(tab, rows) {
  const open = typeof tab === 'string' ? openTab_(tab) : tab;
  const sheet = open.sheet;
  const cells = rows.map(function (row) {
    return toCells_(open.name, row);
  });
  const at = sheet.getLastRow() + 1;
  const missing = at + cells.length - 1 - sheet.getMaxRows();
  if (missing > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missing + 100);
  sheet.getRange(at, 1, cells.length, cells[0].length).setValues(cells);
  return at;
}

/** appendRow finds the free row by itself, so this one is safe without the lock. */
function appendLogRow_(row) {
  openTab_('Log').sheet.appendRow(toCells_('Log', row));
}

/** Replaces all rows of the PriceList tab. Only while holding the script lock. */
function replacePriceRows_(tab, rows) {
  const old = tab.sheet.getLastRow() - 1;
  const width = TABS_.PriceList.length;
  const cells = rows.map(function (row) {
    return toCells_('PriceList', row);
  });
  // Longer old lists leave rows behind: overwrite those with empty cells in the same write.
  while (cells.length < old) cells.push(toCells_('PriceList', {}));
  const missing = cells.length + 1 - tab.sheet.getMaxRows();
  if (missing > 0) tab.sheet.insertRowsAfter(tab.sheet.getMaxRows(), missing);
  tab.sheet.getRange(2, 1, cells.length, width).setValues(cells);
}

/* ------------------------------ References ------------------------------ */

/** PREFIX-YYMMDD-XXXX, the day in India. `taken` holds the references in use. Only inside the lock. */
function newRef_(prefix, taken) {
  const day = indiaDay_(Date.now()).slice(2).replace(/-/g, '');
  for (let i = 0; i < 20; i++) {
    const ref = prefix + '-' + day + '-' + randomLetters_();
    if (taken.indexOf(ref) === -1) return ref;
  }
  throw new Error('no free reference');
}

/** Four random characters without 0, O, 1 and I, from the random bits of a version 4 UUID. */
function randomLetters_() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return hashBytes_(Utilities.getUuid())
    .slice(0, 4)
    .map(function (b) {
      return letters.charAt(b & 31);
    })
    .join('');
}

/* ------------------------------ Making tabs ------------------------------ */

/** Makes the missing tabs. A tab with other columns, and with `empty` every tab with rows, is archived. */
function makeTabs_(book, empty) {
  Object.keys(TABS_).forEach(function (name) {
    let sheet = book.getSheetByName(name);
    if (sheet && hasRightColumns_(sheet, name) && !(empty && sheet.getLastRow() > 1)) return;
    if (sheet && sheet.getLastRow() > 0) {
      sheet.setName(archiveName_(book, name)); // renamed, not copied: cells stay text (R-32)
      sheet = null;
    }
    fillNewTab_(sheet || book.insertSheet(name), name);
  });
}

function archiveName_(book, name) {
  const base = name + ' archive ' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HHmm');
  let free = base;
  for (let n = 2; book.getSheetByName(free); n++) free = base + ' (' + n + ')';
  return free;
}

function fillNewTab_(sheet, name) {
  const columns = TABS_[name];
  const missing = columns.length - sheet.getMaxColumns();
  if (missing > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), missing);
  const rows = sheet.getMaxRows() - 1;
  sheet.getRange(1, 1, 1, columns.length).setValues([columns.map(cell_)]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  columns.forEach(function (column, i) {
    if (TIME_COLUMNS_.indexOf(column) === -1) return;
    sheet.getRange(2, i + 1, rows, 1).setNumberFormat('yyyy-mm-dd hh:mm:ss');
  });
  if (STATUSES_[name]) {
    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(STATUSES_[name], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange(2, columns.indexOf('status') + 1, rows, 1).setDataValidation(rule);
  }
  if (name === 'PriceList') sheet.hideSheet();
}
