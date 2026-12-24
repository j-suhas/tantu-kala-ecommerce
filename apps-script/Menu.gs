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
  const props = PropertiesService.getScriptProperties();
  const secret = props.getProperty('PAY_TOKEN_SECRET') || '';
  // Every example secret in the repository starts with "fake": anybody can read those.
  const isExample = /^fake/i;
  if (secret.length < NUMBERS_.secretMinLength || isExample.test(secret)) {
    throw new Error('Refused: put a random secret of your own in PAY_TOKEN_SECRET first. See the README.');
  }
  if (isExample.test(props.getProperty('BUILD_TOKEN') || '')) {
    throw new Error('Refused: put a random token of your own in BUILD_TOKEN first. See the README.');
  }
  props.setProperty('ORDERS_OPEN', 'true');
  tell_('The order script takes orders now.');
}

function closeOrders() {
  PropertiesService.getScriptProperties().setProperty('ORDERS_OPEN', 'false');
  const old = V1_ENABLED ? ' The old checkout still takes orders: V1_ENABLED is true in Code.gs.' : '';
  tell_('The new checkout takes no orders now. Orders that are saved keep working.' + old);
}

/** Makes the tabs of LLD-06 section 4 on the test Sheet. A tab with other columns becomes an archive tab. */
function migrateTestSheet() {
  tell_('All tabs are there.' + notProtected_(changeTestSheet_(false)));
}

/** Empties the tabs of LLD-06 section 4 on the test Sheet. The old rows stay in archive tabs. */
function resetTestSheet() {
  const open = changeTestSheet_(true);
  tell_(
    'The tabs of the new script are empty. Their old rows are in archive tabs. "Orders v1" is as it was.' + notProtected_(open),
  );
}

function notProtected_(names) {
  return names.length > 0 ? ' Not protected against slips: ' + names.join(', ') + '.' : '';
}

/** Only with ENV "test" and only on the Sheet named in TEST_SHEET_ID (R-44). */
function changeTestSheet_(empty) {
  const props = PropertiesService.getScriptProperties();
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const wanted = props.getProperty('TEST_SHEET_ID');
  if (!isTestCopy_() || !wanted || book.getId() !== wanted) {
    throw new Error('Refused: this runs only on the test Sheet, with ENV and TEST_SHEET_ID set for it.');
  }
  const done = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
    if (book.getSpreadsheetTimeZone() !== 'Asia/Kolkata') book.setSpreadsheetTimeZone('Asia/Kolkata');
    const open = makeTabs_(book, empty);
    if (empty) forgetTotals_();
    SpreadsheetApp.flush();
    return open;
  });
  if (!done) throw new Error('The Sheet is busy. Try again in a minute.');
  return done;
}

/** ENV is "test". A space or a capital that slipped in does not matter. */
function isTestCopy_() {
  const env = PropertiesService.getScriptProperties().getProperty('ENV') || '';
  return env.trim().toLowerCase() === 'test';
}

function tell_(text) {
  SpreadsheetApp.getActiveSpreadsheet().toast(text, 'Tantu Kala');
}
