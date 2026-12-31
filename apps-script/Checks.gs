/** Cleaning and checking every field of a message (LLD-05 section 4a), from the table in Contract.gs. */

function isObject_(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** The value of an object's own field. "constructor" and the like, which every object has, give nothing. */
function own_(object, name) {
  return Object.prototype.hasOwnProperty.call(object, name) ? object[name] : undefined;
}

function matches_(rule, text) {
  return new RegExp(RULES_[rule], 'u').test(text);
}

/** Tidies text: invisible characters and outer spaces go. Nothing visible left gives ''. */
function clean_(value, rule) {
  let v = value.replace(/\t/g, ' ').replace(/\r\n?/g, '\n');
  if (rule !== 'text') v = v.replace(/\n/g, ' ');
  v = v.replace(new RegExp(CLEAN_REMOVE_, 'gu'), '').trim();
  return new RegExp(CLEAN_VISIBLE_, 'u').test(v) ? v : '';
}

/** One value after cleaning, or null when it breaks its limit. '' is text with nothing visible in it. */
function cleanValue_(value, spec) {
  const inRange = function (n) {
    return n >= spec.min && n <= spec.max;
  };
  if (spec.rule === 'bool') return typeof value === 'boolean' ? value : null;
  if (spec.rule === 'whole') return Number.isSafeInteger(value) && inRange(value) ? value : null;
  if (typeof value !== 'string') return null;
  let text = value;
  if (['line', 'text', 'name'].indexOf(spec.rule) !== -1) {
    text = clean_(value, spec.rule);
    if (text === '') return '';
  }
  if (!inRange(text.length) || !matches_(spec.rule, text)) return null;
  if (spec.rule === 'date' && !isRealDay_(text)) return null;
  if (spec.rule === 'time' && (!isRealDay_(text.slice(0, 10)) || isNaN(Date.parse(text)))) return null;
  return text;
}

/** Marathi digits as 0 to 9. Each stays one sign, so a place in the text stays the same place. */
function plainDigits_(value) {
  return String(value).replace(/[\u0966-\u096F]/g, function (digit) {
    return String(digit.charCodeAt(0) - 0x0966);
  });
}

/** Holds an @, ten digits of any script with only signs or spaces between them, or an order reference (R-27). */
function looksPersonal_(text) {
  return /@/.test(text) || /(?:\p{Nd}[\s.()\/_-]*){10}/u.test(text) || /TK-\d{6}/i.test(text);
}

/**
 * A new object with only the fields the action lists, cleaned. Stops with INVALID_FIELD at the first bad
 * one. A field that is needed only in some cases ("unless …") is for the handler to check.
 */
function readFields_(payload, action) {
  return readGroup_(payload, '', '', ACTIONS_[action].fields);
}

function badField_(at) {
  stop_(error_('INVALID_FIELD', { field: at }), 'FIELD');
}

function readGroup_(value, path, at, specs) {
  const out = {};
  namesIn_(specs, path).forEach(function (name) {
    const childPath = path ? path + '.' + name : name;
    const childAt = at ? at + '.' + name : name;
    const given = isObject_(value) ? own_(value, name) : undefined;
    let read;
    if (specs[childPath]) read = readValue_(given, childPath, childAt, specs);
    else if (childPath === 'source') read = isObject_(given) ? readGroup_(given, childPath, childAt, specs) : undefined;
    else if (childPath === 'delivery' && given === undefined) read = undefined;
    else read = readGroup_(given, childPath, childAt, specs);
    if (read !== undefined) out[name] = read;
  });
  return out;
}

/** The names right below a path in the table: for 'customer' that is name, phone, address, … */
function namesIn_(specs, path) {
  const start = path ? path + '.' : '';
  const names = [];
  Object.keys(specs).forEach(function (key) {
    if (key.indexOf(start) !== 0) return;
    const name = key.slice(start.length).split(/[.[]/)[0];
    if (names.indexOf(name) === -1) names.push(name);
  });
  return names;
}

function readValue_(given, path, at, specs) {
  const spec = specs[path];
  if (given === undefined) return spec.needed === 'yes' ? badField_(at) : undefined;
  if (spec.rule === 'map') return readMap_(given, path, at, specs);
  if (spec.rule === 'list') {
    if (!Array.isArray(given) || given.length < spec.min || given.length > spec.max) badField_(at);
    return given.map(function (v, i) {
      const one = path + '[]';
      return (specs[one] ? readValue_ : readGroup_)(v, one, at + '[' + i + ']', specs);
    });
  }
  const value = cleanValue_(given, spec);
  // How a visitor arrived is never a reason to refuse an order.
  if (path.indexOf('source.') === 0) return value && !looksPersonal_(value) ? value : undefined;
  if (value === null) badField_(at);
  if (value === '') return spec.needed === 'yes' ? badField_(at) : undefined;
  return value;
}

/** Names are free here, so an error gives only the place of the map, never a name that was sent (R-27). */
function readMap_(given, path, at, specs) {
  const spec = specs[path];
  const names = isObject_(given) ? Object.keys(given) : null;
  if (!names || names.length < spec.min || names.length > spec.max) badField_(at);
  const out = {};
  names.forEach(function (name) {
    if (!cleanValue_(name, specs[path + '.{name}'])) badField_(at);
    const value = cleanValue_(given[name], specs[path + '.*']);
    if (value === null) badField_(at);
    if (value !== '') out[name] = value;
  });
  return out;
}
