/* Rezomeh: auth module: Google sign-in ONLY (Reza 2026-12-08).
 * ISOLATED ON PURPOSE: this is the only file that knows about auth.
 * app.js talks to it only through window.RESUMATO_AUTH.
 *
 * There is no email/password form any more: the header button IS the
 * Google button, and every sign-in prompt goes straight to Google.
 * Google sign-in is a top-level navigation to ${API_BASE}/auth/google.
 * The Worker owns the whole OAuth redirect; this file never sees a
 * Google code. After the callback the Worker redirects back to the
 * Pages app with a one-time ?auth=<code> in the URL; this file
 * exchanges it (POST /api/auth/exchange) for the session token and
 * stores that token in localStorage, then sends it as
 * Authorization: Bearer on every API call.
 *
 * Header state (Reza 2026-12-08): signed out shows only the
 * «ادامه با گوگل» button; signed in shows only a 44px user icon
 * next to the hamburger. Tapping the icon opens a small menu with
 * just the Gmail address and the خروج button. There is no Telegram
 * connect button in the header any more.
 *
 * Why a Bearer token, not the httpOnly cookie? The site lives on
 * rezomeh.github.io while the API is on workers.dev, and iOS Safari
 * (ITP) drops the cross-site session cookie the callback sets, so the
 * login completed server-side but the site still looked logged out
 * (2026-12-08). A Bearer token is not a cookie, so it is sent on
 * cross-site fetches. The cookie is still set too (same-origin
 * callers keep using it) and every call still uses
 * credentials: "include", so the cookie rides along when present.
 * The token is only stored after a Google sign-in the user did
 * themself; resume text is escaped before it reaches the DOM, so
 * page content cannot read it out.
 *
 * Note: a top-level navigation cannot carry an in-memory callback, so
 * after Google sign-in the user lands back on the page and taps the
 * action again (e.g. AI review). That is the same behaviour the old
 * dialog's Google button had.
 */
(function () {
  "use strict";

  var API_BASE = (window.RESUMATO_API_BASE || "").replace(/\/$/, "");

  var authBtn = document.getElementById("authBtn");
  var userMenuBtn = document.getElementById("userMenuBtn");
  var userMenu = document.getElementById("userMenu");
  var logoutBtn = document.getElementById("logoutBtn");
  var authEmailEl = document.getElementById("authUserEmail");
  var authStatusEl = document.getElementById("authStatus");

  var authed = false;
  var authedEmail = "";
  var authListeners = []; // called on every auth-state change (authed, email)

  var TOKEN_KEY = "resumato_session_token";

  function getToken() {
    try { return (typeof localStorage !== "undefined" && localStorage.getItem(TOKEN_KEY)) || ""; } catch (e) { return ""; }
  }
  function setToken(t) {
    try { if (typeof localStorage !== "undefined") localStorage.setItem(TOKEN_KEY, t); } catch (e) { /* private mode: session lasts this tab only */ }
  }
  function clearToken() {
    try { if (typeof localStorage !== "undefined") localStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ }
  }

  function apiUrl(path) { return API_BASE + path; }

  function apiFetch(path, options) {
    var opts = options || {};
    opts.credentials = "include";
    var t = getToken();
    if (t) {
      opts.headers = opts.headers || {};
      opts.headers.Authorization = "Bearer " + t;
    }
    return fetch(apiUrl(path), opts);
  }

  function setAuthedUI(email) {
    authed = !!email;
    authedEmail = email || "";
    userMenuBtn.hidden = !authed;
    authBtn.hidden = authed;
    if (!authed) closeUserMenu();
    if (authed) authEmailEl.textContent = authedEmail;
    authListeners.forEach(function (fn) { fn(authed, authedEmail); });
  }

  /* Signed-in menu: only the Gmail address + logout. */
  function toggleUserMenu() {
    var open = userMenu.hidden;
    userMenu.hidden = !open;
    userMenuBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  function closeUserMenu() {
    if (!userMenu.hidden) {
      userMenu.hidden = true;
      userMenuBtn.setAttribute("aria-expanded", "false");
    }
  }

  /* Google sign-in (the ONLY sign-in): a plain top-level navigation to
   * the Worker's OAuth start. No fetch, no token, no code handled here.
   * The Worker redirects to Google, and after the callback it sends
   * the user back here with ?auth=<one-time code>, which
   * handleAuthReturn() below exchanges for the session token. */
  function signInWithGoogle() {
    window.location = apiUrl("/auth/google");
  }

  function logout() {
    authStatusEl.textContent = "در حال خروج…";
    apiFetch("/api/auth/logout", { method: "POST" }).then(function (res) {
      if (res.status !== 200) throw new Error("logout failed");
      clearToken();
      setAuthedUI("");
      authStatusEl.textContent = "";
    }).catch(function () {
      clearToken();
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

  /* One-time code from the URL (?auth=...). Parsed by hand on purpose:
   * no URLSearchParams dependency (old browsers, test sandbox). */
  function authCodeFromUrl() {
    var loc = window.location || {};
    var search = "";
    if (typeof loc === "string") {
      var q = loc.indexOf("?");
      search = q >= 0 ? loc.slice(q) : "";
    } else if (typeof loc.search === "string") {
      search = loc.search;
    }
    var m = /(?:^|[?&])auth=([^&#]*)/.exec(search);
    return m ? decodeURIComponent(m[1]) : "";
  }

  /* Drop the used ?auth= from the address bar (best effort: the code
   * is single-use and 5-minute, so leaving it is harmless). */
  function stripAuthParam() {
    try {
      if (window.history && window.history.replaceState && typeof URL !== "undefined" && window.location && window.location.href) {
        var u = new URL(window.location.href);
        u.searchParams.delete("auth");
        window.history.replaceState(null, "", u.pathname + u.search + u.hash);
      }
    } catch (e) { /* old browser / stub: leave the param */ }
  }

  /* On load: if we just came back from Google (?auth=<code>), exchange
   * the code for the session token, store it, then check the session.
   * Without ?auth=, just check the session (token or cookie). */
  function handleAuthReturn() {
    var code = authCodeFromUrl();
    if (!code) { restoreSession(); return; }
    stripAuthParam();
    apiFetch("/api/auth/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code })
    }).then(function (res) {
      if (res.status !== 200) throw new Error("exchange failed");
      return res.json();
    }).then(function (body) {
      if (body && body.token) setToken(body.token);
    }).catch(function () {
      /* Expired/used code: fall through to the cookie check. */
    }).then(restoreSession);
  }

  authBtn.addEventListener("click", signInWithGoogle);
  logoutBtn.addEventListener("click", logout);
  userMenuBtn.addEventListener("click", toggleUserMenu);
  /* Close the menu on outside tap / Escape (guarded: the harness stub
   * has no document.addEventListener, same as app.js). */
  if (typeof document.addEventListener === "function") {
    document.addEventListener("click", function (e) {
      if (!userMenu.hidden && !userMenu.contains(e.target) && !userMenuBtn.contains(e.target)) closeUserMenu();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeUserMenu();
    });
  }

  handleAuthReturn();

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
