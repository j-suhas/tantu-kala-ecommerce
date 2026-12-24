/** The small actions: event.log, campaign.remaining and site.export. */

/* ------------------------------ event.log ------------------------------ */

/** Keeps the listed events and fields and drops the rest, also a value that looks personal (R-27). */
function logEvents_(message, run) {
  run.kind = 'silent'; // the events are the rows; the message itself gets none
  const given = own_(message.payload, 'events');
  const max = ACTIONS_['event.log'].fields.events.max;
  const rows = (Array.isArray(given) ? given.slice(0, max) : [])
    .map(function (event) {
      return eventRow_(event, run);
    })
    .filter(Boolean);
  if (rows.length > 0) {
    const allowed = take_('event.day', '', rows.length);
    if (allowed === 0) stop_(error_('RATE_LIMITED'), 'EVENT_DAY');
    rows.slice(0, allowed).forEach(appendLogRow_);
  }
  return ok_({ ok: true });
}

/** A Log row, or null for an event that is not on the list or has no real time. */
function eventRow_(event, run) {
  if (!isObject_(event)) return null;
  const specs = ACTIONS_['event.log'].fields;
  const read = function (value, field) {
    const v = cleanValue_(value, specs['events[].' + field]);
    const ownRuleOnly = field === 'at' || field === 'buildId';
    // A page or filter has no long numbers: eight digits, also with signs between them, may be a phone.
    if (v && (field === 'page' || field === 'filters[]') && /(\d[^A-Za-z0-9]*){8}/.test(v)) return '';
    return v && (ownRuleOnly || !looksPersonal_(v)) ? v : '';
  };
  const get = function (field) {
    return read(own_(event, field), field);
  };
  const name = get('name');
  const at = get('at');
  if (!name || !at) return null;
  // A phone with a wrong clock: more than an hour ahead, or more than 7 days old.
  const age = run.startedAt - Date.parse(at);
  const isNear = age >= -60 * 60 * 1000 && age <= 7 * 24 * 60 * 60 * 1000;
  const given = own_(event, 'filters');
  const filters = Array.isArray(given) && given.length <= specs['events[].filters'].max ? given : [];
  const details = [get('page'), get('action'), get('browser')].concat(
    filters.map(function (f) {
      return read(f, 'filters[]');
    }),
  );
  return {
    time: new Date(isNear ? at : run.startedAt),
    action: name,
    code: get('code'),
    buildId: get('buildId') || run.buildId,
    error: details.filter(Boolean).join(' '),
  };
}

/* ------------------------------ campaign.remaining ------------------------------ */

/** No campaign has a capacity on the server yet: L2-2 owns that (R-20, R-21). */
function campaignRemaining_(message) {
  readLookup_(message, 'campaign.remaining');
  if (take_('campaign.all', '', 1) === 0) stop_(error_('RATE_LIMITED'), 'CAMPAIGN_ALL');
  return error_('NOT_FOUND');
}

/* ------------------------------ site.export ------------------------------ */

/** Public settings and approved reviews, for the build only (R-47). The token comes before any Sheet read. */
function exportSite_(message, run) {
  const given = readLookup_(message, 'site.export').buildToken;
  const wanted = PropertiesService.getScriptProperties().getProperty('BUILD_TOKEN');
  const isSetUp = cleanValue_(wanted, ACTIONS_['site.export'].fields.buildToken) !== null;
  if (!isSetUp || !sameText_(wanted, given)) {
    const isPast = take_('token.wrong', 'site.export', 1) === 0;
    stop_(error_(isPast ? 'RATE_LIMITED' : 'NOT_FOUND'), 'TOKEN');
  }
  const settings = readSettings_();
  if (!settings) stop_(serverError_(false), 'SETTINGS');
  return ok_({ settingsVersion: settingsVersion_(), settings: settings, reviews: publicReviews_(run) });
}

/**
 * The Settings tab as an object with the listed fields only, or null when one is missing, doubled or not
 * allowed. The two lists of offers are JSON text in their cell until PB-2 decides how they are written.
 */
function readSettings_() {
  const rows = readRows_(openTab_('Settings'), ['key', 'value']);
  const built = {};
  const isGood = Object.keys(SETTINGS_FIELDS_).every(function (path) {
    if (path.indexOf('[]') !== -1) return true;
    const found = rows.filter(function (row) {
      return row.key === path;
    });
    if (found.length !== 1) return false;
    const names = path.split('.');
    built[names[0]] = built[names[0]] || {};
    built[names[0]][names[1]] =
      SETTINGS_FIELDS_[path].rule === 'list'
        ? soft_(function () {
            return JSON.parse(found[0].value);
          })
        : found[0].value;
    return true;
  });
  if (!isGood) return null;
  let settings;
  try {
    settings = readGroup_(built, '', '', SETTINGS_FIELDS_);
  } catch (err) {
    if (err && err.reply) return null;
    throw err;
  }
  return settingsAreGood_(settings) && offersFit_(settings) ? settings : null;
}

/** What one value alone cannot show: the bulk hint comes before the quote limit, and nothing is there twice. */
function offersFit_(settings) {
  const isUnique = function (list, name) {
    return list.every(function (x, i) {
      return !list.slice(0, i).some(function (y) {
        return y[name] === x[name];
      });
    });
  };
  if (settings.cart.bulkPitchQty >= settings.cart.quoteAboveQty) return false;
  return isUnique(settings.offers.auto, 'minGoods') && isUnique(settings.offers.codes, 'code');
}

/** The version in the last row of the Publish log, which PB-2 makes; "none" before that. */
function settingsVersion_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Publish log');
  if (!sheet || sheet.getLastRow() < 2) return 'none';
  const head = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const column = head.indexOf('version') + 1;
  const version = column ? String(sheet.getRange(sheet.getLastRow(), column).getValue()) : '';
  return cleanValue_(version, ENVELOPE_.buildId) || 'none';
}

/** Rows with a real TRUE in approved and consent, and a product. The newest ones when there are too many. */
function publicReviews_(run) {
  const columns = ['createdAt', 'productSlug', 'rating', 'text', 'displayName', 'consent', 'approved'];
  const specs = ACTIONS_['review.create'].fields;
  const reviews = [];
  readRows_(openTab_('Reviews'), columns).forEach(function (row) {
    if (row.approved !== true || row.consent !== true || row.productSlug === '') return;
    const review = {
      productSlug: cleanValue_(row.productSlug, ACTIONS_['order.create'].fields['items[].slug']),
      rating: cleanValue_(row.rating, specs.rating),
      text: cleanValue_(row.text, specs.text),
    };
    const name = row.displayName === '' ? '' : cleanValue_(row.displayName, specs.displayName);
    if (name) review.displayName = name;
    review.date = isDate_(row.createdAt) ? indiaDay_(row.createdAt) : null;
    const isGood = review.productSlug && review.rating && review.text && review.date && name !== null;
    // A phone or an email in a public review is never meant, and it would stop the whole build.
    if (isGood && !looksPersonal_(review.text) && !looksPersonal_(name)) reviews.push(review);
    else run.error = 'REVIEW_LEFT_OUT';
  });
  return reviews.slice(-500);
}
