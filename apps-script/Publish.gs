/**
 * Check and Publish in the Sheet's menu (LLD-07 section 5): the settings and approved reviews go to the site.
 * Live.gs looks at what arrived, Restore.gs puts earlier settings back. Google's own plain windows only.
 *
 * The deploy address is a secret (R-46). It is read in deployAddress_ and used in callDeploy_, and nothing that
 * Google or Cloudflare says about a call is repeated anywhere: it can quote the address.
 */

/**
 * In `result`. Started: written before the call, so afterwards it means that nobody knows. Only "Not sent" is
 * sure not to have reached the site.
 */
var RESULTS_ = { started: 'Started', sent: 'Sent', notSent: 'Not sent', notKnown: 'Not known', live: 'Live' };

var PUBLISH_WAIT_MINUTES_ = 3;
/** In LAST_PUBLISHED: the last one, and earlier ones for when it was not sent. */
var PUBLISHES_KEPT_ = 10;
var NOTHING_SENT_ = 'Nothing was sent to the site. ';
var NOTHING_CHANGED_ = 'Nothing was changed. ';

var SITE_URL_WORDS_ = 'SITE_URL in the Script Properties is missing or wrong. Suhas sets it, see the setup list in the README.';

function checkBeforePublish() {
  publishTask_('Check', 'publish.check', '', function () {
    const check = contentCheck_();
    if (check.problems.length > 0) endWith_('MISTAKES', listOfMistakes_(check.problems) + '\n\nThen choose Check again.');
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
 * ownerTask_ with two things more: a row in Log, and `start`, the words for what is true when something stops it
 * that `work` did not see coming ("Nothing was changed" would say nothing about the site). `work` gives
 * { word, text }, or null when she closed a window.
 */
function publishTask_(title, action, start, work) {
  ownerTask_(title, function (ui) {
    let end;
    let code = 'OK';
    try {
      end = work(ui);
      if (!end) return '';
    } catch (err) {
      code = 'STOPPED';
      end = err && err.tell ? { word: err.word, text: err.tell } : faultInWords_(err, start);
    }
    soft_(function () {
      appendLogRow_({ time: new Date(), action: action, code: code, error: end.word });
    });
    return end.text;
  });
}

function faultInWords_(err, start) {
  const name = err && err.reply ? err.name : '';
  const known = name === 'SITE_URL' ? SITE_URL_WORDS_ : own_(FAULT_WORDS_, name);
  return { word: known ? name : 'UNEXPECTED', text: start + (known || 'Something went wrong at Google. Try again in a minute.') };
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
  const last = soft_(function () {
    return lastPublish_(rows);
  }, null);
  const question =
    changesInWords_(wanted.settings, last) + '\n' + reviewsInWords_(wanted.reviews) + '\n\nPut this on ' + siteInWords_() + '?';
  if (!saysYes_(ui, 'Publish', question)) return null;
  const saved = savePublish_(wanted);
  const outcome = callDeploy_(address);
  const isNoted = outcome.result === RESULTS_.notSent ? takeBack_(saved) : setResult_(saved.version, outcome.result);
  if (outcome.result === RESULTS_.notSent && !isNoted) endWith_(outcome.word, outcome.text + '\n\n' + leftRow_(saved.time));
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

/** When "Not sent" could not be written: the row still counts as a publish. */
function leftRow_(time) {
  return (
    'One thing is left: the row of ' + clockTime_(time) + ' in the tab Publish log should say "Not sent" in the column result. ' +
    'Type that there. Google asks whether you are sure: OK is right. Until then the next build of the site may take these settings, or stop.'
  );
}

function wasNotSent_(row) {
  return String(row.result).trim().toLowerCase() === RESULTS_.notSent.toLowerCase();
}

function checkNotTooSoon_(rows) {
  const wait = PUBLISH_WAIT_MINUTES_ * 60 * 1000;
  rows.forEach(function (row) {
    if (wasNotSent_(row) || !isDate_(row.time)) return;
    const age = Date.now() - row.time.getTime();
    if (age < 0 || age >= wait) return;
    const until = clockTime_(new Date(row.time.getTime() + wait));
    endWith_('TOO_SOON', NOTHING_SENT_ + 'A publish started at ' + clockTime_(row.time) + ' already. Choose Publish again after ' + until + '.');
  });
}

/**
 * The snapshot, before the call: the build asks for its version. Everything is read again inside the lock,
 * because the window can have been open for minutes. Gives { version, time, before }, before being what
 * LAST_PUBLISHED held until then, or stops with nothing sent.
 */
function savePublish_(wanted) {
  const props = PropertiesService.getScriptProperties();
  const time = new Date();
  let version = '';
  let before = '';
  try {
    const done = inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
      const tab = openPublishLog_(true);
      const rows = publishRows_(tab);
      checkNotTooSoon_(rows);
      const now = goodContent_();
      if (sortedJson_(now.settings) !== sortedJson_(wanted.settings) || now.reviewsHash !== wanted.reviewsHash) {
        endWith_('CHANGED', NOTHING_SENT_ + 'Settings or Reviews changed while the window was open. Choose Publish again.');
      }
      before = props.getProperty('LAST_PUBLISHED') || '';
      version = newRef_('S', rows.map(function (row) {
        return row.version;
      }), time);
      addRows_(tab, [{ time: time, version: version, snapshot: JSON.stringify(now.settings), result: RESULTS_.started }]);
      SpreadsheetApp.flush();
      const publishes = [{ version: version, hash: hash_(sortedJson_(now.settings)) }].concat(publishesIn_(before));
      props.setProperty('LAST_PUBLISHED', JSON.stringify(publishes.slice(0, PUBLISHES_KEPT_)));
      return true;
    });
    if (!done) stop_(serverError_(true), 'LOCK');
    // What the build will get, asked in the same way.
    const published = soft_(publishedSettings_, null);
    if (!published || published.version !== version) {
      endWith_('LOG_MOVED', NOTHING_SENT_ + 'The new row in the tab Publish log was changed or deleted at that moment. Choose Publish again.');
    }
    return { version: version, time: time, before: before };
  } catch (err) {
    if (!version) throw err;
    // The row may be there: it must say that nothing went out, or the next build takes it.
    if (takeBack_({ version: version, before: before })) throw err;
    return endWith_('LEFT', NOTHING_SENT_ + 'Something went wrong at Google.\n\n' + leftRow_(time) + ' If there is no such row, all is well. Then choose Publish again after three minutes.');
  }
}

/**
 * What LAST_PUBLISHED holds: [{ version, hash }], the last publish first, [] before the first one. The hash is of its
 * settings. The Publish log is only cells, and anybody with the Sheet can change them; nobody changes this by hand.
 * The earlier ones are for when the last one was not sent. Something unreadable counts as a publish without a row.
 */
function publishesIn_(text) {
  if (!text) return [];
  const list = soft_(function () {
    return JSON.parse(text);
  }, null);
  const isGood = Array.isArray(list) && list.length > 0 && list.every(isObject_);
  return isGood ? list : [{ version: '', hash: '' }];
}

/**
 * The row of the last publish that may have reached the site, or null before the first one. It is found by its
 * version and proven by its hash, never by its time or its place. Only when it says "Not sent" does the one before
 * it count, proven in the same way. Stops when a row is gone, is there twice or holds other settings: older or
 * changed prices would go out in silence.
 */
function lastPublish_(rows) {
  const publishes = publishesIn_(PropertiesService.getScriptProperties().getProperty('LAST_PUBLISHED'));
  for (let i = 0; i < publishes.length; i++) {
    const found = rows.filter(function (row) {
      return row.version === publishes[i].version;
    });
    const settings = found.length === 1 ? snapshotOf_(found[0]) : null;
    if (!settings || hash_(sortedJson_(settings)) !== publishes[i].hash) stop_(serverError_(false), 'PUBLISH_LOG');
    if (!wasNotSent_(found[0])) return found[0];
  }
  // None is known. A row that says something else came from another copy of the script, or by hand.
  if (!rows.every(wasNotSent_)) stop_(serverError_(false), 'PUBLISH_LOG');
  return null;
}

/**
 * Nothing went out: the row says "Not sent", and LAST_PUBLISHED is as it was before, unless somebody else has
 * published since. One of the two is enough for the next build. True when the row says so.
 */
function takeBack_(saved) {
  return setResult_(saved.version, RESULTS_.notSent, function () {
    const props = PropertiesService.getScriptProperties();
    const last = publishesIn_(props.getProperty('LAST_PUBLISHED'))[0];
    if (last && last.version === saved.version) props.setProperty('LAST_PUBLISHED', saved.before);
  });
}

/**
 * Writes the result in the row of this version, wherever it is now. Is it true now that no row of this version says
 * something else? A row that is gone, or is there twice, needs nothing more. `also` runs in the same lock.
 */
function setResult_(version, result, also) {
  return soft_(function () {
    return inLock_(NUMBERS_.lockWaitSeconds * 1000, function () {
      if (also) soft_(also);
      const tab = openPublishLog_(false);
      const rows = (tab ? publishRows_(tab) : []).filter(function (row) {
        return row.version === version;
      });
      if (rows.length === 1) setCells_(tab, rows[0].row, { result: result });
      SpreadsheetApp.flush();
      return rows.length < 2;
    }) === true;
  }, false);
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
        'It is not known whether publishing started: no clear answer came from Cloudflare. Choose Is it live? in ten minutes. ' +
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
      'Choose Is it live? in ten minutes.',
  };
}

/* ------------------------------ The Publish log tab ------------------------------ */

/** The tab, or null when it is not there yet and `mayMake` is false. mayMake only inside the lock. */
function openPublishLog_(mayMake) {
  const name = 'Publish log';
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName(name);
  const isNew = !sheet || sheet.getLastRow() === 0;
  if (isNew && !mayMake) return null;
  if (isNew) makeLogTab_(sheet || book.insertSheet(name), name);
  else if (!hasRightColumns_(sheet, name)) {
    endWith_(
      'LOG_TAB',
      'Nothing was done: the first row of the tab Publish log was changed. Undo that change, or rename the tab: then Publish makes a new one. Until then no new build of the site works.',
    );
  }
  return { name: name, sheet: sheet || book.getSheetByName(name) };
}

function makeLogTab_(sheet, name) {
  fillNewTab_(sheet, name);
  soft_(function () {
    protectColumns_(sheet, name); // only a help against slips
  });
}

/**
 * For the build (site.export): { version, settings } of the last publish that may have reached the site, or null
 * before the first one. When there was one and it cannot be proven, this stops with an answer that stops the build
 * too: the site then stays as it is, and does not go back to older prices.
 */
function publishedSettings_() {
  const name = 'Publish log';
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  const isThere = sheet && sheet.getLastRow() > 0;
  if (isThere && !hasRightColumns_(sheet, name)) stop_(serverError_(false), 'SETUP');
  const row = lastPublish_(isThere ? publishRows_({ name: name, sheet: sheet }) : []);
  if (!row) return null;
  // It was allowed when she published. The rules can be stricter since.
  const settings = snapshotOf_(row);
  if (settingsProblems_(settings).length > 0 || personalLabels_(settings).length > 0) stop_(serverError_(false), 'SETTINGS');
  return { version: row.version, settings: settings };
}

/** Rows with a version, in the order of the tab. */
function publishRows_(tab) {
  return readRows_(tab, TABS_['Publish log']).filter(function (row) {
    return typeof row.version === 'string' && row.version !== '';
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
  return key === 'giftMessage.maxLength' ? value + ' characters' : '\u20b9' + value;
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
