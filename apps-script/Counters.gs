/**
 * Counting and the cache (LLD-06 section 2a). A value in CacheService can go early, and tries that arrive
 * together can be missed. That is accepted for these counts. Daily totals of orders come from the Sheet.
 */

/** The only way to a cache name: a fixed word for the use, and caller text only as a hash (R-11). */
function cacheName_(use, text) {
  return 'tk:' + use + ':' + hash_(String(text));
}

function cache_() {
  return CacheService.getScriptCache();
}

/** Keeps a value until `endsAt`, or 6 hours, the longest Google allows. */
function remember_(name, value, endsAt) {
  const seconds = Math.ceil((endsAt - Date.now()) / 1000);
  if (seconds > 0) cache_().put(name, value, Math.min(seconds, 21600));
}

/** Midnight in India at the end of the day of `now`. */
function endOfDay_(now) {
  return Date.parse(indiaDay_(now) + 'T00:00:00+05:30') + 24 * 60 * 60 * 1000;
}

function endOfWindow_(window) {
  if (window === '1 day') return endOfDay_(Date.now());
  return Date.now() + (window === '1 hour' ? 60 : 10) * 60 * 1000;
}

function readCount_(name) {
  const saved = cache_().get(name);
  const counter = saved ? JSON.parse(saved) : null;
  return counter && counter.endsAt > Date.now() ? counter : null;
}

/** Adds to a count. The window starts with the first one and never gets longer. */
function addCount_(name, window, n) {
  const counter = readCount_(name) || { count: 0, endsAt: endOfWindow_(window) };
  counter.count += n;
  remember_(name, JSON.stringify(counter), counter.endsAt);
}

/** Is everything that `limit` allows used up? `text` says whose count it is, '' for everybody's. */
function isPast_(limit, text) {
  const counter = readCount_(cacheName_(limit, text));
  return counter !== null && counter.count >= LIMITS_[limit].count;
}

/**
 * Uses up to `n` of what is left and gives how many that were. A refused try saves the count again too: the
 * cache forgets after 6 hours, and a cap of a day would then start over.
 */
function take_(limit, text, n) {
  const name = cacheName_(limit, text);
  const counter = readCount_(name);
  const allowed = Math.max(0, Math.min(n, LIMITS_[limit].count - (counter ? counter.count : 0)));
  addCount_(name, LIMITS_[limit].window, allowed);
  return allowed;
}

/** Runs `work`; a fault gives `otherwise`. For help that an order can do without. */
function soft_(work, otherwise) {
  try {
    return work();
  } catch (err) {
    return otherwise;
  }
}

/** After a daily total is reached: refuse later messages of the day of `now` without the Sheet or the lock. */
function markDayFull_(limit, now) {
  remember_(cacheName_('full', limit), indiaDay_(now), endOfDay_(now));
}

function isDayFull_(limit) {
  return cache_().get(cacheName_('full', limit)) === indiaDay_(Date.now());
}

/** After a reset of the test Sheet the totals start again. */
function forgetTotals_() {
  Object.keys(LIMITS_).forEach(function (limit) {
    cache_().remove(cacheName_(limit, ''));
    cache_().remove(cacheName_('full', limit));
  });
  cache_().remove(cacheName_('priceList', ''));
}
