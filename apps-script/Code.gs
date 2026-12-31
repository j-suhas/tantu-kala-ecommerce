/**
 * The web app's two entrances. Every message goes to Router.gs, which refuses all that is not in the contract
 * (LLD-05), an order of the old shop too (THREATS R-59): the old shop has a script and an address of its own.
 */

function doPost(e) {
  return routePost_(e && e.postData ? e.postData.contents : null);
}

/** A fixed line that shows that the address works. It reads nothing. */
function doGet() {
  const text = JSON.stringify({ ok: true, service: 'tantu-kala-order-recorder' });
  return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON);
}
