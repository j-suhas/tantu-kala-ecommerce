/**
 * "Is it live?" (LLD-07 section 5): what does the site show, compared with the Publish log? It only says yes when
 * the version, the source and the prices all fit. It looks and never publishes.
 */

var BUILD_SOURCES_ = ['sheet', 'fallback', 'defaults', 'sample'];
/** After this long a build has failed. The windows and the README name the same time. */
var BUILD_MINUTES_ = 10;
/** A build that ends so soon after a publish was running before it, and asked the Sheet too early. */
var EARLY_MINUTES_ = 2;

function isItLive() {
  publishTask_('Is it live?', 'publish.live', 'It could not be seen what the site shows. ', isItLive_);
}

function isItLive_() {
  const url = siteUrl_();
  const tab = openPublishLog_(false);
  const rows = tab ? publishRows_(tab) : [];
  const place = isTestCopy_() ? 'The TEST site' : 'The live site';
  const last = provenPublish_(rows, place);
  if (!last) {
    // Whatever the site says now, also nothing, her step is the same. Only made-up data is worse.
    checkNotSample_(soft_(function () {
      return readBuild_(url);
    }, null));
    endWith_('NEVER', 'Nothing was published from this Sheet yet, so the site has no settings and no reviews from it. Choose Publish to put them on the site.');
  }
  const build = readBuild_(url);
  checkNotSample_(build);
  // Before the first published build is online, the site has the default prices as a matter of course.
  if (isAfter_(build, last)) checkReadSheet_(build);
  checkLastTryWasSent_(rows, last, build, place);
  if (build.source !== 'sheet' || build.settingsVersion !== last.version) endWith_.apply(null, notTheLast_(rows, last, build, place));

  const snapshot = snapshotOf_(last);
  const shown = readShownSettings_(url, build);
  if (changedKeys_(shown, snapshot).length > 0) {
    endWith_(
      'OTHER_SETTINGS',
      'No. ' + place + ' has the last version, but other values than its row in the tab Publish log. The site shows now:\n' +
        changeLines_(shown, snapshot).join('\n') + '\n\n"was" is what the log says. Look at Settings, then choose Publish.',
    );
  }
  if (last.result !== RESULTS_.live) setResult_(last.version, RESULTS_.live);
  return { word: 'LIVE', text: 'Yes. ' + place + ' shows what was published on ' + dayAndTime_(last.time) + '.' + notPublishedYet_(snapshot) };
}

/** The publish that a build gets, chosen in the same way, or null before the first one. */
function provenPublish_(rows, place) {
  try {
    return lastPublish_(rows);
  } catch (err) {
    if (!err || err.name !== 'PUBLISH_LOG') throw err;
    return endWith_(
      'PUBLISH_LOG',
      'It cannot be said. The row of the last publish in the tab Publish log was changed, copied or deleted. ' +
        place + ' stays as it is, and no new build of it works until you publish again. Look at Settings, then choose Publish.',
    );
  }
}

/** Stops when the newest row is later than the last publish and says "Not sent": what she wanted last is not there. */
function checkLastTryWasSent_(rows, last, build, place) {
  const failed = rows.filter(function (row) {
    return wasNotSent_(row) && isDate_(row.time) && isDate_(last.time) && row.time > last.time && row.time.getTime() <= Date.now();
  });
  if (failed.length === 0) return;
  const newest = failed.reduce(function (a, b) {
    return b.time > a.time ? b : a;
  });
  endWith_('NOT_SENT', 'No. The publish of ' + dayAndTime_(newest.time) + ' was not sent. ' + shownPublish_(rows, build, place) + ' Choose Publish.');
}

function shownPublish_(rows, build, place) {
  if (build.source !== 'sheet') return place + ' shows the default prices and no reviews.';
  const shown = rows.filter(function (row) {
    return row.version === build.settingsVersion;
  })[0];
  return shown ? place + ' shows the publish of ' + dayAndTime_(shown.time) + '.' : place + ' shows a version that this Sheet does not know.';
}

/** Why the site has another version than the last publish, as [word, text]. */
function notTheLast_(rows, last, build, place) {
  const old = shownPublish_(rows, build, place) + ' ';
  const day = dayAndTime_(last.time);
  const isStarted = [RESULTS_.sent, RESULTS_.live].indexOf(last.result) !== -1;
  // A time typed by hand can lie ahead, or be none: then nobody knows how long ago it was.
  const age = ageOf_(last);
  if (age >= 0 && age < BUILD_MINUTES_) {
    const until = clockTime_(new Date(last.time.getTime() + BUILD_MINUTES_ * 60000));
    const state = isStarted ? 'The publish of ' + day + ' is still being built.' : 'It is not known whether the publish of ' + day + ' started.';
    return ['NOT_YET', 'Not yet. ' + old + state + ' Choose Is it live? again after ' + until + '.'];
  }
  const inTime = age >= 0 ? ' in ' + age + ' minutes' : '';
  return [
    'NOT_ARRIVED',
    'No. ' + old +
      (isStarted
        ? 'The publish of ' + day + ' did not arrive' + inTime + ', so its build probably failed. '
        : 'It is not known whether the publish of ' + day + ' started, and nothing of it arrived' + inTime + '. ') +
      'Choose Check, correct what it names, then Publish. If this comes back, Suhas has to look at the builds at Cloudflare and at SITE_URL, see the README.',
  ];
}

/** Whole minutes since this publish, or -1 when its time says nothing. */
function ageOf_(row) {
  return isDate_(row.time) ? Math.floor((Date.now() - row.time.getTime()) / 60000) : -1;
}

/** Is this a build that could have asked for this publish? */
function isAfter_(build, last) {
  const age = ageOf_(last);
  if (age < 0) return false;
  const early = age < BUILD_MINUTES_ ? EARLY_MINUTES_ * 60000 : 0;
  return Date.parse(build.builtAt) >= last.time.getTime() + early;
}

/** Stops when a build after the last publish has nothing from the Sheet, and says why (R-49). */
function checkReadSheet_(build) {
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
        'Suhas has to set BUILD_TOKEN at Cloudflare, see the README. Choose Publish after that.',
    );
  }
}

function checkNotSample_(build) {
  if (build && build.source === 'sample') {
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
    return isName(page.buildId) && isName(page.settingsVersion) && !isNaN(Date.parse(page.builtAt)) && BUILD_SOURCES_.indexOf(page.source) !== -1;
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
