/**
 * What the owner starts from the Sheet's menu. Not reachable from the web (R-41): the router knows only
 * the actions of the contract, and every other function name ends in "_".
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Tantu Kala')
    .addItem('Take orders on the site', 'openOrders')
    .addItem('Stop orders on the site', 'closeOrders')
    .addSeparator()
    .addItem('Test Sheet: make missing tabs', 'migrateTestSheet')
    .addItem('Test Sheet: empty all tabs', 'resetTestSheet')
    .addToUi();
}

function openOrders() {
  PropertiesService.getScriptProperties().setProperty('ORDERS_OPEN', 'true');
  tell_('The order script takes orders now.');
}

function closeOrders() {
  PropertiesService.getScriptProperties().setProperty('ORDERS_OPEN', 'false');
  tell_('The order script takes no orders now. Orders that are saved keep working.');
}

/** Makes the tabs of LLD-06 section 4 on the test Sheet. A tab with other columns becomes an archive tab. */
function migrateTestSheet() {
  changeTestSheet_(false);
  tell_('All tabs are there.');
}

/** Empties every tab on the test Sheet. The old rows stay in archive tabs. */
function resetTestSheet() {
  changeTestSheet_(true);
  tell_('All tabs are empty. The old rows are in the archive tabs.');
}

/** Only with ENV exactly "test" and only on the Sheet named in TEST_SHEET_ID (R-44). */
function changeTestSheet_(empty) {
  const props = PropertiesService.getScriptProperties();
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const wanted = props.getProperty('TEST_SHEET_ID');
  if (props.getProperty('ENV') !== 'test' || !wanted || book.getId() !== wanted) {
    throw new Error('Refused: this runs only on the test Sheet, with ENV and TEST_SHEET_ID set for it.');
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(NUMBERS_.lockWaitSeconds * 1000)) throw new Error('The Sheet is busy. Try again in a minute.');
  try {
    if (book.getSpreadsheetTimeZone() !== 'Asia/Kolkata') book.setSpreadsheetTimeZone('Asia/Kolkata');
    makeTabs_(book, empty);
    if (empty) forgetTotals_();
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function tell_(text) {
  SpreadsheetApp.getActiveSpreadsheet().toast(text, 'Tantu Kala');
}
