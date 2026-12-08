/* Rezomeh: auth module (Google sign-in primary, password
 * register/login as fallback).
 * ISOLATED ON PURPOSE: this is the only file that knows about auth.
 * app.js talks to it only through window.RESUMATO_AUTH, so if the
 * backend switches to email magic links, this file is the one small
 * swap; app.js and the AI-review flow do not change.
 *
 * Google sign-in is a top-level navigation to ${API_BASE}/auth/google.
 * The Worker owns the whole OAuth redirect; this file never sees a
 * token or a code, and never calls fetch for Google. After the
 * callback the Worker sets the session cookie and redirects back to
 * the Pages app, where restoreSession() below picks it up.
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
  var authDialog = document.getElementById("authDialog");
  var authForm = document.getElementById("authForm");
  var authEmailInput = document.getElementById("authEmail");
  var authPasswordInput = document.getElementById("authPassword");
  var authErrorEl = document.getElementById("authError");
  var authSubmitBtn = document.getElementById("authSubmit");
  var authCloseBtn = document.getElementById("authClose");
  var googleBtn = document.getElementById("googleSignInBtn");
  var modeLoginBtn = document.getElementById("modeLogin");
  var modeRegisterBtn = document.getElementById("modeRegister");
  var authContextEl = document.getElementById("authContext");

  var authed = false;
  var authedEmail = "";
  var mode = "login"; // "login" | "register"
  var afterLogin = null; // optional callback after a successful sign-in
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

  function showError(msg) {
    authErrorEl.textContent = msg;
    authErrorEl.hidden = false;
  }

  function hideError() { authErrorEl.hidden = true; }

  function restoreSubmit() {
    authSubmitBtn.disabled = false;
    authSubmitBtn.textContent = mode === "login" ? "وارد شو" : "ثبت‌نام کن";
  }

  function setMode(next) {
    mode = next;
    var isLogin = mode === "login";
    modeLoginBtn.setAttribute("aria-pressed", isLogin ? "true" : "false");
    modeRegisterBtn.setAttribute("aria-pressed", isLogin ? "false" : "true");
    authSubmitBtn.textContent = isLogin ? "وارد شو" : "ثبت‌نام کن";
    authPasswordInput.setAttribute("autocomplete", isLogin ? "current-password" : "new-password");
    hideError();
  }

  function openAuth(context, callback) {
    afterLogin = callback || null;
    if (context === "ai") {
      authContextEl.textContent = "برای بررسی عمیق با هوش مصنوعی باید وارد شوی. ورود رایگان است و بررسی عمیق سقف روزانه دارد.";
    } else {
      authContextEl.textContent = "ورود فقط برای بررسی عمیق با هوش مصنوعی لازم است. بررسی فوری بدون ورود کار می‌کند.";
    }
    hideError();
    if (authDialog.showModal) authDialog.showModal();
    googleBtn.focus();
  }

  function closeAuth() {
    if (authDialog.open) authDialog.close();
    afterLogin = null;
  }

  /* Google sign-in (primary): a plain top-level navigation to the
   * Worker's OAuth start. No fetch, no token, no code handled here.
   * The Worker redirects to Google, and after the callback it sets
   * the session cookie and sends the user back to the Pages app,
   * where restoreSession() picks the session up on load. */
  function signInWithGoogle() {
    window.location = apiUrl("/auth/google");
  }

  function readError(res, fallback) {
    return res.json().catch(function () { return null; }).then(function (body) {
      return (body && body.error) ? body.error : fallback;
    });
  }

  function submitAuth(e) {
    e.preventDefault();
    var email = authEmailInput.value.trim();
    var password = authPasswordInput.value;
    if (!email || email.indexOf("@") === -1) {
      showError("ایمیل معتبر وارد کن.");
      authEmailInput.focus();
      return;
    }
    if (!password || password.length < 8) {
      showError("گذرواژه باید حداقل ۸ کاراکتر باشد.");
      authPasswordInput.focus();
      return;
    }
    hideError();
    authSubmitBtn.disabled = true;
    authSubmitBtn.textContent = "در حال بررسی…";    var path = mode === "register" ? "/api/auth/register" : "/api/auth/login";
    apiFetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email, password: password })
    }).then(function (res) {
      if (res.status === 201 || res.status === 200) {
        return res.json().then(function (body) {
          var userEmail = (body && body.user && body.user.email) || email;
          setAuthedUI(userEmail);
          authStatusEl.textContent = "";
          closeAuth();
          var cb = afterLogin;
          afterLogin = null;
          if (cb) cb();
        });
      }
      return readError(res, mode === "register"
        ? "ثبت‌نام انجام نشد. دوباره امتحان کن."
        : "ورود انجام نشد. ایمیل یا گذرواژه را چک کن.").then(function (msg) {
        showError(msg);
      });
    }).catch(function () {
      showError("به سرور ورود وصل نشدم. اینترنت را چک کن و دوباره امتحان کن؛ بررسی فوری بدون ورود کار می‌کند.");
    }).then(function () {
      /* Restore the button WITHOUT hiding the error: setMode() clears
       * it, and the error is the whole point of this state. */
      restoreSubmit();
    });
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

  authBtn.addEventListener("click", function () { openAuth("header"); });
  logoutBtn.addEventListener("click", logout);
  authCloseBtn.addEventListener("click", closeAuth);
  googleBtn.addEventListener("click", signInWithGoogle);
  modeLoginBtn.addEventListener("click", function () { setMode("login"); });
  modeRegisterBtn.addEventListener("click", function () { setMode("register"); });
  authForm.addEventListener("submit", submitAuth);

  setMode("login");
  restoreSession();

  /* Public surface for app.js. Nothing else in the page touches auth. */
  window.RESUMATO_AUTH = {
    isAuthed: function () { return authed; },
    openAuth: openAuth,
    apiFetch: apiFetch,
    onAuthChange: function (fn) { authListeners.push(fn); }
  };
})();
