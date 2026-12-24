/**
 * Tantu Kala — order recorder (Google Apps Script Web App)
 * Receives an order from the website, appends a row to a Google Sheet,
 * and emails the team. Free. See apps-script/README.md for deploy steps.
 */

// Per-deployment config lives in Script Properties (Project Settings -> Script
// Properties), so the SAME code runs in the prod and local-test Web Apps with no
// diffs. The literals below are the PROD defaults, used when a property is unset.
//   Prod project : leave properties empty (uses defaults below).
//   Test project : set NOTIFY_EMAIL to your inbox, and SITE_URL to '' (Google
//                  cannot reach http://localhost, so price-verify is skipped).
var PROPS_ = PropertiesService.getScriptProperties();

// The email address(es) to notify on each order (comma-separated). The real inboxes are the default only in
// the live v1 copy, which has neither ENV nor TEST_SHEET_ID. Any other copy without NOTIFY_EMAIL sends
// nothing, also when ENV is misspelt (THREATS R-44).
var NOTIFY_EMAIL =
  PROPS_.getProperty("NOTIFY_EMAIL") ||
  (PROPS_.getProperty("ENV") == null && PROPS_.getProperty("TEST_SHEET_ID") == null
    ? "tantu.kala@gmail.com, sushama.jaybhaye@gmail.com"
    : "");

// Deployed site URL. Used to fetch the authoritative price list (/pricing.json)
// and re-verify the order total server-side. Set to '' (in Script Properties) to
// skip verification — e.g. in the test project, where localhost is unreachable.
var SITE_URL =
  PROPS_.getProperty("SITE_URL") != null
    ? PROPS_.getProperty("SITE_URL")
    : "https://tantukala.embox.in";

// Is the old site's message format still taken? A message without "v" then goes to the v1 code in this
// file. L3-3 removes the path and this switch; from then on such a message gets the fixed refusal of
// LLD-05 section 2a (THREATS R-59).
var V1_ENABLED = true;

/** The web app's entrance. Messages with "v" go to Router.gs. */
function doPost(e) {
  var body = e && e.postData ? e.postData.contents : null;
  var order = V1_ENABLED ? v1Message_(body) : null;
  return order ? v1Post_(order) : routePost_(body);
}

/** The parsed message when it is one of the old site, else null. */
function v1Message_(body) {
  if (typeof body !== "string" || body.length > 600000) return null; // R-17: size before parsing
  try {
    var message = JSON.parse(body);
    var isObject = message !== null && typeof message === "object" && !Array.isArray(message);
    return isObject && !Object.prototype.hasOwnProperty.call(message, "v") ? message : null;
  } catch (err) {
    return null;
  }
}

function v1Post_(order) {
  try {
    // "I've paid" ping from the pay screen — flip the existing row to CLAIMED PAID.
    if (order.action === "claim-paid") return markClaimed_(order.ref);
    // Honeypot: a filled "company" field means a bot — accept silently, don't record.
    if (order.company) return json_({ ok: true });
    var problem = validateOrder_(order);
    if (problem) return json_({ ok: false, error: problem });
    var cfg = fetchPricing_(); // the published price list, or null if unavailable
    var expected = expectedTotal_(order, cfg); // server-verified total (null if unavailable)
    var bad = badLines_(order, cfg);
    // A repeat of an order already recorded (same ref) adds nothing and sends no second email.
    if (appendToSheet_(order, expected, bad)) sendEmail_(order, expected, bad);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/**
 * The v1 orders tab. "Orders" as always, until the v2 tabs are made (migrateTestSheet): then "Orders"
 * has the v2 columns and starts with "ref", and v1 orders go to a tab of their own.
 */
function v1TabName_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Orders");
  var isV2 = sheet && sheet.getLastRow() > 0 && sheet.getRange(1, 1).getValue() === "ref";
  return isV2 ? "Orders v1" : "Orders";
}

// A name: letters and their vowel marks in any script (Devanagari and Tamil matras are marks,
// not letters), the zero-width joiners Marathi conjuncts use, space, dot, apostrophes, hyphen.
// Mirror of NAME_RE in src/scripts/checkout.ts — keep in sync (tests/unit/name-rule.test.mjs).
var NAME_RE = /^[\p{L}][\p{L}\p{M}\u200C\u200D\s.'\u2019-]{1,49}$/u;

/**
 * SECURITY T5 (LLD-06 safeCell). Orders are anonymous, and Sheets runs a cell that begins with
 * "=" as a formula. A leading apostrophe keeps the text as text and is not shown in the cell.
 * Anything that is not a number or boolean is turned into text first, so an array or object in
 * the payload cannot slip past the check.
 */
function safeCell_(v) {
  if (v == null || typeof v === "number" || typeof v === "boolean") return v;
  var s = String(v);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

/** Server-side validation so junk/bot POSTs never hit the sheet or inbox. */
function validateOrder_(o) {
  if (!o || typeof o !== "object") return "bad payload";
  if (!o.items || !o.items.length) return "no items";
  if (!(Number(o.subtotal) > 0)) return "bad subtotal";
  var c = o.customer || {};
  if (!NAME_RE.test(String(c.name || ""))) return "bad name"; // blocks digits/@/<> junk
  var phone = String(c.phone || "").replace(/\D/g, "");
  if (phone.length === 12 && phone.indexOf("91") === 0) phone = phone.slice(2);
  if (!/^[6-9]\d{9}$/.test(phone)) return "bad phone";
  if (!/^[1-9]\d{5}$/.test(String(c.pincode || ""))) return "bad pincode";
  if (String(c.address || "").length < 10) return "bad address";
  return "";
}

function doGet() {
  return json_({ ok: true, service: "tantu-kala-order-recorder" });
}

function appendToSheet_(order, expected, bad) {
  // One order at a time, so two taps that arrive together cannot both pass the repeat check.
  // If the lock is not free within 10 s the order is recorded anyway: a second row beats a lost order.
  var lock = typeof LockService !== "undefined" ? LockService.getScriptLock() : null;
  var locked = lock ? lock.tryLock(10000) : false;
  try {
    if (locked) SpreadsheetApp.flush(); // or a read could miss the row of the run that just had the lock
    return appendOrderRow_(order, expected, bad);
  } finally {
    if (locked) lock.releaseLock();
  }
}

function appendOrderRow_(order, expected, bad) {
  var name = v1TabName_();
  var sheet =
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name) ||
    SpreadsheetApp.getActiveSpreadsheet().insertSheet(name);

  if (isRepeat_(sheet, order)) return false;

  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      "Timestamp",
      "Order Ref",
      "Items",
      "Item Count",
      "Subtotal (INR)",
      "Coupon",
      "To Pay (client)",
      "Verified Total",
      "Match?",
      "Name",
      "Phone",
      "Address",
      "Pincode",
      "Note",
      "Status",
    ]);
  }

  var itemsStr = (order.items || [])
    .map(function (i) {
      return oneLine_(i.qty).slice(0, 12) + "x " + oneLine_(i.name) + " @" + oneLine_(i.price).slice(0, 12);
    })
    .join("\n");

  var c = order.customer || {};
  var coupon = order.coupon
    ? order.coupon.percentOff + "% (-" + order.coupon.discount + ")"
    : "";
  // A total can add up and still be wrong (a made-up item, a negative quantity).
  var match = bad.length
    ? "MISMATCH"
    : expected == null
      ? "n/a"
      : Number(expected) === Number(order.payable)
        ? "YES"
        : "MISMATCH";

  var row = [
    istStamp_(order.createdAt),
    order.ref || "",
    itemsStr,
    order.itemCount || "",
    order.subtotal || "",
    coupon,
    order.payable || "",
    expected == null ? "" : expected,
    match,
    c.name || "",
    c.phone || "",
    fullAddress_(c),
    c.pincode || "",
    c.note || "",
    "NEW",
  ];
  sheet.appendRow(row.map(safeCell_)); // every column: T5
  return true;
}

/**
 * True when this exact order is already on the sheet: same ref, amount, name and phone. A double
 * tap or a retry sends it twice. A different order that happens to carry the same ref is still
 * recorded, so a clash never costs the owner an order.
 */
function isRepeat_(sheet, order) {
  var ref = order.ref;
  if (!ref || sheet.getLastRow() < 2) return false;
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var cRef = header.indexOf("Order Ref") + 1;
  var cPay = header.indexOf("To Pay (client)") + 1;
  var cName = header.indexOf("Name") + 1;
  var cPhone = header.indexOf("Phone") + 1;
  if (!cRef || !cPay || !cName || !cPhone) return false;
  var n = sheet.getLastRow() - 1;
  var refs = sheet.getRange(2, cRef, n, 1).getValues();
  var pays = sheet.getRange(2, cPay, n, 1).getValues();
  var names = sheet.getRange(2, cName, n, 1).getValues();
  var phones = sheet.getRange(2, cPhone, n, 1).getValues();
  var name = String((order.customer || {}).name || "");
  var phone = String((order.customer || {}).phone || "");
  for (var i = 0; i < n; i++) {
    if (
      String(refs[i][0]) === String(ref) &&
      String(pays[i][0]) === String(order.payable) &&
      String(names[i][0]) === name &&
      String(phones[i][0]) === phone
    )
      return true;
  }
  return false;
}

/** Customer text on one line, so it cannot start a fake line in the owner's email or sheet. */
function oneLine_(v) {
  return String(v == null ? "" : v).replace(/\s+/g, " ");
}

/**
 * Customer tapped "I've completed the payment": find their order row by ref and
 * advance a still-NEW row to CLAIMED PAID. We never overwrite a status the owner
 * has already moved on (e.g. VERIFIED / SHIPPED), and payment is still confirmed
 * manually before dispatch — this is only a "please check" signal.
 */
function markClaimed_(ref) {
  if (!ref) return json_({ ok: false, error: "no ref" });
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(v1TabName_());
  if (!sheet || sheet.getLastRow() < 2)
    return json_({ ok: false, error: "no orders" });
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var refCol = header.indexOf("Order Ref") + 1;
  var statusCol = header.indexOf("Status") + 1;
  if (!refCol || !statusCol) return json_({ ok: false, error: "bad sheet" });
  var n = sheet.getLastRow() - 1;
  var refs = sheet.getRange(2, refCol, n, 1).getValues();
  var found = false;
  for (var i = 0; i < n; i++) {
    if (String(refs[i][0]) === String(ref)) {
      var cell = sheet.getRange(i + 2, statusCol);
      var cur = String(cell.getValue());
      if (cur === "NEW" || cur === "") cell.setValue("CLAIMED PAID");
      found = true;
    }
  }
  return json_({ ok: found });
}

/**
 * Format an order time as a readable IST string, e.g. "30 Jul 2026, 01:49 AM".
 * The site sends createdAt as an ISO-8601 UTC string; we convert to Asia/Kolkata
 * (+5:30) so the sheet reads in local time. If createdAt is missing or
 * unparseable, we fall back to the server's receipt time — but tag it
 * "(server time)" and log a warning to the Executions log, so the data issue is
 * surfaced instead of silently looking like a freshly placed order.
 */
function istStamp_(iso) {
  var d = iso ? new Date(iso) : new Date();
  var fromClient = iso && !isNaN(d.getTime());
  if (!fromClient) {
    console.warn(
      "istStamp_: unusable createdAt " +
        JSON.stringify(iso) +
        "; using server time",
    );
    d = new Date();
  }
  var out = Utilities.formatDate(d, "Asia/Kolkata", "dd MMM yyyy, hh:mm a");
  return fromClient ? out : out + " (server time)";
}

/** Compose address + city + state for display/records. */
function fullAddress_(c) {
  return [c.address, c.city, c.state]
    .filter(function (x) {
      return x;
    })
    .join(", ");
}

/**
 * Validate + resolve a pincode via India Post (email enrichment only). Wrapped so a
 * slow/failed lookup degrades to "unverified" and never blocks the order.
 * Returns { state:"ok"|"invalid"|"unverified", city, district, stateName, delivery, match }.
 */
function pinCheck_(pincode, typedCity, typedState) {
  var pin = String(pincode || "").trim();
  if (!/^[1-9]\d{5}$/.test(pin)) return { state: "invalid" };
  var data;
  try {
    var resp = UrlFetchApp.fetch(
      "https://api.postalpincode.in/pincode/" + pin,
      {
        muteHttpExceptions: true,
      },
    );
    if (resp.getResponseCode() !== 200) return { state: "unverified" };
    data = JSON.parse(resp.getContentText());
  } catch (e) {
    return { state: "unverified" };
  }
  var rec = data && data[0];
  if (
    !rec ||
    rec.Status !== "Success" ||
    !rec.PostOffice ||
    !rec.PostOffice.length
  ) {
    return { state: "invalid" };
  }
  var pos = rec.PostOffice;
  var district = pos[0].District || "";
  var stateName = pos[0].State || "";
  // City = Block (lowest common locality) -> single/consistent Name -> District.
  var city = pos[0].Block || "";
  if (!city) {
    var names = pos.map(function (p) {
      return p.Name;
    });
    city = names.length === 1 ? names[0] : district;
  }
  // Match "Delivery" and "Delivering" but not "Non-Delivery" / "Non Delivery",
  // so we're resilient to exactly which string India Post returns.
  var delivering = pos.some(function (p) {
    return /^deliver/i.test(String(p.DeliveryStatus || ""));
  });

  // Loose comparison, to avoid false alarms on spelling variants (Pune/Poona etc.).
  var match = "n/a";
  if (String(typedCity || "").trim()) {
    var norm = function (s) {
      return String(s || "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
    };
    var stateOK =
      !typedState ||
      norm(typedState) === norm(stateName) ||
      norm(stateName).indexOf(norm(typedState)) >= 0 ||
      norm(typedState).indexOf(norm(stateName)) >= 0;
    var tokens = pos.map(function (p) {
      return norm(p.Name);
    });
    tokens.push(norm(district), norm(city));
    var tc = norm(typedCity);
    var cityOK = tokens.some(function (t) {
      return t && (t.indexOf(tc) >= 0 || tc.indexOf(t) >= 0);
    });
    match = stateOK && cityOK ? "match" : "mismatch";
  }
  return {
    state: "ok",
    city: city,
    district: district,
    stateName: stateName,
    delivery: delivering ? "Delivering" : "Non-Delivery",
    match: match,
  };
}

/** Tiny UA parser -> "Android · Chrome · mobile". Returns "unknown" if empty. */
function parseUa_(ua) {
  ua = String(ua || "");
  if (!ua) return "unknown";
  var os = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad|iPod/.test(ua)
      ? "iOS"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "?";
  var br = /Edg\//.test(ua)
    ? "Edge"
    : /SamsungBrowser/.test(ua)
      ? "Samsung"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Firefox\//.test(ua)
          ? "Firefox"
          : /Safari\//.test(ua)
            ? "Safari"
            : "?";
  var type = /Mobi|Android|iPhone|iPod/.test(ua)
    ? "mobile"
    : /iPad|Tablet/.test(ua)
      ? "tablet"
      : "desktop";
  return os + " · " + br + " · " + type;
}

/** Friendly name for a referrer host. */
function refSource_(host) {
  host = String(host || "").toLowerCase();
  if (!host) return "direct";
  if (host.indexOf("instagram") >= 0) return "Instagram (" + host + ")";
  if (host.indexOf("facebook") >= 0) return "Facebook (" + host + ")";
  if (
    host.indexOf("t.co") >= 0 ||
    host.indexOf("twitter") >= 0 ||
    host === "x.com"
  )
    return "X/Twitter (" + host + ")";
  if (host.indexOf("whatsapp") >= 0 || host.indexOf("wa.me") >= 0)
    return "WhatsApp (" + host + ")";
  if (host.indexOf("google") >= 0) return "Google (" + host + ")";
  return host;
}

/**
 * What the browser said about itself, for the owner's email. A stranger can write anything here, so a
 * web address must not turn into something to click: "www.x.com" becomes "www[.]x[.]com".
 */
function noLink_(v) {
  return oneLine_(v)
    .replace(/[^\w .~+()\/-]/g, " ")
    .replace(/\/\/+/g, "/")
    .replace(/\./g, "[.]");
}

function sendEmail_(order, expected, bad) {
  if (!NOTIFY_EMAIL) return;
  var c = order.customer || {};
  var items = (order.items || [])
    .map(function (i) {
      return "  " + oneLine_(i.qty).slice(0, 12) + "x " + oneLine_(i.name) + "  @Rs." + oneLine_(i.price).slice(0, 12);
    })
    .join("\n");

  var warn = "";
  if (expected != null && Number(expected) !== Number(order.payable)) {
    warn =
      "\n*** AMOUNT MISMATCH: browser said Rs." +
      order.payable +
      " but server-verified total is Rs." +
      expected +
      ". Do NOT ship until you confirm the correct amount. ***\n";
  }
  if (bad.length) {
    warn +=
      "\n*** CHECK THE ITEMS: " +
      bad.join("; ") +
      ". Do NOT ship until you confirm the order with the customer. ***\n";
  }

  // ---- Enrichment: postal location check + browser signals + risk flags ----
  var pin = pinCheck_(c.pincode, c.city, c.state);
  var s = order.signals || {};
  // signals are client-supplied — clamp string lengths + bound fillMs so a
  // malformed or oversized payload can't bloat the email or skew a flag.
  var clip_ = function (v, n) {
    return String(v == null ? "" : v).slice(0, n);
  };
  var sUa = clip_(s.ua, 300);
  var sLang = clip_(s.lang, 35);
  var sTz = clip_(s.tz, 40);
  var sScreen = clip_(s.screen, 20);
  var sEntry = clip_(s.entryRef, 120);
  var sUtm = clip_(s.utm, 120);
  var sFill = Number(s.fillMs);
  if (!isFinite(sFill) || sFill < 0 || sFill > 3600000) sFill = 0;
  var flags = [];
  if (expected != null && Number(expected) !== Number(order.payable))
    flags.push("Amount mismatch");
  if (bad.length) flags.push("Check items");
  if (pin.state === "invalid") flags.push("Invalid PIN");
  else if (pin.state === "unverified") flags.push("PIN not verified");
  else {
    if (pin.match === "mismatch") flags.push("Location mismatch");
    if (pin.delivery === "Non-Delivery") flags.push("Non-delivery area");
  }
  if (sFill && sFill < 2000)
    flags.push("Fast submit (" + (sFill / 1000).toFixed(1) + "s)");

  var locBlock = "\nLocation (from PIN " + (c.pincode || "?") + ")\n";
  if (pin.state === "ok") {
    locBlock +=
      "  City: " +
      (pin.city || "?") +
      " · District: " +
      (pin.district || "?") +
      " · State: " +
      (pin.stateName || "?") +
      " · " +
      pin.delivery +
      "\n";
    if (pin.match === "mismatch")
      locBlock +=
        "  Customer entered: " +
        (c.city || "-") +
        (c.state ? ", " + c.state : "") +
        "   ** MISMATCH **\n";
    else if (pin.match === "match")
      locBlock += "  Customer entered: " + (c.city || "-") + "   (match)\n";
    if (pin.delivery === "Non-Delivery")
      locBlock += "  ** India Post shows NON-DELIVERY for this PIN **\n";
  } else if (pin.state === "invalid") {
    locBlock += "  ** Invalid pincode — no such PIN **\n";
  } else {
    locBlock += "  PIN not verified (postal lookup unavailable)\n";
  }

  var devBlock = "\nDevice & source\n";
  devBlock += "  Device:    " + parseUa_(sUa) + "\n";
  if (sLang || sTz)
    devBlock +=
      "  Language:  " + noLink_(sLang || "?") + "     Timezone: " + noLink_(sTz || "?") + "\n";
  if (sScreen) devBlock += "  Screen:    " + noLink_(sScreen) + "\n";
  devBlock +=
    "  Came from: " +
    noLink_(refSource_(sEntry)) +
    (sUtm ? "  [utm: " + noLink_(sUtm) + "]" : "") +
    "\n";
  if (sFill)
    devBlock +=
      "  Form time: " +
      (sFill / 1000).toFixed(1) +
      "s" +
      (sFill < 2000 ? "  (bot-like)" : "") +
      "\n";

  var body =
    (flags.length ? "⚠ FLAGS: " + flags.join(" · ") : "✓ No risk flags") +
    "\n\n" +
    "Tantu Kala order  #" +
    oneLine_(order.ref) +
    "\n" +
    "Placed: " +
    istStamp_(order.createdAt) +
    "\n" +
    "--------------------------------\n" +
    items +
    "\n" +
    "--------------------------------\n" +
    "Subtotal: Rs." +
    order.subtotal +
    "\n" +
    (order.coupon
      ? "Coupon: " +
        order.coupon.percentOff +
        "% off (-Rs." +
        order.coupon.discount +
        ")\n"
      : "") +
    "Shipping: " +
    (order.shipping ? "Rs." + order.shipping : "Free") +
    "\n" +
    "To pay (browser): Rs." +
    order.payable +
    "\n" +
    (expected != null ? "Verified total (server): Rs." + expected + "\n" : "") +
    warn +
    "\nCustomer\n" +
    "  Name:    " +
    oneLine_(c.name) +
    "\n" +
    "  Phone:   " +
    oneLine_(c.phone) +
    "\n" +
    "  Address: " +
    fullAddress_(c) +
    "\n" +
    "  Pincode: " +
    c.pincode +
    "\n" +
    (c.note ? "  Note:    " + c.note + "\n" : "") +
    locBlock +
    devBlock +
    "\nVerify the UPI payment (amount + ref #" +
    oneLine_(order.ref) +
    ") before dispatch.";

  var subject =
    "New order #" +
    oneLine_(order.ref) +
    " — " +
    oneLine_(c.name) +
    (flags.length
      ? "  ⚠ (" + flags.length + " flag" + (flags.length > 1 ? "s" : "") + ")"
      : "  ✓");

  MailApp.sendEmail(NOTIFY_EMAIL, subject, body);
}

/** Fetch the authoritative price/coupon feed from the deployed site. */
function fetchPricing_() {
  if (!SITE_URL) return null;
  try {
    var url = SITE_URL.replace(/\/$/, "") + "/pricing.json";
    var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (resp.getResponseCode() !== 200) return null;
    return JSON.parse(resp.getContentText());
  } catch (e) {
    return null;
  }
}

/**
 * Re-derive the payable total from slug + qty using the AUTHORITATIVE price list,
 * ignoring the prices/coupon the browser sent. This is what catches tampering.
 *
 * The pricing RULES (prices, discountPercent, coupon tiers, shipping) are a single
 * source of truth: they live in src/config/site.mjs + products.json and are served
 * to BOTH sides via /pricing.json — so a rule change propagates here automatically.
 * Only the arithmetic below is intentionally re-implemented (it must NOT import the
 * client code, or the verification wouldn't be independent). Keep the ceil-discount +
 * highest-tier-coupon math in sync with src/lib/pricing.ts and src/lib/coupon.ts.
 */
function expectedTotal_(order, cfg) {
  if (!cfg || !cfg.products) return null;

  var priceMap = priceMap_(cfg);
  var sub = 0;
  (order.items || []).forEach(function (i) {
    var p = priceMap[i.slug];
    if (!p) return;
    sub += unitPrice_(p) * (Number(i.qty) || 0);
  });

  var best = null;
  var tiers = (cfg.coupons && cfg.coupons.autoOrderValue) || [];
  tiers.forEach(function (t) {
    if (sub >= t.minSubtotal && (!best || t.minSubtotal > best.minSubtotal))
      best = t;
  });
  var goods = best ? Math.ceil(sub * (1 - best.percentOff / 100)) : sub;

  var ship = 0;
  var s = cfg.shipping || {};
  ship = s.freeAbove && sub >= s.freeAbove ? 0 : s.flat || 0;

  return goods + ship;
}

// The most of one item an order may carry before the owner is asked to look at it.
var MAX_QTY = 1000;

/** What one piece costs today: the listed price less its own discount, rounded up. */
function unitPrice_(p) {
  return p.discountPercent > 0
    ? Math.ceil(p.price * (1 - p.discountPercent / 100))
    : p.price;
}

/** slug -> price-list entry. No prototype, so a slug like "constructor" finds nothing. */
function priceMap_(cfg) {
  var map = Object.create(null);
  cfg.products.forEach(function (p) {
    map[p.slug] = p;
  });
  return map;
}

/**
 * SECURITY T2: order lines that need the owner's eye. The order is still recorded — this only
 * flags it. Quantities are checked always; unknown and sold-out products need the price list.
 */
function badLines_(order, cfg) {
  var map = cfg && cfg.products ? priceMap_(cfg) : null;
  var bad = [];
  (order.items || []).forEach(function (i) {
    // One line, so a customer cannot start a fake line in the owner's email.
    var label = oneLine_(i.name || i.slug || "?").slice(0, 60);
    var qty = i.qty;
    // A real number, whole pieces, up to MAX_QTY. Text such as "0x10" or " 3 " reads as a number
    // to Number(), and Infinity and 1e21 pass a plain "> 0 and whole" test.
    if (!(typeof qty === "number" && Number.isInteger(qty) && qty > 0 && qty <= MAX_QTY))
      bad.push('quantity "' + oneLine_(i.qty).slice(0, 12) + '" for ' + label);
    if (!map) return;
    var p = map[i.slug];
    if (!p) bad.push("not in the price list: " + label);
    else if (p.status === "sold_out") bad.push("sold out: " + label);
    else {
      // The sheet shows the line's own name and price, so they must belong to the slug.
      if (Number(i.price) !== unitPrice_(p))
        bad.push("price " + oneLine_(i.price).slice(0, 12) + " is not Rs." + unitPrice_(p) + " for " + label);
      if (p.name && oneLine_(i.name).trim() !== oneLine_(p.name).trim())
        bad.push("name does not match the price list: " + label);
    }
  });
  return bad;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
