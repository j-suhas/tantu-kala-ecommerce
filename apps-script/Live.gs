/**
 * "Is it live?" (LLD-07 section 5): what does the site show, compared with the Publish log? It only says yes when
 * the version, the source and the prices all fit. It looks and never publishes.
 */

var BUILD_SOURCES_ = ['sheet', 'fallback', 'defaults', 'sample'];
/** After this long a build has failed. */
var BUILD_MINUTES_ = 10;

function isItLive() {
  publishTask_('Is it live?', 'publish.live', 'It could not be seen what the site shows. ', isItLive_);
}

function isItLive_() {
  const url = siteUrl_();
  const tab = openPublishLog_(false);
  const rows = tab ? publishRows_(tab) : [];
  const build = readBuild_(url);
  checkSource_(build);
  const place = isTestCopy_() ? 'The TEST site' : 'The live site';
  if (rows.length === 0) {
    endWith_('NEVER', 'Nothing was published from this Sheet yet, so there is nothing to compare. Choose Publish to put Settings and Reviews on the site.');
  }
  const last = newestRow_(rows);
  if (build.settingsVersion !== last.version) return endWith_.apply(null, notTheLast_(rows, last, build.settingsVersion, place));

  const snapshot = snapshotOf_(last);
  if (!snapshot) endWith_('SNAPSHOT', 'The site has the last version, but its snapshot in the tab Publish log cannot be read, so the prices were not compared. Choose Publish again.');
  const shown = readShownSettings_(url, build);
  if (changedKeys_(shown, snapshot).length > 0) {
    endWith_(
      'OTHER_SETTINGS',
      'No. ' + place + ' was built, but Settings was changed before the build read it. The site shows now:\n' +
        changeLines_(shown, snapshot).join('\n') + '\n\n"was" is what you published. Look at Settings, then choose Publish.',
    );
  }
  if (last.result !== RESULTS_.live) setResult_(last.version, RESULTS_.live);
  return { word: 'LIVE', text: 'Yes. ' + place + ' shows what was published on ' + dayAndTime_(last.time) + '.' + notPublishedYet_(snapshot) };
}

/** Why the site has another version than the last publish, as [word, text]. */
function notTheLast_(rows, last, version, place) {
  if (settingsVersion_() !== last.version) {
    return [
      'LOG_ORDER',
      'No. The newest publish is not the last row of the tab Publish log, so the site gets an old version. ' +
        'Sort that tab by the column time, oldest first, and take out rows of your own. Then choose Publish.',
    ];
  }
  const shown = rows.filter(function (row) {
    return row.version === version;
  })[0];
  const old = shown ? place + ' shows the publish of ' + dayAndTime_(shown.time) + '.' : place + ' shows a version that this Sheet does not know.';
  if (last.result === RESULTS_.notSent) {
    return ['NOT_SENT', 'No. The publish of ' + dayAndTime_(last.time) + ' was not sent. ' + old + ' Choose Publish.'];
  }
  // A time typed by hand can lie ahead, or be none: then nobody knows how long ago it was.
  const age = isDate_(last.time) ? Math.floor((Date.now() - last.time.getTime()) / 60000) : -1;
  if (age >= 0 && age < BUILD_MINUTES_) {
    return ['NOT_YET', 'Not yet. ' + old + ' The publish of ' + dayAndTime_(last.time) + ' is still being built. Choose Is it live? again in a few minutes.'];
  }
  return [
    'NOT_ARRIVED',
    'No. ' + old + ' The publish of ' + dayAndTime_(last.time) + ' did not arrive' + (age >= 0 ? ' in ' + age + ' minutes' : '') + ', so its build probably failed. ' +
      'Choose Check, correct what it names, then Publish. If this comes back, Suhas has to look at the builds at Cloudflare and at SITE_URL, see the README.',
  ];
}

/** Stops when the site was built with anything else than the Sheet (R-49). */
function checkSource_(build) {
  if (build.source === 'fallback') {
    endWith_(
      'FALLBACK',
      'No. The site was built without this Sheet, because the Sheet did not answer. It has the default prices and no reviews. Choose Publish to build it again.',
    );
  }
  if (build.source === 'defaults') {
    endWith_(
      'DEFAULTS',
      'No. The site is not connected to this Sheet. It has the default prices and no reviews, and Publish cannot change that. ' +
        'Suhas has to set BUILD_TOKEN at Cloudflare, see the README.',
    );
  }
  if (build.source === 'sample') {
    endWith_('SAMPLE', 'No. The site was built with made-up prices and reviews. Tell Suhas now: this must not stay online. See the README.');
  }
}

/** What waits in Settings, as a sentence. Only a help, so a fault here says nothing. */
function notPublishedYet_(snapshot) {
  return soft_(function () {
    const names = changedKeys_(settingsInTab_().settings, snapshot).map(function (key) {
      return SETTING_WORDS_[key];
    });
    if (names.length === 0) return '';
    return '\n\nChanged in Settings and not published yet: ' + names.join(', ') + '. Choose Publish when you want that on the site.';
  }, '');
}

/* ------------------------------ Asking the site ------------------------------ */

/** One page of the site as an object, or a stop. Nothing of the answer or of the fault is repeated. */
function readPage_(url, isRight) {
  const answer = soft_(function () {
    // A new address each time, so that no copy on the way answers.
    const response = UrlFetchApp.fetch(url + '?t=' + Date.now(), { muteHttpExceptions: true });
    const code = response.getResponseCode();
    return { code: code, body: code === 200 ? response.getContentText() : '' };
  }, null);
  const start = 'It could not be seen what the site shows. ';
  if (!answer || answer.code >= 500) endWith_('SITE_AWAY', start + 'It does not answer now. That says nothing about the publish. Try again in a few minutes.');
  const page = soft_(function () {
    return JSON.parse(answer.body);
  }, null);
  if (isObject_(page) && isRight(page)) return page;
  return endWith_(
    'SITE_OTHER',
    start + 'It answers, but not as this shop should. Try again in a few minutes. If this comes back, Suhas has to look at SITE_URL in the Script Properties, see the README.',
  );
}

function readBuild_(url) {
  return readPage_(url + '/build.json', function (page) {
    const isName = function (value) {
      return cleanValue_(value, ENVELOPE_.buildId) !== null;
    };
    return isName(page.buildId) && isName(page.settingsVersion) && BUILD_SOURCES_.indexOf(page.source) !== -1;
  });
}

/** The settings customers pay by now. */
function readShownSettings_(url, build) {
  const page = readPage_(url + '/pricing.json', function (list) {
    return isObject_(list.settings);
  });
  if (page.buildId !== build.buildId) {
    endWith_('CHANGING', 'The site is being changed at this moment. Choose Is it live? again in a minute.');
  }
  return page.settings;
}
