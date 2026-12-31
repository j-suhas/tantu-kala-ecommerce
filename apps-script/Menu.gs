/**
 * What the owner starts from the Sheet's menu. Not reachable from the web (R-41): the router knows only
 * the actions of the contract, and every other function name ends in "_".
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Tantu Kala')
    .addItem('Log off-site order', 'logOffsiteOrder')
    .addItem('Quote a request', 'quoteRequest')
    .addItem('Make payment link', 'makePaymentLink')
    .addItem('Mark paid', 'markPaid')
    .addItem('Mark shipped', 'markShipped')
    .addItem('Undo Mark paid', 'undoMarkPaid')
    .addSeparator()
    .addItem('Take orders on the site', 'openOrders')
    .addItem('Stop orders on the site', 'closeOrders')
    .addSeparator()
    .addItem('Check', 'checkBeforePublish')
    .addItem('Publish', 'publishSite')
    .addItem('Is it live?', 'isItLive')
    .addItem('Restore settings', 'restoreSettings')
    .addSeparator()
    .addItem('Set up the daily jobs', 'setUpDailyJobs')
    .addItem('Back up now', 'backUpNow')
    .addItem('Erase a customer', 'eraseCustomer')
    .addSeparator()
    .addItem('First set-up: make the tabs', 'makeLiveTabs')
    .addItem('Old orders: try first', 'tryOldOrders')
    .addItem('Old orders: bring in', 'bringInOldOrders')
    .addSeparator()
    .addItem('Test Sheet: make missing tabs', 'migrateTestSheet')
    .addItem('Test Sheet: empty all tabs', 'resetTestSheet')
    .addToUi();
}

function openOrders() {
  const secret = prop_('PAY_TOKEN_SECRET');
  // Every example secret in the repository starts with "fake": anybody can read those.
  const isExample = /^fake/i;
  if (secret.length < NUMBERS_.secretMinLength || isExample.test(secret)) {
    throw new Error('Refused: put a random secret of your own in PAY_TOKEN_SECRET first. See the README.');
  }
  if (isExample.test(prop_('BUILD_TOKEN'))) {
    throw new Error('Refused: put a random token of your own in BUILD_TOKEN first. See the README.');
  }
  if (hasOldCode_()) {
    throw new Error(
      'Refused: this copy has an old Code.gs, which takes orders of the old shop too. ' + NEW_CODE_ +
        ' Then bring that to the site: Deploy, Manage deployments, New version.',
    );
  }
  checkTabsThere_();
  const hasJobs = hasTrigger_('dailyJob') && hasTrigger_('nightlyJob');
  setProps_({ ORDERS_OPEN: 'true' });
  const warnings = [];
  if (prop_('OWNER_EMAIL').trim() === '') warnings.push(' But OWNER_EMAIL is empty: no email comes for a new order, and no daily list. See the README.');
  if (!hasJobs) {
    warnings.push(
      ' The daily jobs are not set up from this Google account: without them unpaid orders stay open and no daily list comes. ' +
        'Is this the account that set up the shop? Then choose Set up the daily jobs.',
    );
  }
  tell_('The order script takes orders now.' + warnings.join(''), warnings.length > 0 ? 30 : undefined);
}

/** An order needs all of them: without one every customer gets an error (C11 of the deep test). */
function checkTabsThere_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const names = Object.keys(TABS_);
  const isEmpty = function (name) {
    const tab = book.getSheetByName(name);
    return tab === null || tab.getLastRow() === 0;
  };
  // The changed ones first: on a test copy, making tabs would move such a tab away with its rows.
  const changed = names.filter(function (name) {
    return !isEmpty(name) && !hasRightColumns_(book.getSheetByName(name), name);
  });
  if (changed.length > 0) {
    throw new Error(
      'Refused: the first row of these tabs was changed: ' + changed.join(', ') + '. Undo that change, see File, Version history. Then choose this item again.',
    );
  }
  const missing = names.filter(function (name) {
    return isEmpty(name);
  });
  if (missing.length > 0) {
    const item = isTestCopy_() ? 'Test Sheet: make missing tabs' : 'First set-up: make the tabs';
    throw new Error('Refused: these tabs are missing: ' + missing.join(', ') + '. In the menu choose "' + item + '" first, then this item again.');
  }
}

var NEW_CODE_ = 'Put the text of the new Code.gs in its place, delete any second copy of the old one, and save.';

/**
 * Was an older Code.gs left in this copy? An order it takes gets an ok, and nobody would look for it (R-59). Every
 * older one has this function, and no file of today may have one of that name.
 */
function hasOldCode_() {
  return typeof markClaimed_ === 'function';
}

/** Does this job run by itself? Google shows a script only the triggers of the account that runs it. */
function hasTrigger_(name) {
  return ScriptApp.getProjectTriggers().some(function (trigger) {
    return trigger.getHandlerFunction() === name;
  });
}

function closeOrders() {
  setProps_({ ORDERS_OPEN: 'false' });
  const old = hasOldCode_() ? ' But this copy has an old Code.gs, which can still take orders of the old shop. ' + NEW_CODE_ : '';
  tell_('The site takes no orders now. Orders that are saved keep working.' + old, old ? 30 : undefined);
}

/**
 * Makes the two time triggers. Google shows a script only the triggers of the account that runs it, so this
 * is for one account only. The new ones are made first: a fault leaves too many, never none.
 */
function setUpDailyJobs() {
  const times = { dailyJob: [9, 15], nightlyJob: [23, 30] }; // Google may start 15 minutes earlier or later
  const old = ScriptApp.getProjectTriggers().filter(function (trigger) {
    return own_(times, trigger.getHandlerFunction()) !== undefined;
  });
  Object.keys(times).forEach(function (name) {
    ScriptApp.newTrigger(name)
      .timeBased()
      .atHour(times[name][0])
      .nearMinute(times[name][1])
      .everyDays(1)
      .inTimezone('Asia/Kolkata')
      .create();
  });
  old.forEach(function (trigger) {
    ScriptApp.deleteTrigger(trigger);
  });
  const hasEmail = prop_('OWNER_EMAIL').trim() !== '';
  tell_('The daily jobs run at about 9:15 and 23:30.' + (hasEmail ? '' : ' OWNER_EMAIL is empty, so they send no email yet.'));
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
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const wanted = prop_('TEST_SHEET_ID');
  if (!isTestCopy_() || !wanted || book.getId() !== wanted) {
    throw new Error('Refused: this runs only on the test Sheet, with ENV and TEST_SHEET_ID set for it.');
  }
  const done = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
    if (book.getSpreadsheetTimeZone() !== 'Asia/Kolkata') book.setSpreadsheetTimeZone('Asia/Kolkata');
    const open = makeTabs_(book, empty);
    if (empty) {
      forgetTotals_();
      setProps_({ LAST_PUBLISHED: '' });
    }
    SpreadsheetApp.flush();
    return open;
  });
  if (!done) throw new Error('The Sheet is busy. Try again in a minute.');
  return done;
}

/** ENV is "test". A space or a capital that slipped in does not matter. */
function isTestCopy_() {
  return prop_('ENV').trim().toLowerCase() === 'test';
}

/** A small window that goes by itself, after 5 seconds if nothing else is said. */
function tell_(text, seconds) {
  SpreadsheetApp.getActiveSpreadsheet().toast(text, 'Tantu Kala', seconds || 5);
}
