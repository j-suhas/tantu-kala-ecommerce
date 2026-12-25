/**
 * The price list: SITE_URL/pricing.json (LLD-06 section 3, THREATS R-02). It is fetched again after a few
 * minutes. The last good one stays in the cache for up to 6 hours, and in the PriceList tab, because a
 * flood of messages can empty the cache. A list with bad settings is never kept, so it cannot replace a good one.
 */

/**
 * Gives { list, isFresh, isOld, mayFetchAgain }. isFresh: the site gave this list when it was last asked. isOld: the script could not get a fresh list, and the page of this
 * message comes from another build, so the page may be right where the list says no. `isMismatch`: the order
 * does not fit the list this gave before, and mayFetchAgain was true: fetch now.
 */
function priceList_(run, isMismatch) {
  const url = siteUrl_();
  // state: what the last fetch gave. { triedAt, okAt, last: 'ok', 'down' or 'bad', hash, buildId, parts }
  let state = soft_(readPriceState_, null);
  let list = null;
  let isFresh = false;
  const fetchNow = function () {
    // The time of the try goes first, so that messages that come during the fetch do not all fetch too.
    soft_(function () {
      rememberPrices_(nextState_(state, { last: state ? state.last : 'down' }));
    });
    const fetched = fetchPrices_(url);
    state = nextState_(state, fetched);
    list = fetched.list || null;
    isFresh = list !== null;
    soft_(function () {
      rememberPrices_(state, fetched.text);
    });
    if (list) {
      // Written after the reply is known: it needs the lock, and the order goes first.
      run.after.push(function () {
        savePrices_(fetched.text, fetched.list.buildId);
      });
    }
  };
  if (isMismatch || mustFetch_(state, run.buildId)) fetchNow();
  if (!list) {
    const kept = keptPrices_(state);
    const isLatest = kept !== null && kept.hash === state.hash;
    // The cache lost the latest list before it was in the tab: get it again, once the minute is over.
    if (!isLatest && mayFetch_(state)) fetchNow();
    if (!list) {
      if (!kept) stop_(serverError_(state.last !== 'bad'), 'NO_PRICE_LIST');
      list = kept.list;
      isFresh = isLatest && state.last === 'ok';
    }
  }
  const isPast = function (since) {
    return Date.now() - since >= NUMBERS_.mismatchRefetchSeconds * 1000;
  };
  return {
    list: list,
    isFresh: isFresh,
    isOld: run.buildId !== list.buildId && !(isFresh && !isPast(state.okAt)),
    mayFetchAgain: isPast(state.triedAt),
  };
}

/** SITE_URL from the setup list: an address without a path. http only on the test copy. */
function siteUrl_() {
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty('SITE_URL') || '';
  const start = isTestCopy_() ? '^https?' : '^https';
  if (!new RegExp(start + '://[A-Za-z0-9.-]+(:[0-9]+)?$').test(url)) stop_(serverError_(false), 'SITE_URL');
  return url;
}

function mayFetch_(state) {
  return Date.now() - state.triedAt >= NUMBERS_.priceListRefetchMinutes * 60 * 1000;
}

function mustFetch_(state, buildId) {
  if (!state) return true;
  if (!mayFetch_(state)) return false;
  if (state.last !== 'ok' || buildId !== state.buildId) return true;
  return Date.now() - state.okAt >= NUMBERS_.priceListMinutes * 60 * 1000;
}

/** Gives { last, text, list }: text and list only for a good list. */
function fetchPrices_(url) {
  let text;
  try {
    const response = UrlFetchApp.fetch(url + '/pricing.json', { muteHttpExceptions: true });
    if (response.getResponseCode() !== 200) return { last: 'down' };
    text = response.getContentText();
  } catch (err) {
    return { last: 'down' };
  }
  const feed = soft_(function () {
    return JSON.parse(text);
  }, null);
  if (!isGoodFeed_(feed)) return { last: 'bad' };
  const list = { products: feed.products, settings: feed.settings, buildId: feed.buildId };
  // Plain ASCII, so a list can be cut anywhere and no sign is counted or stored in halves.
  const plain = JSON.stringify(list).replace(/[^\x20-\x7e]/g, function (c) {
    return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4);
  });
  return { last: 'ok', text: plain, list: list };
}

function isGoodFeed_(feed) {
  if (!isObject_(feed) || !Array.isArray(feed.products) || feed.products.length === 0) return false;
  return cleanValue_(feed.buildId, ENVELOPE_.buildId) !== null && settingsAreGood_(feed.settings);
}

function nextState_(state, fetched) {
  const now = Date.now();
  if (!fetched.list) {
    const last = state || { okAt: 0, hash: '', buildId: '', parts: 0 };
    return { triedAt: now, okAt: last.okAt, last: fetched.last, hash: last.hash, buildId: last.buildId, parts: last.parts };
  }
  const parts = Math.ceil(fetched.text.length / 40000);
  return { triedAt: now, okAt: now, last: 'ok', hash: hash_(fetched.text), buildId: fetched.list.buildId, parts: parts };
}

/* ------------------------------ Cache and tab ------------------------------ */

function readPriceState_() {
  const saved = cache_().get(cacheName_('priceList', ''));
  return saved ? JSON.parse(saved) : null;
}

function cutText_(text) {
  const parts = [];
  for (let i = 0; i < text.length; i += 40000) parts.push(text.slice(i, i + 40000));
  return parts;
}

/** Everything stays for 6 hours. How old it is comes from `state`, not from the cache. */
function rememberPrices_(state, text) {
  const until = Date.now() + NUMBERS_.keyCacheHours * 60 * 60 * 1000;
  cutText_(text || '').forEach(function (part, i) {
    remember_(cacheName_('priceListText', i), part, until);
  });
  remember_(cacheName_('priceList', ''), JSON.stringify(state), until);
}

/** The last good list as { list, hash }, from the cache or else from the tab, or null. */
function keptPrices_(state) {
  const cached = soft_(function () {
    let text = '';
    for (let i = 0; i < state.parts; i++) text += cache_().get(cacheName_('priceListText', i)) || '';
    return text && hash_(text) === state.hash ? text : '';
  }, '');
  const text = cached || pricesInTab_(openTab_('PriceList'));
  const list = soft_(function () {
    return JSON.parse(text);
  }, null);
  return isGoodFeed_(list) ? { list: list, hash: hash_(text) } : null;
}

function pricesInTab_(tab) {
  return readRows_(tab, ['part', 'text'])
    .filter(function (row) {
      return row.text !== '';
    })
    .sort(function (a, b) {
      return a.part - b.part;
    })
    .map(function (row) {
      return row.text;
    })
    .join('');
}

/** Puts a new list in the tab. When the lock is busy, a later fetch does it. */
function savePrices_(text, buildId) {
  const tab = openTab_('PriceList');
  if (pricesInTab_(tab) === text) return;
  inLock_(1000, function () {
    const rows = cutText_(text).map(function (part, i) {
      return { part: i + 1, fetchedAt: new Date(), buildId: buildId, text: part };
    });
    replacePriceRows_(tab, rows);
    SpreadsheetApp.flush();
  });
}
