/* Rezomeh: chat UI + file parsing.
 * The instant review is client-side. The AI deep review sends the resume
 * text to the Worker (and OpenRouter), automatically after the instant
 * review, or when the AI button is pressed.
 */
(function () {
  "use strict";

  var RULES = window.RESUMATO_RULES;
  var ENGINE = window.RESUMATO_ENGINE;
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

  /* Views */
  var landingView = document.getElementById("view-landing");
  var appView = document.getElementById("view-app");
  var ctaStart = document.getElementById("ctaStart");
  var ctaStartBottom = document.getElementById("ctaStartBottom");
  var aiReviewBtn = document.getElementById("aiReviewBtn");

  var reviewed = false;
  var pendingFile = null; // { text, format, fileName }
  var lastResumeText = ""; // text of the last reviewed resume (paste or file), so the AI review can reuse it after the box is cleared
  var lastAiReviewText = ""; // resume text the AI deep review already ran for (auto-start once per text)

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
    row.innerHTML = '<div class="avatar" aria-hidden="true">ر</div><div class="bubble"><span class="dot"></span><span class="dot"></span><span class="dot"></span><span class="typing-text">' + esc(text || "در حال بررسی") + "</span></div>";
    chatEl.appendChild(row);
    scrollChat();
    return row;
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

  /* ---------------- review rendering ---------------- */

  function renderReview(res) {
    var issuesHtml = "";
    if (res.issues.length === 0) {
      issuesHtml = '<p class="ok-line">هیچ مشکل مهمی پیدا نشد. رزومه‌ات با قواعد گروه هم‌خوان است.</p>';
    } else {
      issuesHtml = res.issues.map(function (f) {
        var sev = f.severity === "error" ? "خطا" : f.severity === "warn" ? "هشدار" : "نکته";
        var ex = "";
        if (f.example) {
          ex = '<div class="before-after"><div><span class="ba-label bad">قبل</span><p dir="auto">' + esc(f.example.before) + '</p></div>' +
            '<div><span class="ba-label good">بعد</span><p dir="auto">' + esc(f.example.after) + '</p></div></div>';
        }
        var pen = f.penalty ? '<span class="pen">−' + faNum(f.penalty) + " نمره</span>" : "";
        return '<div class="issue sev-' + f.severity + '">' +
          '<div class="issue-head"><span class="sev-tag">' + sev + "</span><strong>" + esc(f.title) + "</strong>" + pen + levelChip(f.level) + "</div>" +
          "<p>" + esc(f.detail) + "</p>" +
          (f.fix ? '<p class="fix"><strong>راه‌حل:</strong> ' + esc(f.fix) + "</p>" : "") + ex + "</div>";
      }).join("");
    }

    var strengthsHtml = res.strengths.length
      ? '<h4>نقاط قوت</h4><ul class="strengths">' + res.strengths.map(function (s) {
          return "<li><strong>" + esc(s.title) + "</strong>" + (s.detail ? "، " + esc(s.detail) : "") + "</li>";
        }).join("") + "</ul>"
      : "";

    var infosHtml = "";
    var infos = res.infos.filter(function (f) { return f.severity === "info"; });
    if (infos.length) {
      infosHtml = '<h4>نکته‌هایی که بدانی</h4>' + infos.map(function (f) {
        return '<div class="info-note">' + levelChip(f.level) + "<strong>" + esc(f.title) + "</strong><p>" + esc(f.detail) + "</p></div>";
      }).join("");
    }

    var barColor = "var(--green)"; /* Editorial: the meter is one green; the grade word carries the verdict. */

    return '<div class="review-card">' +
      '<div class="score-row"><div class="score-num" style="color:' + barColor + '">' + faNum(res.score) + '</div>' +
      '<div class="score-side"><div class="score-out">از ۱۰۰</div><div class="grade">' + esc(res.grade) + "</div>" +
      '<div class="score-meta">' + faNum(res.words) + " کلمه · حدود " + faNum(res.pages) + " صفحه · " + faNum(res.bullets) + " بولت · سابقه حدود " + faNum(res.yearsExp) + " سال</div></div></div>" +
      '<div class="score-bar"><div class="score-fill" style="width:' + res.score + "%;background:" + barColor + '"></div></div>' +
      strengthsHtml +
      "<h4>مشکل‌ها و راه‌حل‌ها</h4>" + issuesHtml + infosHtml +
      '<p class="src-note">این بررسی بر اساس ۱۳۸٬۵۸۰ پیام گروه Tech Immigrants است (۲۰۲۰ تا ۲۰۲۶). توصیه‌ها نظر اعضای جامعه‌اند، نه نتیجه تاییدشده؛ جایی که گروه اختلاف‌نظر داشته، هر دو طرف را نشان دادم.</p>' +
      "</div>";
  }

  function markReviewed() {
    if (!reviewed) {
      reviewed = true;
      sendBtn.textContent = "ارسال";
      supportEl.hidden = false;
      supportEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function runReview(text, format, fileName) {
    lastResumeText = text;
    var typing = addTyping();
    setTimeout(function () {
      typing.remove();
      var res = ENGINE.analyzeResume(text, { format: format, fileName: fileName, template: text === SAMPLES.STRONG });
      addBot(renderReview(res));
      addBot("حالا می‌توانی از من بپرسی. مثلاً: «بولت‌هام چطوره؟» یا «طول رزومه‌م مناسبه؟» یا «برای آلمان عکس بذارم؟»");
      showChips([
        { label: "بولت‌هام چطوره؟", onClick: function () { ask("بولت‌هام چطوره؟"); } },
        { label: "عدد لازم است؟", onClick: function () { ask("عدد در بولت‌ها لازم است؟"); } },
        { label: "برای آلمان عکس بذارم؟", onClick: function () { ask("برای آلمان عکس بذارم؟"); } },
        { label: "لینکدین چقدر مهم است؟", onClick: function () { ask("لینکدین چقدر مهم است؟"); } }
      ]);
      markReviewed();
      /* AI-first: the deep review starts by itself right after the instant
       * preview, for guests too (3/day) and signed-in users (20/day).
       * Once per resume text; the AI button stays for a manual re-run. */
      if (text !== lastAiReviewText) {
        lastAiReviewText = text;
        runAiReview(text);
      }
    }, 450);
  }

  /* ---------------- Q&A ---------------- */

  function answerQuestion(q) {
    var query = q.toLowerCase();
    var best = null, bestHits = 0;
    RULES.QA.forEach(function (entry) {
      var hits = 0;
      entry.keys.forEach(function (k) {
        if (query.indexOf(k.toLowerCase()) !== -1) hits++;
      });
      if (hits > bestHits) { bestHits = hits; best = entry; }
    });
    if (!best) best = RULES.FALLBACK;
    return '<div class="qa"><div class="qa-head"><strong>' + esc(best.title) + "</strong>" + levelChip(best.level) + "</div><p>" + esc(best.answer) + "</p></div>";
  }

  function ask(q) {
    addUser(q);
    var typing = addTyping();
    setTimeout(function () {
      typing.remove();
      addBot(answerQuestion(q));
    }, 350);
  }

  /* ---------------- input handling ---------------- */

  function submitResume() {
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
       * is a question. Signed-in users chat with the AI about their
       * resume; guests get the rule-based answers. Longer pastes still
       * start a fresh review (a second resume is long; a question is
       * short). */
      inputEl.value = "";
      updateCount();
      if (window.RESUMATO_AUTH && window.RESUMATO_AUTH.isAuthed()) {
        runAiChat(text);
      } else {
        ask(text);
      }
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
        addBot("فایل PDF خوانده شد (" + faNum(pdf.numPages) + " صفحه). روی «بررسی» بزن تا بررسی‌اش کنم. خواندن فایل داخل همین مرورگر انجام می‌شود؛ بعد از «بررسی»، هوش مصنوعی هم عمیق بررسی می‌کند و برای آن متن به سرور فرستاده می‌شود.");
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

  /* ---------------- sample gauge (landing) ----------------
   * Real numbers: the weak sample is scored by the same engine that
   * runs the chat review, so the gauge, checklist and scale bar can
   * never drift from it. Checklist groups map engine check ids to
   * the six rows; the badge is the count of issues in that group
   * (error/warn only; infos are notes, not problems). */

  var CHECK_GROUPS = [
    { key: "ats", label: "خوانایی ATS", checks: ["ats"] },
    { key: "experience", label: "سابقه کاری", checks: ["sections", "bulletsAchievement", "numbers", "actionVerbs", "bulletsCount", "dates", "overlap"] },
    { key: "skills", label: "مهارت‌ها", checks: ["skills"] },
    { key: "education", label: "تحصیلات", checks: ["education"] },
    { key: "summary", label: "خلاصه", checks: ["summary"] },
    { key: "contact", label: "هدر و اطلاعات تماس", checks: ["contact"] }
  ];
  var OTHER_LABELS = { personal: "اطلاعات شخصی", jobTitle: "عنوان شغلی", languages: "زبان", spelling: "املا", projects: "پروژه‌ها" };

  function joinFa(items) {
    if (items.length === 1) return items[0];
    return items.slice(0, -1).join("، ") + " و " + items[items.length - 1];
  }

  function gaugeNeedlePos(score) {
    var angle = (180 - score * 1.8) * Math.PI / 180;
    return { x: 100 + 85 * Math.cos(angle), y: 105 - 85 * Math.sin(angle) };
  }

  (function fillSampleGauge() {
    var scoreEl = document.getElementById("gaugeScore");
    var gradeEl = document.getElementById("gaugeGrade");
    var metaEl = document.getElementById("gaugeMeta");
    var checksEl = document.getElementById("gaugeChecks");
    var noteEl = document.getElementById("gaugeNote");
    var markerEl = document.getElementById("gaugeScaleMarker");
    var dotEl = document.getElementById("gaugeScaleDot");
    var needleEl = document.getElementById("gaugeNeedle");
    var topIssueEl = document.getElementById("gaugeTopIssue");
    if (!scoreEl || !checksEl) return;
    try {
      var res = ENGINE.analyzeResume(SAMPLES.WEAK, { format: "paste", fileName: null });
      scoreEl.textContent = faNum(res.score);
      gradeEl.textContent = res.grade;
      gradeEl.className = "grade-badge " + (res.score >= 70 ? "good" : res.score >= 50 ? "mid" : "bad");
      if (metaEl) metaEl.textContent = "رزومه نمونه ضعیف · " + faNum(res.words) + " کلمه";
      var grouped = {};
      CHECK_GROUPS.forEach(function (g) { grouped[g.key] = 0; });
      var others = [];
      /* Only error/warn are problems. Infos are notes (e.g. «گیت‌هاب در
       * هدر نیست»), not problems: they must not inflate the badges. */
      var problems = res.issues.filter(function (f) { return f.severity === "error" || f.severity === "warn"; });
      problems.forEach(function (f) {
        var placed = false;
        CHECK_GROUPS.forEach(function (g) {
          if (g.checks.indexOf(f.check) !== -1) { grouped[g.key]++; placed = true; }
        });
        if (!placed) others.push(f.check);
      });
      checksEl.innerHTML = CHECK_GROUPS.map(function (g) {
        var n = grouped[g.key];
        var badge = n === 0
          ? '<span class="check-badge good">✓<span class="sr-only">بدون ایراد</span></span>'
          : '<span class="check-badge bad">' + faNum(n) + "</span>";
        return '<li class="check-row"><span class="check-label">' + esc(g.label) + "</span>" + badge + "</li>";
      }).join("");
      if (noteEl) {
        var note = "در مجموع " + faNum(problems.length) + " ایراد در این نمونه پیدا شد";
        if (others.length) {
          var labels = others.map(function (c) { return OTHER_LABELS[c] || c; });
          note += "؛ " + faNum(others.length) + " تای دیگر در " + joinFa(labels) + " است";
        }
        note += ".";
        noteEl.textContent = note;
      }
      var pos = Math.max(4, Math.min(96, res.score));
      if (markerEl) { markerEl.style.left = pos + "%"; markerEl.textContent = faNum(res.score); }
      if (dotEl) dotEl.style.left = pos + "%";
      if (needleEl) {
        var p = gaugeNeedlePos(res.score);
        needleEl.setAttribute("cx", p.x.toFixed(1));
        needleEl.setAttribute("cy", p.y.toFixed(1));
      }
      if (topIssueEl) topIssueEl.textContent = problems[0] ? problems[0].title : "ایرادی پیدا نشد";
    } catch (err) {
      if (topIssueEl) topIssueEl.textContent = "نمونه در گفت‌وگو قابل بررسی است.";
    }
  })();

  /* ---------------- sample resume badge (landing) ----------------
   * Same rule as the gauge: the strong sample is scored by the live
   * engine, so the badge can never drift from it. The sample is a
   * template on purpose, so it is scored with template: true: missing
   * summary and placeholder dates are noted, not penalized. The ATS
   * pill shows only when the engine finds no ATS error/warn on the
   * strong sample. On engine error the badge stays "…" and the pill
   * stays hidden: a number is never hardcoded. */
  (function fillSampleResumeBadge() {
    var badgeEl = document.getElementById("resumeScoreBadge");
    var pillEl = document.getElementById("atsPill");
    if (!badgeEl) return;
    try {
      var res = ENGINE.analyzeResume(SAMPLES.STRONG, { format: "paste", fileName: null, template: true });
      badgeEl.textContent = faNum(res.score) + "٪";
      if (pillEl) {
        var atsBad = res.issues.some(function (f) {
          return f.check === "ats" && (f.severity === "error" || f.severity === "warn");
        });
        pillEl.hidden = atsBad;
      }
    } catch (err) {
      /* Leave the badge as "…" and the pill hidden. */
    }
  })();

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
    var barColor = "var(--green)"; /* Same as the instant review: one green meter. */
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

    var fixes = review.fixes || [];
    var fixesHtml = fixes.length
      ? "<h4>کارهایی که باید انجام بدهی</h4><ul class=\"strengths\">" + fixes.map(function (f) {
          return "<li>" + esc(typeof f === "string" ? f : (f.title || f)) + "</li>";
        }).join("") + "</ul>"
      : "";

    return '<div class="review-card">' + scoreHtml + summaryHtml + strengthsHtml + issuesHtml + fixesHtml +
      '<p class="src-note">این بررسی عمیق با هوش مصنوعی انجام شد و بر اساس همان تحلیل ۱۳۸٬۵۸۰ پیام گروه Tech Immigrants است. توصیه‌ها نظر اعضای جامعه‌اند، نه نتیجه تاییدشده.</p></div>';
  }

  function runAiReview(forcedText) {
    /* Freshest intent wins: an explicitly passed text (the auto-start after
     * the instant review), then a pending file, then whatever is in the box,
     * then the last reviewed resume (covers the file case: after the
     * instant review the box is empty and the file is consumed, but the
     * AI still needs its text). The Worker sends this text with the
     * system prompt distilled from the Tech Immigrants analysis.
     * Guests use it too (3/day per IP); sign-in raises the cap to 20/day. */
    var text = forcedText || (pendingFile ? pendingFile.text : (inputEl.value.trim() || lastResumeText));
    if (!text || text.length < 80) {
      addBot("برای بررسی عمیق، اول متن کامل رزومه را بچسبان یا یک فایل PDF یا Word انتخاب کن (حداقل ۸۰ کاراکتر).");
      return;
    }
    var typing = addTyping("در حال بررسی عمیق");
    window.RESUMATO_AUTH.apiFetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text })
    }).then(function (res) {
      typing.remove();
      if (res.status === 200) {
        return res.json().then(function (body) {
          if (!body || !body.review) throw new Error("bad review payload");
          addBot(renderAiReview(body.review));
          addBot("بررسی عمیق تمام شد. اگر سؤالی داری، همین‌جا بپرس.");
          markReviewed();
          loadHistory();
        });
      }
      if (res.status === 401) {
        addBot("نشست ورودت تمام شده است. دوباره وارد شو تا بررسی عمیق انجام شود.");
        window.RESUMATO_AUTH.openAuth("ai", function () { runAiReview(); });
        return;
      }
      return res.json().catch(function () { return null; }).then(function (body) {
        var msg = (body && body.error) ? body.error : "بررسی عمیق انجام نشد.";
        if (res.status === 429) {
          var capMsg = msg + " سقف روزانه بررسی عمیق تمام شده است؛ فردا دوباره امتحان کن یا همین حالا از بررسی فوری استفاده کن.";
          if (!window.RESUMATO_AUTH || !window.RESUMATO_AUTH.isAuthed()) {
            capMsg += " با ورود با گوگل، سقف روزانه‌ات ۲۰ بررسی می‌شود.";
          }
          addBot(capMsg);
        } else {
          addBot(msg + " دوباره امتحان کن، یا از بررسی فوری استفاده کن.");
        }
      });
    }).catch(function () {
      typing.remove();
      addBot("به سرور بررسی عمیق وصل نشدم. اینترنت را چک کن و دوباره امتحان کن، یا از بررسی فوری استفاده کن.");
    });
  }

  /* ---------------- AI chat about the resume ----------------
   * Signed-in only: the question goes to POST /api/chat together with the
   * last reviewed resume, and the model answers in plain Persian. Guests
   * keep the rule-based Q&A (ask) below. */
  function runAiChat(question) {
    addUser(question);
    if (!lastResumeText) {
      addBot("اول رزومه‌ات را بررسی کن تا درباره‌اش حرف بزنیم.");
      return;
    }
    var typing = addTyping("در حال فکر کردن");
    window.RESUMATO_AUTH.apiFetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resume: lastResumeText, question: question })
    }).then(function (res) {
      typing.remove();
      if (res.status === 200) {
        return res.json().then(function (body) {
          if (!body || typeof body.answer !== "string") throw new Error("bad chat payload");
          addBot("<p>" + esc(body.answer).replace(/\n/g, "<br>") + "</p>");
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
          addBot(msg + " سؤال‌هایت را فعلاً از پاسخ‌های آماده زیر بپرس.");
        } else {
          addBot(msg + " دوباره امتحان کن، یا سؤالت را از پاسخ‌های آماده زیر بپرس.");
        }
      });
    }).catch(function () {
      typing.remove();
      addBot("به سرور چت وصل نشدم. اینترنت را چک کن و دوباره امتحان کن.");
    });
  }

  aiReviewBtn.addEventListener("click", function () { runAiReview(); });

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

  /* ---------------- intro ---------------- */

  addBot(
    "سلام! من <strong>Rezomeh</strong> هستم؛ رزومه‌ات را بر اساس ۱۳۸٬۵۸۰ پیام واقعی گروه Tech Immigrants بررسی می‌کنم." +
    "<br><br>متن رزومه‌ات را اینجا بچسبان، یا یک فایل PDF یا Word انتخاب کن. من نمره می‌دهم، نقطه‌های قوت را می‌گویم و هر ایراد را با راه‌حل و مثال قبل/بعد نشان می‌دهم." +
    "<br><br><strong>مهم:</strong> بررسی فوری هیچ‌وقت از این مرورگر خارج نمی‌شود؛ نه ثبت‌نامی، نه هزینه‌ای. بعد از آن، هوش مصنوعی هم به‌صورت خودکار عمیق بررسی می‌کند و برای آن متن به سرور فرستاده می‌شود؛ بدون ورود هم کار می‌کند، ولی با ورود سقف روزانه‌ات بیشتر می‌شود."
  );
  showChips([
    { label: "این ابزار رایگان است؟", onClick: function () { ask("این ابزار رایگان است؟"); } }
  ]);
})();
