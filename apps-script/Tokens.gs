/** Hashes and tokens (LLD-06 sections 3 and 5). */

function hashBytes_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
}

/** SHA-256 as 43 characters of base64url. */
function hash_(text) {
  return Utilities.base64EncodeWebSafe(hashBytes_(text)).replace(/=+$/, '');
}

/** Hash of a payload as it came in. The order of the names in an object does not matter. */
function payloadHash_(payload) {
  return hash_(sortedJson_(payload));
}

function sortedJson_(value) {
  if (Array.isArray(value)) return '[' + value.map(sortedJson_).join(',') + ']';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  const parts = Object.keys(value)
    .sort()
    .map(function (k) {
      return JSON.stringify(k) + ':' + sortedJson_(value[k]);
    });
  return '{' + parts.join(',') + '}';
}

/**
 * A token of 22 characters for one purpose ("claim", "pay" or "upload"), one ID and, for a photo, one
 * index. The same every time, so none is stored. Without a good secret nothing is saved or shown.
 */
function token_(purpose, id, index) {
  const text = [purpose, id, index].join('|');
  const bytes = Utilities.computeHmacSha256Signature(text, tokenSecret_(), Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(bytes.slice(0, 16)).replace(/=+$/, '');
}

function tokenSecret_() {
  const secret = PropertiesService.getScriptProperties().getProperty('PAY_TOKEN_SECRET');
  if (!secret || secret.length < NUMBERS_.secretMinLength) stop_(serverError_(false), 'SECRET');
  return secret;
}

/** Compares two texts without stopping at the first difference. */
function sameText_(wanted, given) {
  if (typeof wanted !== 'string' || typeof given !== 'string' || wanted.length !== given.length) return false;
  let different = 0;
  for (let i = 0; i < wanted.length; i++) different |= wanted.charCodeAt(i) ^ given.charCodeAt(i);
  return different === 0;
}

/** Stops when a token is wrong. Only wrong ones are counted, so a right one always goes on. */
function checkToken_(action, wanted, given) {
  if (sameText_(wanted, given)) return;
  const isPast = take_('token.wrong', action, 1) === 0;
  stop_(isPast ? error_('RATE_LIMITED') : notFound_(action), 'TOKEN');
}
