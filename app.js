/* Rezomeh: chat UI + file parsing.
 * The only review is the AI review: the resume text is sent to the
 * Worker (and OpenRouter) when the user taps «بررسی». Nothing is
 * reviewed in the browser anymore (Reza 2026-12-08).
 */
(function () {
  "use strict";

  var RULES = window.RESUMATO_RULES;
  var SAMPLES = window.RESUMATO_SAMPLES;

  var chatEl = document.getElementById("chat");
  var inputEl = document.getElementById("resumeInput");
  var fileEl = document.getElementById("fileInput");
  var sendBtn = document.getElementById("sendBtn");
  var uploadBtn = document.getElementById("uploadBtn");
  var chipsEl = document.getElementById("chips");
  var supportEl = document.getElementById("support");
  var fileNameEl = document.getElementById("fileName");
  var countEl = document.getElementById("charCount");
  var newChatBtn = document.getElementById("newChatBtn");
  var deleteChatBtn = document.getElementById("deleteChatBtn");

  /* Views */
  var landingView = document.getElementById("view-landing");
  var appView = document.getElementById("view-app");
  var ctaStart = document.getElementById("ctaStart");
  var ctaStartBottom = document.getElementById("ctaStartBottom");

  var reviewed = false;
  var pendingFile = null; // { text, format, fileName }
  var lastResumeText = ""; // text of the last reviewed resume (paste or file), so the AI review can reuse it after the box is cleared
  var lastAiReviewText = ""; // resume text the AI review already ran for
  var lastAiReviewOk = false; // the AI review for lastAiReviewText succeeded
  var lastAiReview = null; // parsed review object of the last successful AI review, for the chat memory digest
  var chatHistory = []; // {role: "user"|"assistant", text} turns of this chat; sent back each time so the AI sees the whole conversation (Reza 2026-12-08)

  var faNum = function (n) { return Number(n).toLocaleString("fa-IR"); };

  function el(tag, cls, html) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (html !== undefined) d.innerHTML = html;
    return d;
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function levelChip(level) {
    var label = (RULES.LEVEL_LABEL && RULES.LEVEL_LABEL[level]) || level;
    return '<span class="lvl lvl-' + level + '">' + esc(label) + "</span>";
  }

  function addBot(html, cls) {
    var row = el("div", "msg bot " + (cls || ""));
    row.innerHTML = '<div class="avatar" aria-hidden="true">ر</div><div class="bubble">' + html + "</div>";
    chatEl.appendChild(row);
    scrollChat();
    return row;
  }

  function addUser(text) {
    var row = el("div", "msg user");
    row.innerHTML = '<div class="bubble">' + esc(text).replace(/\n/g, "<br>") + "</div>";
    chatEl.appendChild(row);
    scrollChat();
  }

  function addTyping(text) {
    var row = el("div", "msg bot typing");
    var avatar = el("div", "avatar");
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = "ر";
    var bubble = el("div", "bubble");
    for (var i = 0; i < 3; i++) bubble.appendChild(el("span", "dot"));
    var label = el("span", "typing-text");
    label.textContent = text || "در حال بررسی";
    bubble.appendChild(label);
    row.appendChild(avatar);
    row.appendChild(bubble);
    row._bubble = bubble;
    row._label = label;
    chatEl.appendChild(row);
    scrollChat();
    return row;
  }

  /* -------- Review/chat progress (Reza 2026-12-09) --------
   * A review takes 30-180s, so a static "در حال بررسی" feels stuck.
   * The bar is TIME-BASED (the server reports no real progress): it
   * climbs toward 90% and waits there until the answer arrives, never
   * a fake 100%. The stage text rotates and the elapsed seconds are
   * real, so the user sees the wait is alive. One request at a time:
   * aiRequestBusy blocks a second submit while a typing bubble lives. */
  var aiRequestBusy = false;
  var REVIEW_STAGES = [
    { at: 0, text: "در حال ارسال رزومه…" },
    { at: 8, text: "هوش مصنوعی دارد رزومه را می‌خواند…" },
    { at: 20, text: "در حال بررسی نقاط قوت و ضعف…" },
    { at: 35, text: "در حال نوشتن پیشنهادها و اصلاح‌ها…" },
    { at: 55, text: "کمی دیگر صبر کن؛ بررسی در حال انجام است…" },
    { at: 85, text: "بررسی کمی طولانی شد؛ هنوز وصل‌ام، صبر کن…" },
    { at: 120, text: "هنوز در حال بررسی‌ام؛ اتصال را نگه دار…" }
  ];
  var CHAT_STAGES = [
    { at: 0, text: "در حال فکر کردن…" },
    { at: 8, text: "در حال نوشتن پاسخ…" },
    { at: 20, text: "کمی دیگر صبر کن؛ پاسخ در راه است…" }
  ];
  function progressStageAt(stages, seconds) {
    var stage = stages[0];
    for (var i = 0; i < stages.length; i++) if (seconds >= stages[i].at) stage = stages[i];
    return stage;
  }
  function progressPct(seconds) {
    return Math.min(90, Math.round(90 * (1 - Math.exp(-seconds / 45))));
  }
  function startProgress(row, stages) {
    var wrap = el("div", "typing-progress");
    var track = el("div", "progress-track");
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", "در حال بررسی");
    var fill = el("div", "progress-fill");
    track.appendChild(fill);
    var elapsedEl = el("div", "progress-elapsed");
    wrap.appendChild(track);
    wrap.appendChild(elapsedEl);
    row._bubble.appendChild(wrap);
    var prog = { stages: stages, started: Date.now(), tick: null, timer: null };
    function tick() {
      var s = Math.floor((Date.now() - prog.started) / 1000);
      var stage = progressStageAt(stages, s);
      if (row._label) row._label.textContent = stage.text;
      var pct = progressPct(s);
      fill.style.width = pct + "%";
      track.setAttribute("aria-valuenow", String(pct));
      elapsedEl.textContent = "گذشت: " + faNum(s) + " ثانیه";
    }
    prog.tick = tick;
    tick();
    prog.timer = setInterval(tick, 1000);
    row._progress = prog;
    return row;
  }
  function stopProgress(row) {
    if (row && row._progress && row._progress.timer) {
      clearInterval(row._progress.timer);
      row._progress.timer = null;
    }
  }
  function clearTyping(row) {
    stopProgress(row);
    aiRequestBusy = false;
    if (row) row.remove();
  }

  function scrollChat() {
    requestAnimationFrame(function () {
      chatEl.scrollTop = chatEl.scrollHeight;
    });
  }

  function showChips(list) {
    chipsEl.innerHTML = "";
    list.forEach(function (c) {
      var b = el("button", "chip", esc(c.label));
      b.type = "button";
      b.addEventListener("click", function () { c.onClick(); });
      chipsEl.appendChild(b);
    });
  }

  function markReviewed() {
    if (!reviewed) {
      reviewed = true;
      sendBtn.textContent = "ارسال";
      supportEl.hidden = false;
      /* No auto-scroll to support (Reza 2026-12-08): revealing the
       * section is enough; the user stays in the chat. */
    }
  }

  function runReview(text, format, fileName) {
    lastResumeText = text;
    /* The only review is the AI review (Reza 2026-12-08): no in-browser
     * instant review anymore. A re-submit of the same text does not spend
     * another AI call; a failed AI review can be retried by re-submitting,
     * because lastAiReviewOk stays false on failure. */
    if (text === lastAiReviewText && lastAiReviewOk) {
      addBot("این رزومه را همین حالا بررسی کردم؛ نتیجه‌اش بالاتر در گفت‌وگوست.");
      return;
    }
    lastAiReviewText = text;
    lastAiReviewOk = false;
    runAiReview(text);
  }

  /* ---------------- input handling ---------------- */

  function submitResume() {
    if (aiRequestBusy) return;
    var text = inputEl.value.trim();
    if (pendingFile) {
      runReview(pendingFile.text, pendingFile.format, pendingFile.fileName);
      pendingFile = null;
      fileNameEl.textContent = "";
      inputEl.value = "";
      updateCount();
      return;
    }
    if (!text) {
      addBot("اول متن رزومه‌ات را اینجا بچسبان یا یک فایل PDF یا Word انتخاب کن. می‌توانی از دکمه‌های «رزومه نمونه» هم استفاده کنی تا ببینی چطور کار می‌کند.");
      return;
    }
    if (reviewed && text.length < 80) {
      /* After the first review the composer is a chat: a short message
       * is a question, and it goes to the AI about the reviewed resume
       * (Reza 2026-12-08, guests too, on the shared 3/day cap; the
       * Worker serves them). Longer pastes still start a fresh review
       * (a second resume is long; a question is short). */
      inputEl.value = "";
      updateCount();
      runAiChat(text);
      return;
    }
    if (text.length < 80) {
      addBot("متنی که فرستادی خیلی کوتاه است (" + faNum(text.length) + " کاراکتر). لطفاً متن کامل رزومه را بچسبان تا بررسی معناداری داشته باشم.");
      return;
    }
    addUser(text.length > 400 ? text.slice(0, 400) + "…" : text);
    inputEl.value = "";
    updateCount();
    runReview(text, "paste", null);
  }

  function updateCount() {
    var n = inputEl.value.length;
    countEl.textContent = n ? faNum(n) + " کاراکتر" : "";
  }

  sendBtn.addEventListener("click", submitResume);
  inputEl.addEventListener("input", updateCount);
  inputEl.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submitResume();
  });

  uploadBtn.addEventListener("click", function () { fileEl.click(); });
  fileEl.addEventListener("change", function () {
    var file = fileEl.files && fileEl.files[0];
    if (!file) return;
    var name = file.name || "";
    var isPdf = /\.pdf$/i.test(name) || file.type === "application/pdf";
    var isDocx = /\.docx$/i.test(name);
    if (!isPdf && !isDocx) {
      addBot("فقط PDF و Word (docx.) پشتیبانی می‌شوند. یادت باشد نسخه نهایی را همیشه PDF بفرستی، هرگز Word.");
      fileEl.value = "";
      return;
    }
    fileNameEl.textContent = "در حال خواندن فایل: " + name + "…";
    var parsing = addTyping();
    var reader = new FileReader();
    reader.onerror = function () {
      parsing.remove();
      fileEl.value = "";
      addBot("فایل خوانده نشد. دوباره امتحان کن یا متن رزومه را کپی کن و اینجا بچسبان.");
    };
    if (isPdf) {
      reader.onload = function () {
        extractPdf(reader.result, name, parsing);
      };
      reader.readAsArrayBuffer(file);
    } else {
      reader.onload = function () {
        extractDocx(reader.result, name, parsing);
      };
      reader.readAsArrayBuffer(file);
    }
  });

  function emptyFileError(parsing) {
    parsing.remove();
    fileEl.value = "";
    addBot("این فایل متن قابل‌خواندنی نداشت؛ شاید اسکن‌شده یا تصویری است. متن رزومه را کپی کن و اینجا بچسبان.");
  }

  function extractPdf(buffer, name, parsing) {
    if (!window.pdfjsLib) {
      parsing.remove();
      addBot("کتابخانه PDF بارگذاری نشد (شاید اینترنت قطع است). متن رزومه را کپی کن و اینجا بچسبان.");
      return;
    }
    if (!window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    }
    var loading = window.pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
    loading.promise.then(function (pdf) {
      var pages = [];
      for (var i = 1; i <= pdf.numPages; i++) pages.push(pdf.getPage(i));
      return Promise.all(pages).then(function (pg) {
        return Promise.all(pg.map(function (p) { return p.getTextContent(); }));
      }).then(function (contents) {
        var text = contents.map(function (c) {
          return c.items.map(function (it) { return it.str; }).join(" ");
        }).join("\n");
        if (text.trim().length < 80) {
          emptyFileError(parsing);
          return;
        }
        pendingFile = { text: text, format: "pdf", fileName: name };
        parsing.remove();
        fileNameEl.textContent = "فایل انتخاب شد: " + name + ". روی «بررسی» بزن.";
        addBot("فایل PDF خوانده شد (" + faNum(pdf.numPages) + " صفحه). روی «بررسی» بزن تا بررسی‌اش کنم. خواندن فایل داخل همین مرورگر انجام می‌شود؛ با «بررسی»، هوش مصنوعی بررسی‌اش می‌کند و برای آن متن به سرور فرستاده می‌شود.");
      });
    }).catch(function () {
      parsing.remove();
      fileEl.value = "";
      addBot("نتوانستم این PDF را بخوانم. متن رزومه را کپی کن و اینجا بچسبان.");
    });
  }

  function extractDocx(buffer, name, parsing) {
    if (!window.mammoth) {
      parsing.remove();
      addBot("کتابخانه Word بارگذاری نشد (شاید اینترنت قطع است). متن رزومه را کپی کن و اینجا بچسبان.");
      return;
    }
    window.mammoth.extractRawText({ arrayBuffer: buffer }).then(function (result) {
      if (!result.value || result.value.trim().length < 80) {
        emptyFileError(parsing);
        return;
      }
      pendingFile = { text: result.value, format: "docx", fileName: name };
      parsing.remove();
      fileNameEl.textContent = "فایل انتخاب شد: " + name + ". روی «بررسی» بزن.";
      addBot("فایل Word خوانده شد. یک نکته از گروه: نسخه نهایی را همیشه PDF بفرست، هرگز Word. روی «بررسی» بزن.");
    }).catch(function () {
      parsing.remove();
      fileEl.value = "";
      addBot("نتوانستم این فایل Word را بخوانم. متن رزومه را کپی کن و اینجا بچسبان.");
    });
  }

  /* ---------------- samples ----------------
   * The composer sample buttons are gone (user's call, 2026-12-07);
   * the strong sample is still loaded from the landing's resume card
   * (strongSampleBtn2 below). The weak sample's live 41/100 stays
   * visible on the landing gauge. */
  function loadStrongSample() {
    inputEl.value = SAMPLES.STRONG;
    updateCount();
    addBot("رزومه نمونه قوی را در کادر گذاشتم. روی «بررسی» بزن تا ببینی چه نمره‌ای می‌گیرد.");
    inputEl.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  /* ---------------- donation copy buttons ----------------
   * Each .donate-copy button copies its data-copy value: the full
   * wallet address, or the card number without spaces. */

  function copyText(value, done) {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(function () { done(true); }, function () { done(false); });
        return;
      }
      if (typeof document.execCommand === "function" && document.body) {
        var ta = document.createElement("textarea");
        ta.value = value;
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        done(!!ok);
        return;
      }
    } catch (err) { /* fall through to failure */ }
    done(false);
  }

  var donateCopyBtns = (typeof document.querySelectorAll === "function") ? document.querySelectorAll(".donate-copy") : [];
  donateCopyBtns.forEach(function (btn) {
    var label = btn.textContent;
    btn.addEventListener("click", function () {
      copyText(btn.getAttribute("data-copy") || "", function (ok) {
        btn.textContent = ok ? "کپی شد" : "کپی نشد؛ دستی کپی کن";
        setTimeout(function () { btn.textContent = label; }, 2000);
      });
    });
  });

  /* ---------------- views: landing <-> app ---------------- */

  function showApp() {
    landingView.hidden = true;
    appView.hidden = false;
    window.scrollTo(0, 0);
    inputEl.focus();
  }

  function showLanding() {
    appView.hidden = true;
    landingView.hidden = false;
    window.scrollTo(0, 0);
    ctaStart.focus();
  }

  ctaStart.addEventListener("click", showApp);
  ctaStartBottom.addEventListener("click", showApp);
  var brandLink = document.getElementById("brandLink");
  if (brandLink) {
    brandLink.addEventListener("click", function (e) {
      e.preventDefault();
      showLanding();
    });
  }

  /* ---------------- hamburger nav (mobile) ----------------
   * Explicit classList add/remove (not the 2-arg toggle: the Node
   * harness stub ignores the force argument). Escape is guarded:
   * the harness stub has no document.addEventListener. */
  var navToggle = document.getElementById("navToggle");
  var siteNav = document.getElementById("siteNav");
  if (navToggle && siteNav) {
    var setNavOpen = function (open) {
      if (open) { siteNav.classList.add("open"); } else { siteNav.classList.remove("open"); }
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
      navToggle.setAttribute("aria-label", open ? "بستن منو" : "باز کردن منو");
    };
    navToggle.addEventListener("click", function () {
      setNavOpen(!siteNav.classList.contains("open"));
    });
    siteNav.addEventListener("click", function () { setNavOpen(false); });
    if (typeof document.addEventListener === "function") {
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && siteNav.classList.contains("open")) {
          setNavOpen(false);
          navToggle.focus();
        }
      });
    }
  }

  var strongSampleBtn2 = document.getElementById("strongSampleBtn2");
  if (strongSampleBtn2) {
    strongSampleBtn2.addEventListener("click", function () {
      showApp();
      loadStrongSample();
    });
  }

  /* ---------------- AI deep review (Worker) ---------------- */

  function renderAiReview(review) {
    var score = typeof review.score === "number" ? review.score : null;
    var barColor = "var(--green)"; /* One green meter; the grade word carries the verdict. */
    var scoreHtml = score === null ? "" :
      '<div class="score-row"><div class="score-num" style="color:' + barColor + '">' + faNum(score) + '</div>' +
      '<div class="score-side"><div class="score-out">از ۱۰۰</div><div class="grade">بررسی عمیق</div></div></div>' +
      '<div class="score-bar"><div class="score-fill" style="width:' + score + "%;background:" + barColor + '"></div></div>';

    var summaryHtml = review.summary ? '<p class="ai-review-summary">' + esc(review.summary) + "</p>" : "";

    var strengths = review.strengths || [];
    var strengthsHtml = strengths.length
      ? '<h4>نقاط قوت</h4><ul class="strengths">' + strengths.map(function (s) {
          var title = typeof s === "string" ? s : (s.title || "");
          var detail = typeof s === "string" ? "" : (s.detail || "");
          return "<li><strong>" + esc(title) + "</strong>" + (detail ? "، " + esc(detail) : "") + "</li>";
        }).join("") + "</ul>"
      : "";

    var issues = review.issues || [];
    var issuesHtml = issues.length
      ? "<h4>مشکل‌ها و راه‌حل‌ها</h4>" + issues.map(function (f) {
          var sev = f.severity === "error" ? "خطا" : f.severity === "warn" ? "هشدار" : "نکته";
          var detail = f.detail || f.reason || "";
          var fix = f.fix || "";
          return '<div class="issue sev-' + (f.severity || "warn") + '">' +
            '<div class="issue-head"><span class="sev-tag">' + sev + "</span><strong>" + esc(f.title || "ایراد") + "</strong></div>" +
            (detail ? "<p>" + esc(detail) + "</p>" : "") +
            (fix ? '<p class="fix"><strong>راه‌حل:</strong> ' + esc(fix) + "</p>" : "") + "</div>";
        }).join("")
      : '<p class="ok-line">بررسی عمیق مشکل مهمی پیدا نکرد.</p>';

    /* fixes are before/after rewrite pairs ({before, after}) per the
     * Worker contract (worker/src/index.js normalizes them to that
     * shape); never render the raw object, it shows as [object Object]. */
    var fixes = review.fixes || [];
    var fixesHtml = fixes.length
      ? "<h4>کارهایی که باید انجام بدهی</h4>" + fixes.map(function (f) {
          if (typeof f === "string") return '<div class="before-after"><div><span class="ba-label good">بعد</span><p>' + esc(f) + "</p></div></div>";
          var before = f.before || f.title || "";
          var after = f.after || f.text || f.fix || "";
          if (before && after) return '<div class="before-after"><div><span class="ba-label bad">قبل</span><p>' + esc(before) + '</p></div><div><span class="ba-label good">بعد</span><p>' + esc(after) + "</p></div></div>";
          var only = before || after;
          return only ? '<div class="before-after"><div><span class="ba-label good">بعد</span><p>' + esc(only) + "</p></div></div>" : "";
        }).join("")
      : "";

    return '<div class="review-card">' + scoreHtml + summaryHtml + strengthsHtml + issuesHtml + fixesHtml +
      '<p class="src-note">این بررسی عمیق با هوش مصنوعی انجام شد و بر اساس همان تحلیل ۱۳۸٬۵۸۰ پیام گروه Tech Immigrants است. توصیه‌ها نظر اعضای جامعه‌اند، نه نتیجه تاییدشده.</p></div>';
  }

  function runAiReview(forcedText) {
    /* Freshest intent wins: an explicitly passed text (from runReview),
     * then a pending file, then whatever is in the box, then the last
     * reviewed resume (covers the file case: after a file review the box
     * is empty and the file is consumed, but the AI still needs its
     * text). The Worker sends this text with the system prompt distilled
     * from the Tech Immigrants analysis. Guests use it too (3/day per
     * IP); sign-in raises the cap to 20/day. */
    var text = forcedText || (pendingFile ? pendingFile.text : (inputEl.value.trim() || lastResumeText));
    if (!text || text.length < 80) {
      addBot("برای بررسی، اول متن کامل رزومه را بچسبان یا یک فایل PDF یا Word انتخاب کن (حداقل ۸۰ کاراکتر).");
      return;
    }
    var typing = startProgress(addTyping("در حال بررسی"), REVIEW_STAGES);
    aiRequestBusy = true;
    window.RESUMATO_AUTH.apiFetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text })
    }).then(function (res) {
      clearTyping(typing);
      if (res.status === 200) {
        return res.json().then(function (body) {
          if (!body || !body.review) throw new Error("bad review payload");
          lastAiReviewOk = true;
          lastAiReview = body.review;
          addBot(renderAiReview(body.review));
          addBot("بررسی تمام شد. حالا می‌توانی از من بپرسی. مثلاً: «بولت‌هام چطوره؟» یا «طول رزومه‌م مناسبه؟» یا «برای آلمان عکس بذارم؟»");
          showChips([
            { label: "بولت‌هام چطوره؟", onClick: function () { runAiChat("بولت‌هام چطوره؟"); } },
            { label: "عدد لازم است؟", onClick: function () { runAiChat("عدد در بولت‌ها لازم است؟"); } },
            { label: "برای آلمان عکس بذارم؟", onClick: function () { runAiChat("برای آلمان عکس بذارم؟"); } },
            { label: "لینکدین چقدر مهم است؟", onClick: function () { runAiChat("لینکدین چقدر مهم است؟"); } }
          ]);
          markReviewed();
          loadHistory();
        });
      }
      if (res.status === 401) {
        addBot("نشست ورودت تمام شده است. دوباره وارد شو تا بررسی انجام شود.");
        window.RESUMATO_AUTH.openAuth("ai", function () { runAiReview(); });
        return;
      }
      return res.json().catch(function () { return null; }).then(function (body) {
        var msg = (body && body.error) ? body.error : "چت با هوش مصنوعی انجام نشد.";
        if (res.status === 429) {
          var capMsg = msg + " سقف روزانه بررسی تمام شده است؛ فردا دوباره امتحان کن.";
          if (!window.RESUMATO_AUTH || !window.RESUMATO_AUTH.isAuthed()) {
            capMsg += " با ورود با گوگل، سقف روزانه‌ات ۲۰ بررسی می‌شود.";
          }
          addBot(capMsg);
        } else {
          addBot(msg + " دوباره امتحان کن.");
        }
      });
    }).catch(function () {
      clearTyping(typing);
      addBot("به سرور بررسی وصل نشدم. اینترنت را چک کن و دوباره امتحان کن.");
    });
  }

  /* Compact digest of the last AI review, as the first memory item:
   * score + summary + top issue titles, so a follow-up like «این ایراد
   * رو بیشتر توضیح بده» has something to point at. */
  function reviewDigest() {
    if (!lastAiReview) return "";
    var parts = [];
    if (typeof lastAiReview.score === "number") parts.push("نمره بررسی: " + faNum(lastAiReview.score) + " از ۱۰۰");
    if (typeof lastAiReview.summary === "string" && lastAiReview.summary.trim()) parts.push("خلاصه: " + lastAiReview.summary.trim());
    var issues = Array.isArray(lastAiReview.issues) ? lastAiReview.issues : [];
    var titles = issues.slice(0, 5).map(function (i) { return (i && typeof i.title === "string") ? i.title.trim() : ""; }).filter(function (t) { return t; });
    if (titles.length) parts.push("ایرادهای اصلی: " + titles.join("؛ "));
    return parts.join(" ").slice(0, 1000);
  }

  /* ---------------- AI chat about the resume ----------------
   * Everyone, guests included: the question goes to POST /api/chat
   * together with the last reviewed resume, and the model answers in
   * plain Persian. Guests share the 3/day IP cap with reviews; sign-in
   * raises it to 20/day. The rule-based Q&A (ask) below is only for
   * general questions before any review.
   * Memory (Reza 2026-12-08): each question also sends the review
   * digest + the turns of this chat so far (last 8), so the model sees
   * the whole conversation and a follow-up connects to the previous
   * messages. A turn is recorded only after a successful answer; a
   * failed turn (cap, network) leaves no trace in memory. */
  function runAiChat(question) {
    addUser(question);
    if (!lastResumeText) {
      addBot("اول رزومه‌ات را بررسی کن تا درباره‌اش حرف بزنیم.");
      return;
    }
    var history = [];
    var digest = reviewDigest();
    if (digest) history.push({ role: "assistant", text: "نتیجه بررسی رزومه: " + digest });
    chatHistory.slice(-8).forEach(function (turn) { history.push(turn); });
    var typing = startProgress(addTyping("در حال فکر کردن"), CHAT_STAGES);
    aiRequestBusy = true;
    window.RESUMATO_AUTH.apiFetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resume: lastResumeText, question: question, history: history })
    }).then(function (res) {
      clearTyping(typing);
      if (res.status === 200) {
        return res.json().then(function (body) {
          if (!body || typeof body.answer !== "string") throw new Error("bad chat payload");
          addBot("<p>" + esc(body.answer).replace(/\n/g, "<br>") + "</p>");
          chatHistory.push({ role: "user", text: question }, { role: "assistant", text: body.answer });
          if (chatHistory.length > 8) chatHistory.splice(0, chatHistory.length - 8);
        });
      }
      if (res.status === 401) {
        addBot("نشست ورودت تمام شده است. دوباره وارد شو تا چت با هوش مصنوعی ادامه پیدا کند.");
        window.RESUMATO_AUTH.openAuth("ai", function () { runAiChat(question); });
        return;
      }
      return res.json().catch(function () { return null; }).then(function (body) {
        var msg = (body && body.error) ? body.error : "چت با هوش مصنوعی انجام نشد.";
        if (res.status === 429) {
          /* The cap is shared with reviews (3/day for guests). Guests get
           * the sign-in hint; signed-in users just wait until tomorrow. */
          var authed = window.RESUMATO_AUTH && window.RESUMATO_AUTH.isAuthed();
          addBot(msg + (authed ? "" : " با ورود با گوگل، سقف به ۲۰ در روز می‌رسد."));
        } else {
          addBot(msg + " دوباره امتحان کن.");
        }
      });
    }).catch(function () {
      clearTyping(typing);
      addBot("به سرور چت وصل نشدم. اینترنت را چک کن و دوباره امتحان کن.");
    });
  }


  /* ---------------- Review history ----------------
   * Account feature, not auth: it only calls window.RESUMATO_AUTH
   * (isAuthed / apiFetch / onAuthChange). No bot UI lives here; the
   * bot itself runs in the Worker. */

  var historyEl = document.getElementById("history");
  var historyListEl = document.getElementById("historyList");
  var historyRefreshBtn = document.getElementById("historyRefreshBtn");

  function formatFaDate(raw) {
    if (!raw) return "";
    var d = new Date(raw);
    if (isNaN(d.getTime())) return String(raw);
    return d.toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
  }

  function sourceLabel(src) {
    if (src === "web") return "وب";
    if (src === "telegram") return "تلگرام";
    return src ? String(src) : "وب";
  }

  function historyPlain(text) {
    historyListEl.innerHTML = "";
    var p = el("p", "history-empty");
    p.textContent = text;
    historyListEl.appendChild(p);
  }

  function renderHistory(items) {
    historyListEl.innerHTML = "";
    if (!items.length) {
      var empty = el("p", "history-empty");
      empty.textContent = "هنوز بررسی‌ای ثبت نشده است. اولین بررسی‌ات که انجام شود، اینجا می‌آید.";
      historyListEl.appendChild(empty);
      return;
    }
    items.forEach(function (it) {
      var row = el("div", "history-item");
      var score = typeof it.score === "number" ? faNum(it.score) + " از ۱۰۰" : "";
      var dateRaw = it.date || it.created_at || it.createdAt || "";
      var head = '<div class="history-item-head">' +
        (score ? '<span class="history-score">' + score + "</span>" : "") +
        '<span class="history-source">' + esc(sourceLabel(it.source)) + "</span>" +
        (dateRaw ? '<span class="history-date">' + esc(formatFaDate(dateRaw)) + "</span>" : "") +
        "</div>";
      var summary = it.summary || it.title || "";
      row.innerHTML = head + (summary ? "<p>" + esc(summary) + "</p>" : "");
      historyListEl.appendChild(row);
    });
  }

  function loadHistory() {
    if (!window.RESUMATO_AUTH || !window.RESUMATO_AUTH.isAuthed()) return;
    historyPlain("در حال گرفتن سابقه…");
    window.RESUMATO_AUTH.apiFetch("/api/reviews/history").then(function (res) {
      if (res.status === 200) {
        return res.json().then(function (body) {
          var items = (body && (body.reviews || body.history || body.items)) || (Array.isArray(body) ? body : []);
          renderHistory(items);
        });
      }
      if (res.status === 401) {
        historyPlain("نشست ورودت تمام شده است؛ دوباره وارد شو تا سابقه‌ات را ببینی.");
        return;
      }
      return res.json().catch(function () { return null; }).then(function (body) {
        historyPlain((body && body.error) ? body.error : "سابقه گرفته نشد. دکمه «تازه‌کردن سابقه» را بزن.");
      });
    }).catch(function () {
      historyPlain("به سرور وصل نشدم. اینترنت را چک کن و دکمه «تازه‌کردن سابقه» را بزن.");
    });
  }

  function updateAccountUI(isAuthed) {
    historyEl.hidden = !isAuthed;
    ownerStatsEl.hidden = true;
    if (isAuthed) { loadHistory(); loadOwnerStats(); }
  }

  /* ---------------- owner stats (private) ----------------
   * Only the owner sees this card: it appears only when GET
   * /api/stats returns 200. On 401/403, network failure, or a
   * missing Worker it stays hidden, silently: non-owners must never
   * see an error about it, or learn the endpoint exists. The counts
   * are labelled honestly: registered users are exact (accounts),
   * anonymous users are approximate (one person on two browsers
   * counts twice). Like history, this goes through
   * window.RESUMATO_AUTH.apiFetch; app.js does no direct fetch. */

  var ownerStatsEl = document.getElementById("ownerStats");
  var ownerStatsListEl = document.getElementById("ownerStatsList");

  function renderOwnerStats(s) {
    var reviews = (s && s.reviews_by_source) || {};
    var rows = [
      { label: "کاربران ثبت‌نام‌شده", tag: "دقیق", value: s.registered_users },
      { label: "کاربران ناشناس وب", tag: "تقریبی", value: s.anonymous_web_users },
      { label: "کاربران ناشناس تلگرام", tag: "تقریبی", value: s.anonymous_bot_users },
      { label: "رزومه‌های بررسی‌شده", tag: "", value: s.ai_reviews_completed },
      { label: "بررسی‌های وب", tag: "", value: reviews.web },
      { label: "بررسی‌های تلگرام", tag: "", value: reviews.bot },
      { label: "بررسی‌های عمیق با هوش مصنوعی", tag: "", value: s.ai_reviews_total }
    ];
    ownerStatsListEl.innerHTML = "";
    rows.forEach(function (r) {
      var n = typeof r.value === "number" ? r.value : 0;
      var row = el("div", "stats-row");
      row.innerHTML = '<span class="stats-label">' + esc(r.label) +
        (r.tag ? ' <span class="stats-tag">' + esc(r.tag) + "</span>" : "") + "</span>" +
        '<span class="stats-value">' + faNum(n) + "</span>";
      ownerStatsListEl.appendChild(row);
    });
    ownerStatsEl.hidden = false;
  }

  function loadOwnerStats() {
    if (!window.RESUMATO_AUTH || !window.RESUMATO_AUTH.isAuthed()) return;
    window.RESUMATO_AUTH.apiFetch("/api/stats").then(function (res) {
      if (res.status === 200) {
        return res.json().then(function (body) { renderOwnerStats(body || {}); });
      }
      /* 401/403 or anything else: not the owner. Stay hidden, silently. */
    }).catch(function () {
      /* No Worker reachable: stay hidden, silently. */
    });
  }

  if (window.RESUMATO_AUTH) {
    window.RESUMATO_AUTH.onAuthChange(updateAccountUI);
    updateAccountUI(window.RESUMATO_AUTH.isAuthed());
  }
  historyRefreshBtn.addEventListener("click", loadHistory);

  /* ---------------- intro + new / delete chat ---------------- */

  function showIntro() {
    addBot(
      "سلام! من <strong>Rezomeh</strong> هستم؛ رزومه‌ات را بر اساس ۱۳۸٬۵۸۰ پیام واقعی گروه Tech Immigrants بررسی می‌کنم." +
      "<br><br>متن رزومه‌ات را اینجا بچسبان، یا یک فایل PDF یا Word انتخاب کن. من نمره می‌دهم، نقطه‌های قوت را می‌گویم و هر ایراد را با راه‌حل و مثال قبل/بعد نشان می‌دهم." +
      "<br><br><strong>مهم:</strong> هوش مصنوعی بررسی‌اش می‌کند؛ متن برای بررسی به سرور فرستاده می‌شود. بدون ورود هم کار می‌کند، ولی با ورود سقف روزانه‌ات بیشتر می‌شود و سابقه‌ات می‌ماند."
    );
    /* No chips before a review (Reza 2026-12-08: the «این ابزار رایگان
     * است؟» button is gone). The chips appear after the first review. */
    showChips([]);
  }

  /* New chat / delete chat (Reza 2026-12-08): both reset the current
   * conversation to the fresh state. A completed review already lives
   * in the signed-in user's history, so a new chat never loses it;
   * delete asks first (two taps) because the name says delete. */
  function resetChat() {
    chatEl.innerHTML = "";
    reviewed = false;
    sendBtn.textContent = "بررسی";
    lastResumeText = "";
    lastAiReviewText = "";
    lastAiReviewOk = false;
    lastAiReview = null;
    chatHistory = [];
    pendingFile = null;
    fileNameEl.textContent = "";
    inputEl.value = "";
    updateCount();
    supportEl.hidden = true;
    showIntro();
  }

  newChatBtn.addEventListener("click", function () { resetChat(); });

  var deleteArmed = false, deleteArmTimer = null;
  deleteChatBtn.addEventListener("click", function () {
    if (!deleteArmed) {
      deleteArmed = true;
      deleteChatBtn.textContent = "مطمئنی؟";
      deleteArmTimer = setTimeout(function () {
        deleteArmed = false;
        deleteChatBtn.textContent = "حذف چت";
      }, 5000);
      return;
    }
    clearTimeout(deleteArmTimer);
    deleteArmed = false;
    deleteChatBtn.textContent = "حذف چت";
    resetChat();
  });

  showIntro();
})();
