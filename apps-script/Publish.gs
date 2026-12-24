/**
 * Check and Publish in the Sheet's menu (LLD-07 section 5): the settings and approved reviews go to the site.
 * Live.gs looks at what arrived, Restore.gs puts earlier settings back. Google's own plain windows only.
 *
 * The deploy address is a secret (R-46). It is read in deployAddress_ and used in callDeploy_, and nothing that
 * Google or Cloudflare says about a call is repeated anywhere: it can quote the address.
 */

/** Oldest first. The build asks for the version in the last row (settingsVersion_ in Actions.gs). */
var PUBLISH_COLUMNS_ = ['time', 'version', 'snapshot', 'result'];

/**
 * In `result`. Started: written before the call, so afterwards it means that nobody knows. Only "Not sent" is
 * sure not to have reached the site.
 */
var RESULTS_ = { started: 'Started', sent: 'Sent', notSent: 'Not sent', notKnown: 'Not known', live: 'Live' };

var PUBLISH_WAIT_MINUTES_ = 3;
var NOTHING_SENT_ = 'Nothing was sent to the site. ';
var NOTHING_CHANGED_ = 'Nothing was changed. ';

/** The names of stop_, in words for the owner. */
var PUBLISH_FAULTS_ = {
  SETUP: 'A tab is missing, or its first row was changed. Undo that change, see SETUP in the README.',
  LOCK: 'The Sheet is busy. Try again in a minute.',
  SITE_URL: 'SITE_URL in the Script Properties is missing or wrong. Suhas sets it, see the setup list in the README.',
};

function checkBeforePublish() {
  publishTask_('Check', 'publish.check', '', function () {
    const check = contentCheck_();
    if (check.problems.length > 0) endWith_('MISTAKES', listOfMistakes_(check.problems) + '\n\nThe site stays as it is until you publish.');
    return {
      word: '',
      text: 'No mistakes found. ' + reviewsInWords_(check.reviews) + '\n\nTo put this on the site, choose Publish.',
    };
  });
}

function publishSite() {
  publishTask_('Publish', 'publish', NOTHING_SENT_, publish_);
}

/* ------------------------------ Menu items ------------------------------ */

/** Ends a menu item with a text for the owner. `word` is a fixed word for the Log tab. */
function endWith_(word, text) {
  throw { word: word, tell: text };
}

/**
 * Runs a menu item: one window at the end and one row in Log. `work` gives { word, text }, or null when she
 * closed a window. `start` is what is true when something stops it that `work` did not see coming.
 */
function publishTask_(title, action, start, work) {
  const ui = SpreadsheetApp.getUi();
  let end;
  let code = 'OK';
  try {
    end = work(ui);
    if (!end) return;
  } catch (err) {
    code = 'STOPPED';
    if (err && err.tell) {
      end = { word: err.word, text: err.tell };
    } else {
      const known = err && err.reply ? own_(PUBLISH_FAULTS_, err.name) : null;
      end = { word: known ? err.name : 'UNEXPECTED', text: start + (known || 'Something went wrong at Google. Try again in a minute.') };
    }
  }
  soft_(function () {
    appendLogRow_({ time: new Date(), action: action, code: code, error: end.word });
  });
  ui.alert(title, end.text, ui.ButtonSet.OK);
}

function saysYes_(ui, title, text) {
  return ui.alert(title, text, ui.ButtonSet.YES_NO) === ui.Button.YES;
}

function listOfMistakes_(problems) {
  const most = 12;
  const lines = problems.slice(0, most).map(function (problem) {
    return '- ' + problem;
  });
  if (problems.length > most) lines.push('... and ' + (problems.length - most) + ' more. Correct these first, then choose Check again.');
  return 'Please correct:\n\n' + lines.join('\n\n');
}

/* ------------------------------ Publish ------------------------------ */

function publish_(ui) {
  const address = deployAddress_();
  const open = openPublishLog_(false);
  const rows = open ? publishRows_(open) : [];
  checkNotTooSoon_(rows);
  const wanted = goodContent_();
  const last = newestSent_(rows);
  const question =
    changesInWords_(wanted.settings, last) + '\n' + reviewsInWords_(wanted.reviews) + '\n\nPut this on ' + siteInWords_() + '?';
  if (!saysYes_(ui, 'Publish', question)) return null;
  const version = savePublish_(wanted);
  const outcome = callDeploy_(address);
  setResult_(version, outcome.result);
  if (outcome.result !== RESULTS_.sent) endWith_(outcome.word, outcome.text);
  return outcome;
}

function siteInWords_() {
  return isTestCopy_() ? 'the TEST site' : 'the live site';
}

/** Settings and the number of reviews as they are now, or a stop with the list of mistakes. */
function goodContent_() {
  const check = contentCheck_();
  if (check.problems.length > 0) endWith_('MISTAKES', NOTHING_SENT_ + listOfMistakes_(check.problems));
  return check;
}

function checkNotTooSoon_(rows) {
  const wait = PUBLISH_WAIT_MINUTES_ * 60 * 1000;
  rows.forEach(function (row) {
    if (row.result === RESULTS_.notSent || !isDate_(row.time)) return;
    const age = Date.now() - row.time.getTime();
    if (age < 0 || age >= wait) return;
    const until = clockTime_(new Date(row.time.getTime() + wait));
    endWith_('TOO_SOON', NOTHING_SENT_ + 'A publish started at ' + clockTime_(row.time) + ' already. Choose Publish again after ' + until + '.');
  });
}

/**
 * The snapshot, before the call: the build asks for its version. Everything is read again inside the lock,
 * because the window can have been open for minutes. Gives the version, or stops with nothing sent.
 */
function savePublish_(wanted) {
  let version = '';
  try {
    const done = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
      const tab = openPublishLog_(true);
      const rows = publishRows_(tab);
      checkNotTooSoon_(rows);
      const now = goodContent_();
      if (sortedJson_(now.settings) !== sortedJson_(wanted.settings) || now.reviews !== wanted.reviews) {
        endWith_('CHANGED', NOTHING_SENT_ + 'Settings or Reviews changed while the window was open. Choose Publish again.');
      }
      const time = new Date();
      version = newRef_('S', rows.map(function (row) {
        return row.version;
      }), time);
      addRows_(tab, [{ time: time, version: version, snapshot: JSON.stringify(now.settings), result: RESULTS_.started }]);
      SpreadsheetApp.flush();
      return true;
    });
    if (!done) stop_(serverError_(true), 'LOCK');
    if (settingsVersion_() !== version) {
      endWith_('LOG_MOVED', NOTHING_SENT_ + 'Another row came into the tab Publish log at that moment. Choose Publish again.');
    }
    return version;
  } catch (err) {
    // The row may be there: say in it that nothing went out, or she has to wait for nothing.
    if (version) setResult_(version, RESULTS_.notSent);
    throw err;
  }
}

/** Writes the result in the row of this version, wherever it is now. A fault here changes nothing that was said. */
function setResult_(version, result) {
  soft_(function () {
    inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
      const tab = openPublishLog_(false);
      const rows = publishRows_(tab).filter(function (row) {
        return row.version === version;
      });
      if (rows.length !== 1) return;
      setCells_(tab, rows[0].row, { result: result });
      SpreadsheetApp.flush();
    });
  });
}

/* ------------------------------ The deploy address ------------------------------ */

/**
 * The address for this copy of the script. Each copy has its own property, and one that also holds the
 * property of the other copy is refused: then somebody mixed them up (R-46).
 */
function deployAddress_() {
  const props = PropertiesService.getScriptProperties();
  const env = (props.getProperty('ENV') || '').trim().toLowerCase();
  if (env !== 'test' && env !== 'production') {
    endWith_('ENV', NOTHING_SENT_ + 'ENV in the Script Properties must be test or production. Suhas sets it, see the README.');
  }
  const read = function (name) {
    return (props.getProperty(deployName_(name)) || '').trim();
  };
  const other = env === 'test' ? 'production' : 'test';
  if (read(other)) {
    endWith_(
      'OTHER_ADDRESS',
      NOTHING_SENT_ + 'This is the ' + env + ' Sheet, but its Script Properties hold ' + deployName_(other) +
        '. Suhas has to delete that property here, see the README.',
    );
  }
  const address = read(env);
  if (!address) endWith_('NO_ADDRESS', NOTHING_SENT_ + deployName_(env) + ' is missing in the Script Properties. Suhas sets it, see the README.');
  if (!/^https:\/\/api\.cloudflare\.com\/client\/v4\/workers\/builds\/deploy_hooks\/[A-Za-z0-9_-]+$/.test(address)) {
    endWith_('BAD_ADDRESS', NOTHING_SENT_ + deployName_(env) + ' in the Script Properties is not a deploy hook of Cloudflare. Suhas sets it, see the README.');
  }
  return address;
}

function deployName_(env) {
  return 'DEPLOY_HOOK_' + env.toUpperCase();
}

/** One call, never a second try. Gives { result, word, text }. */
function callDeploy_(address) {
  const name = deployName_(isTestCopy_() ? 'test' : 'production');
  let code = 0;
  let reply = null;
  try {
    const response = UrlFetchApp.fetch(address, { method: 'post', muteHttpExceptions: true, followRedirects: false });
    code = response.getResponseCode();
    reply = JSON.parse(response.getContentText());
  } catch (err) {
    // No answer, or one that is not JSON. `code` says which.
  }
  const isGood = code >= 200 && code < 300 && isObject_(reply);
  if ((code >= 400 && code < 500) || (isGood && reply.success === false)) {
    return {
      result: RESULTS_.notSent,
      word: 'REFUSED',
      text:
        'Nothing is being published: Cloudflare did not take the call. The site stays as it is. Try Publish again in a few minutes. ' +
        'If this comes back, Suhas has to put a new deploy hook in ' + name + ', see the README.',
    };
  }
  if (!isGood || reply.success !== true) {
    return {
      result: RESULTS_.notKnown,
      word: 'NOT_KNOWN',
      text:
        'It is not known whether publishing started: no clear answer came from Cloudflare. Choose Is it live? in about five minutes. ' +
        'If the site then still has the old version, choose Publish again.',
    };
  }
  // The reply names the branch, except when a build was waiting already.
  const branch = isObject_(reply.result) ? own_(reply.result, 'branch') : undefined;
  if (typeof branch === 'string' && (branch === 'main') === isTestCopy_()) {
    return {
      result: RESULTS_.notSent,
      word: 'WRONG_SITE',
      text:
        'Not published on ' + siteInWords_() + ': the address in ' + name + ' builds another site. That one is built again now, with ' +
        'its own settings. Suhas has to put the right deploy hook in ' + name + ', see the README.',
    };
  }
  return {
    result: RESULTS_.sent,
    word: 'SENT',
    text:
      'Publishing has started for ' + siteInWords_() + '. It is not on the site yet: building takes a few minutes. ' +
      'Choose Is it live? in about five minutes. Do not change Settings or Reviews before that.',
  };
}

/* ------------------------------ The Publish log tab ------------------------------ */

/** The tab, or null when it is not there yet and `mayMake` is false. mayMake only inside the lock. */
function openPublishLog_(mayMake) {
  const name = 'Publish log';
  TABS_[name] = PUBLISH_COLUMNS_; // for the helpers of Sheet.gs, in this run
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName(name);
  const isNew = !sheet || sheet.getLastRow() === 0;
  if (isNew && !mayMake) return null;
  if (isNew) fillNewTab_(sheet || book.insertSheet(name), name);
  else if (!hasRightColumns_(sheet, name)) {
    endWith_(
      'LOG_TAB',
      'Nothing was done: the first row of the tab Publish log was changed. Undo that change, or rename the tab: then Publish makes a new one.',
    );
  }
  return { name: name, sheet: sheet || book.getSheetByName(name) };
}

/** Rows with a version, in the order of the tab. */
function publishRows_(tab) {
  return readRows_(tab, PUBLISH_COLUMNS_).filter(function (row) {
    return typeof row.version === 'string' && row.version !== '';
  });
}

/** The newest row that may have reached the site, or null. */
function newestSent_(rows) {
  const sent = rows.filter(function (row) {
    return row.result !== RESULTS_.notSent;
  });
  return sent.length > 0 ? newestRow_(sent) : null;
}

/** By time, not by place: the owner may have sorted the tab. */
function newestRow_(rows) {
  return rows.reduce(function (best, row) {
    return isDate_(row.time) && (!isDate_(best.time) || row.time >= best.time) ? row : best;
  });
}

function snapshotOf_(row) {
  const settings = soft_(function () {
    return JSON.parse(row.snapshot);
  }, null);
  return isObject_(settings) ? settings : null;
}

/* ------------------------------ In words ------------------------------ */

function clockTime_(date) {
  return Utilities.formatDate(date, 'Asia/Kolkata', 'HH:mm');
}

function dayAndTime_(date) {
  return isDate_(date) ? Utilities.formatDate(date, 'Asia/Kolkata', 'dd-MM-yyyy HH:mm') : 'an unknown time';
}

function reviewsInWords_(count) {
  if (count > 500) return 'Reviews: ' + count + ' are approved, and the site shows the newest 500.';
  return count === 1 ? 'Reviews: 1 review is approved.' : 'Reviews: ' + (count || 'no') + ' reviews are approved.';
}

/** What the owner reads for each setting. */
var SETTING_WORDS_ = {
  'shipping.standard': 'Delivery charge',
  'shipping.freeAbove': 'Free delivery from',
  'giftWrap.fee': 'Gift wrap',
  'giftMessage.maxLength': 'Longest gift message',
  'cart.bulkPitchQty': 'Bulk hint from',
  'cart.quoteAboveQty': 'Quote needed above',
  'offers.auto': 'Offers',
  'offers.codes': 'Codes',
};

function settingAt_(settings, key) {
  const names = key.split('.');
  const group = isObject_(settings) ? own_(settings, names[0]) : undefined;
  return isObject_(group) ? own_(group, names[1]) : undefined;
}

/** The names of the settings that differ. */
function changedKeys_(a, b) {
  return settingKeys_().filter(function (key) {
    const values = [a, b].map(function (settings) {
      const value = settingAt_(settings, key);
      return value === undefined ? 'nothing' : sortedJson_(value);
    });
    return values[0] !== values[1];
  });
}

/** One line for each change from `before` to `after`. */
function changeLines_(after, before) {
  return changedKeys_(after, before).map(function (key) {
    return SETTING_WORDS_[key] + ': ' + valueInWords_(key, settingAt_(after, key)) + ' (was ' + valueInWords_(key, settingAt_(before, key)) + ')';
  });
}

function changesInWords_(settings, last) {
  const old = last ? snapshotOf_(last) : null;
  if (!old) {
    const all = settingKeys_().map(function (key) {
      return SETTING_WORDS_[key] + ': ' + valueInWords_(key, settingAt_(settings, key));
    });
    return 'Settings:\n' + all.join('\n');
  }
  const lines = changeLines_(settings, old);
  const since = ' since the publish of ' + dayAndTime_(last.time);
  return lines.length > 0 ? 'Changes' + since + ':\n' + lines.join('\n') : 'Settings: no changes' + since + '.';
}

function valueInWords_(key, value) {
  if (Array.isArray(value)) {
    if (value.length === 0) return 'none';
    const most = 10;
    const more = value.length > most ? '; and ' + (value.length - most) + ' more' : '';
    return value.slice(0, most).map(offerInWords_).join('; ') + more;
  }
  if (!Number.isSafeInteger(value)) return value === undefined || value === '' ? 'empty' : 'not a number';
  if (key === 'shipping.freeAbove' && value === 0) return 'never';
  if (key.indexOf('cart.') === 0) return value + ' pieces';
  return key === 'giftMessage.maxLength' ? value + ' signs' : '\u20b9' + value;
}

function offerInWords_(offer) {
  if (!isObject_(offer)) return 'not readable';
  const gives = offer.freeDelivery === true ? 'free delivery' : Number(offer.percentOff) + '% off';
  const from = offer.minGoods ? ' from \u20b9' + Number(offer.minGoods) : '';
  const day = function (name, word) {
    return isRealDay_(offer[name]) ? ' ' + word + ' ' + offer[name] : '';
  };
  const code = typeof offer.code === 'string' ? shownCode_(offer.code) + ' ' : '';
  return code + gives + from + day('validFrom', 'starting') + day('validUntil', 'until');
}

function shownCode_(code) {
  return /^[A-Z0-9]{4,16}$/.test(code) ? code : 'a code';
}
