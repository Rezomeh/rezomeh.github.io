/* Rezomeh: auth module: Google sign-in ONLY (Reza 2026-12-08).
 * ISOLATED ON PURPOSE: this is the only file that knows about auth.
 * app.js talks to it only through window.RESUMATO_AUTH.
 *
 * There is no email/password form any more: the header button IS the
 * Google button, and every sign-in prompt goes straight to Google.
 * Google sign-in is a top-level navigation to ${API_BASE}/auth/google.
 * The Worker owns the whole OAuth redirect; this file never sees a
 * token or a code, and never calls fetch for Google. After the
 * callback the Worker sets the session cookie and redirects back to
 * the Pages app, where restoreSession() below picks it up.
 *
 * Note: a top-level navigation cannot carry an in-memory callback, so
 * after Google sign-in the user lands back on the page and taps the
 * action again (e.g. AI review). That is the same behaviour the old
 * dialog's Google button had.
 *
 * Session is an httpOnly cookie set by the Worker. No token is ever
 * seen or stored by this JS: no localStorage, no in-memory token.
 * Every call uses credentials: "include".
 */
(function () {
  "use strict";

  var API_BASE = (window.RESUMATO_API_BASE || "").replace(/\/$/, "");

  var authBtn = document.getElementById("authBtn");
  var logoutBtn = document.getElementById("logoutBtn");
  var authEmailEl = document.getElementById("authUserEmail");
  var authStatusEl = document.getElementById("authStatus");

  var authed = false;
  var authedEmail = "";
  var authListeners = []; // called on every auth-state change (authed, email)

  function apiUrl(path) { return API_BASE + path; }

  function apiFetch(path, options) {
    var opts = options || {};
    opts.credentials = "include";
    return fetch(apiUrl(path), opts);
  }

  function setAuthedUI(email) {
    authed = !!email;
    authedEmail = email || "";
    authEmailEl.hidden = !authed;
    logoutBtn.hidden = !authed;
    authBtn.hidden = authed;
    if (authed) authEmailEl.textContent = authedEmail;
    authListeners.forEach(function (fn) { fn(authed, authedEmail); });
  }

  /* Google sign-in (the ONLY sign-in): a plain top-level navigation to
   * the Worker's OAuth start. No fetch, no token, no code handled here.
   * The Worker redirects to Google, and after the callback it sets
   * the session cookie and sends the user back to the Pages app,
   * where restoreSession() picks the session up on load. */
  function signInWithGoogle() {
    window.location = apiUrl("/auth/google");
  }

  function logout() {
    authStatusEl.textContent = "در حال خروج…";
    apiFetch("/api/auth/logout", { method: "POST" }).then(function (res) {
      if (!res.ok) throw new Error("logout failed");
      setAuthedUI("");
      authStatusEl.textContent = "";
    }).catch(function () {
      setAuthedUI("");
      authStatusEl.textContent = "خروج انجام شد؛ اگر هنوز وارد بودی، صفحه را تازه کن.";
    });
  }

  function restoreSession() {
    apiFetch("/api/auth/me").then(function (res) {
      if (res.status === 200) {
        return res.json().then(function (body) {
          if (body && body.user && body.user.email) setAuthedUI(body.user.email);
        });
      }
      /* 401 or anything else: stay logged out, silently. The guest
       * instant review does not need a session, so no error is shown. */
    }).catch(function () {
      /* No Worker reachable (local dev): stay logged out, silently. */
    });
  }

  authBtn.addEventListener("click", signInWithGoogle);
  logoutBtn.addEventListener("click", logout);

  restoreSession();

  /* Public surface for app.js. Nothing else in the page touches auth. */
  window.RESUMATO_AUTH = {
    isAuthed: function () { return authed; },
    /* Every sign-in prompt goes straight to Google (no dialog, no
     * email/password). Arguments are accepted for call-site
     * compatibility and ignored: a navigation cannot carry a callback. */
    openAuth: function () { signInWithGoogle(); },
    /* Re-check the session with the server (the same call the page
     * load makes). Used after returning from Google and by tests. */
    refreshSession: restoreSession,
    apiFetch: apiFetch,
    onAuthChange: function (fn) { authListeners.push(fn); }
  };
})();
