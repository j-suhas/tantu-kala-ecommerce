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
    addRows_('Log', rows.slice(0, allowed));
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
  // The last publish, never the open tab: a build can start at any time, and she may be in the middle of a change.
  const published = publishedSettings_();
  // The build then takes the values of the repository and no reviews, as when the Sheet does not answer.
  if (!published) stop_(serverError_(true), 'NOT_PUBLISHED');
  return ok_({ settingsVersion: published.version, settings: published.settings, reviews: publicReviews_(run) });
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
    const isPersonal = [review.text || '', name || ''].some(function (text) {
      return looksPersonal_(text) || showsPerson_(text);
    });
    if (isGood && !isPersonal) reviews.push(review);
    else run.error = 'REVIEW_LEFT_OUT';
  });
  return reviews.slice(-500);
}
