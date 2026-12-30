/**
 * The tabs, the one place that writes cells, and references (LLD-06 sections 3 to 5).
 * No other file writes a cell: tests/gs/sheet.test.mjs looks for it.
 */

/** Columns of each tab, in order. The script writes by place, so it checks the first row before it writes. */
var TABS_ = {
  Orders: [
    'ref', 'key', 'payloadHash', 'createdAt', 'channel', 'source', 'campaign', 'name', 'phone', 'address',
    'pincode', 'city', 'state', 'note', 'giftMessage', 'giftWrap', 'itemsSubtotal', 'offerLabel', 'discount',
    'delivery', 'wrapFee', 'total', 'status', 'statusAt', 'claimedAt', 'paidAt', 'paymentRef', 'shippedAt',
    'deliveredAt', 'quoteValidUntil', 'courier', 'consignment', 'receiptUrl', 'labelUrl', 'ownerNotes', 'check',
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
  'Publish log': ['time', 'version', 'snapshot', 'result'],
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

/** What the owner fills in by hand (B-5). Sheets asks before a change in any other column of these tabs. */
var OWNER_COLUMNS_ = {
  Orders: ['status', 'courier', 'consignment', 'ownerNotes'],
  OrderItems: [],
  Customers: [],
  Requests: ['status'],
  Reviews: ['productSlug', 'approved'],
  Uploads: [],
  'Publish log': [],
  Log: [],
  PriceList: [],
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

/**
 * Every tab that has cells, also those of the owner. A chart on a sheet of its own has none, and Google refuses to read it.
 * Without Orders among them it stops: a backup of nothing, or "nobody has this phone", would be a false word.
 */
function tabsWithCells_() {
  const tabs = SpreadsheetApp.getActiveSpreadsheet()
    .getSheets()
    .filter(function (sheet) {
      return sheet.getType() === SpreadsheetApp.SheetType.GRID;
    });
  const hasOrders = tabs.some(function (sheet) {
    return sheet.getName() === 'Orders';
  });
  if (!hasOrders) {
    say_(
      'The script cannot find the tab Orders in this Sheet, so it stopped here and changed nothing. Was the tab renamed or deleted? ' +
        'Put it back from File, Version history. Is it there? Then tell a developer, and do not use Back up now or Erase a customer until it is repaired.',
    );
  }
  return tabs;
}

/** A tab that is there and has the right columns. Otherwise the setup is not done: refuse, write nothing. */
function openTab_(name) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet || !hasRightColumns_(sheet, name)) stop_(serverError_(false), 'SETUP');
  return { name: name, sheet: sheet };
}

/**
 * Inside the lock, after its flush(): are the columns still where openTab_ saw them? Fetching prices and
 * waiting for the lock can take seconds, enough for the owner to insert one. The customer can try again.
 */
function checkColumns_(tab) {
  if (!hasRightColumns_(tab.sheet, tab.name)) stop_(serverError_(true), 'SETUP');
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

/** The row of an order, looked up by its reference. */
function findOrder_(tab, ref, action) {
  return findRow_(tab, 'ref', ref, action);
}

/**
 * The one row with this reference in the column `id`. `action` picks the words of NOT_FOUND. Two rows with
 * one reference are never a guess: the owner copied a row, and the other one can be of somebody else.
 */
function findRow_(tab, id, ref, action) {
  const places = readRows_(tab, [id]).filter(function (row) {
    return row[id] === ref;
  });
  if (places.length === 0 && id === 'ref') stop_(notFound_(action), 'NO_ORDER');
  if (places.length === 0) stop_(notFound_(action), 'NO_REQUEST');
  if (places.length > 1) stop_(serverError_(false), 'REF_TWICE');
  const row = readRowAt_(tab, places[0].row)[0];
  if (!row || row[id] !== ref) stop_(serverError_(true), 'ROW_MOVED'); // sorted between the two reads
  return row;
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

/**
 * Runs `work` while no other run of the script writes. Gives null when the lock stays busy for `ms`.
 * Google may answer a read from memory until flush(), so without it a run that waited for the lock could
 * miss the rows of the run before it. The only place that takes the lock (v1 has its own until L3-3).
 */
function inLock_(ms, work) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(ms)) return null;
  try {
    SpreadsheetApp.flush();
    return work();
  } finally {
    // What was saved stays saved when this fails, and Google frees the lock when the run ends.
    soft_(function () {
      lock.releaseLock();
    });
  }
}

/**
 * Adds rows at the end, one call for each. appendRow finds the free row at the moment it writes. A place
 * worked out before would be wrong when the owner adds a row in between, and overwrite it.
 */
function addRows_(tab, rows) {
  const open = typeof tab === 'string' ? openTab_(tab) : tab;
  rows
    .map(function (row) {
      return toCells_(open.name, row);
    })
    .forEach(function (cells) {
      open.sheet.appendRow(cells);
    });
}

/**
 * Adds many rows at the end in one write: all of them or none. Only for bringing in old orders, where one call for each
 * row takes too long. Unlike appendRow it writes by place, so nobody may work in the Sheet meanwhile. Only inside the lock.
 */
function addRowsAtOnce_(tab, rows) {
  checkColumns_(tab);
  const cells = rows.map(function (row) {
    return toCells_(tab.name, row);
  });
  const last = tab.sheet.getLastRow();
  const missing = last + cells.length - tab.sheet.getMaxRows();
  if (missing > 0) tab.sheet.insertRowsAfter(tab.sheet.getMaxRows(), missing);
  tab.sheet.getRange(last + 1, 1, cells.length, TABS_[tab.name].length).setValues(cells);
}

/**
 * Writes cells of one row, given as column: value. The columns lie side by side, so that it is one write:
 * all of them or none. Only inside the lock, right after the row was looked up.
 */
function setCells_(tab, row, values) {
  const columns = Object.keys(values);
  const first = columnIndex_(tab.name, columns[0]);
  const cells = columns.map(function (c, i) {
    if (columnIndex_(tab.name, c) !== first + i) throw new Error('columns are not side by side');
    return cell_(values[c]);
  });
  tab.sheet.getRange(row, first + 1, 1, cells.length).setValues([cells]);
}

/**
 * Writes cells of one column below each other, from `row` on, in one write. Only inside the lock, right
 * after those rows were read.
 */
function setColumn_(tab, row, column, values) {
  const cells = values.map(function (value) {
    return [cell_(value)];
  });
  tab.sheet.getRange(row, columnIndex_(tab.name, column) + 1, cells.length, 1).setValues(cells);
}

/**
 * Writes cells side by side in one row of any tab, also an archive, in one write. For "Erase a customer", which finds
 * the columns by the first row. Only inside the lock, right after the row was read.
 */
function setCellsAt_(sheet, row, column, values) {
  const cells = values.map(cell_);
  sheet.getRange(row, column, 1, cells.length).setValues([cells]);
}

/** Deletes rows of the Log from before this time (R-19). No other tab loses rows. Only inside the lock. */
function deleteOldLogRows_(before) {
  const tab = openTab_('Log');
  const old = readRows_(tab, ['time'])
    .filter(function (row) {
      return isDate_(row.time) && row.time.getTime() < before;
    })
    .map(function (row) {
      return row.row;
    });
  // Sheets does not let the last row below the first one go.
  if (old.length >= tab.sheet.getMaxRows() - 1) old.shift();
  const blocks = [];
  old.forEach(function (row) {
    const block = blocks[blocks.length - 1];
    if (block && row === block.row + block.count) block.count++;
    else blocks.push({ row: row, count: 1 });
  });
  // The largest first, the rest goes tomorrow: events can carry a time of the last 7 days, so new and old rows alternate
  // at the edge, and many small blocks may not keep a large one. Then from below, so that the numbers above stay right.
  blocks
    .sort(function (a, b) {
      return b.count - a.count;
    })
    .slice(0, 50)
    .sort(function (a, b) {
      return b.row - a.row;
    })
    .forEach(function (block) {
      tab.sheet.deleteRows(block.row, block.count);
    });
}

/** The Log needs no lock: appendRow is safe when two runs write at the same time. */
function appendLogRow_(row) {
  addRows_('Log', [row]);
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

/** PREFIX-YYMMDD-XXXX, the day of `now` in India. `taken`: the references in use. Only inside the lock. */
function newRef_(prefix, taken, now) {
  const day = indiaDay_(now).slice(2).replace(/-/g, '');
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

/**
 * Makes the missing tabs. A tab with other columns, and with `empty` every tab with rows, is archived.
 * Gives the names of new tabs that could not be protected.
 */
function makeTabs_(book, empty) {
  const open = [];
  Object.keys(TABS_).forEach(function (name) {
    let sheet = book.getSheetByName(name);
    if (sheet && hasRightColumns_(sheet, name) && !(empty && sheet.getLastRow() > 1)) return;
    if (sheet && sheet.getLastRow() > 0) {
      sheet.setName(archiveName_(book, name)); // renamed, not copied: cells stay text (R-32)
      sheet = null;
    }
    const made = sheet || book.insertSheet(name);
    fillNewTab_(made, name);
    // Only a help against slips, so a tab without it is still a good tab.
    const isProtected = soft_(function () {
      protectColumns_(made, name);
      return true;
    }, false);
    if (!isProtected) open.push(name);
  });
  return open;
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
  // Last: without its first row a tab counts as not made, so after a fault the next try does all of this again.
  sheet.getRange(1, 1, 1, columns.length).setFontWeight('bold').setValues([columns.map(cell_)]);
}

/** Sheets asks "are you sure" before a change to the first row or to a column that is not the owner's (B-5). */
function protectColumns_(sheet, name) {
  const mine = OWNER_COLUMNS_[name];
  if (!mine) return;
  const columns = TABS_[name];
  const isMine = function (i) {
    return mine.indexOf(columns[i]) !== -1;
  };
  for (let from = 0, to; from < columns.length; from = to) {
    to = from + 1;
    while (to < columns.length && isMine(to) === isMine(from)) to++;
    // Of the owner's columns only the name in the first row.
    sheet
      .getRange(1, from + 1, isMine(from) ? 1 : sheet.getMaxRows(), to - from)
      .protect()
      .setDescription('Filled in by the script')
      .setWarningOnly(true);
  }
}
