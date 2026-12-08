/* Rezomeh: anonymous user counting (web only).
 * ISOLATED ON PURPOSE: this is the only file that knows about the
 * anonymous counting ID. It is NOT auth and NOT identity:
 *  - the ID is a random UUID, generated in this browser, stored only
 *    in localStorage under "resumato_anon_id";
 *  - it is sent ONCE per browser session to POST /api/anon as
 *    { anon_id } and nothing else: no resume text, no email, no
 *    personal data of any kind;
 *  - a failure (no Worker, no network, storage blocked) is swallowed
 *    silently: counting is invisible infrastructure and must never
 *    break the app or show an error to the user;
 *  - it is never used for sign-in, sessions, or identifying a user.
 * Registered users are counted exactly from their accounts; this
 * anonymous count is approximate by design (one person on two
 * browsers counts twice), and the owner stats card says so.
 */
(function () {
  "use strict";

  var API_BASE = (window.RESUMATO_API_BASE || "").replace(/\/$/, "");
  var ANON_KEY = "resumato_anon_id";
  var PINGED_KEY = "resumato_anon_pinged";
  var memoryId = null;

  function uuid() {
    if (window.crypto && window.crypto.randomUUID) {
      try { return window.crypto.randomUUID(); } catch (err) { /* fall through */ }
    }
    /* Fallback for older browsers: a random v4-shaped UUID. Not a real
     * crypto UUID, but good enough for approximate counting. */
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      var v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function storageGet(store, key) {
    try { return store.getItem(key); } catch (err) { return null; }
  }

  function storageSet(store, key, value) {
    try { store.setItem(key, value); return true; } catch (err) { return false; }
  }

  function getAnonId() {
    if (memoryId) return memoryId;
    var id = null;
    if (typeof localStorage !== "undefined") id = storageGet(localStorage, ANON_KEY);
    if (!id) {
      id = uuid();
      if (typeof localStorage !== "undefined") storageSet(localStorage, ANON_KEY, id);
    }
    memoryId = id;
    return id;
  }

  /* Once per browser session (a sessionStorage flag): a reload in the
   * same tab does not re-ping, a new tab does. Fire-and-forget. */
  function pingOnce() {
    if (typeof sessionStorage !== "undefined" && storageGet(sessionStorage, PINGED_KEY)) return;
    if (typeof sessionStorage !== "undefined") storageSet(sessionStorage, PINGED_KEY, "1");
    var id = getAnonId();
    try {
      fetch(API_BASE + "/api/anon", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ anon_id: id })
      }).catch(function () { /* counting failure is invisible */ });
    } catch (err) { /* same: never break the app */ }
  }

  pingOnce();

  /* Public surface, for tests only. Nothing in the page uses this ID
   * for auth or identity. */
  window.RESUMATO_ANON = { getAnonId: getAnonId };
})();
