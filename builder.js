/* Rezomeh resume builder — 100% client-side.
 * The user fills the form, the preview updates live, and Print / Save as
 * PDF uses the browser's own print (nothing is sent to any server; the
 * draft autosaves to this browser's localStorage only).
 *
 * Two templates, both copied from real resumes Reza sent:
 *  - "classic": the Reza Maghoul CV (Google Docs, A4) — orange section
 *    headings, name + title on one line, categorized skill bullets,
 *    job header "Role @ Company (location) dates", Education and
 *    Professional Development sections.
 *  - "modern": the Resume_1 sample (Google Docs, Letter) — huge black
 *    name, ALL-CAPS section headings with a rule, three-column job
 *    header (role | company | dates), bold company intro, two-column
 *    skills grid, Personal Works, Education.
 * Default data is the Resume_1 sample (placeholders like "Your Name");
 * the Maghoul CV's real personal data is NEVER used as filler.
 */
"use strict";

/* ---- sample data (placeholders, from the Resume_1 sample) ---- */
function sampleData() {
  return {
    template: "modern",
    personal: {
      name: "Your Name",
      title: "Front End Developer",
      location: "Iran. Tehran Province",
      phone: "+98 0000000000",
      email: "test@gmail.com",
      github: "Github.com/test",
      linkedin: "Linkedin.com/in/test",
    },
    summary:
      "Front End Developer with 3+ years of experience building fast, accessible web applications with React and TypeScript. Focused on performance, clean code, and user experience.",
    skillGroups: [
      { label: "Languages", items: "JavaScript, TypeScript, C++" },
      { label: "Frameworks", items: "React, Next.Js, Vue, jQuery" },
      { label: "Styling", items: "HTML, CSS, Sass, Tailwind, PostCss" },
      { label: "CSS-in-JS", items: "Styled Components, Emotion, Jss" },
      { label: "Tools", items: "Git, Github" },
      { label: "Data fetching", items: "Axios, SWR, React-Query" },
      { label: "State", items: "Context API, Redux, RTK, Zustand" },
      { label: "Testing", items: "React-testing-library, Jest" },
    ],
    mgmtSkills: [
      "Agile methodologies: Scrum, Kanban",
      "Team leadership and mentoring",
      "Code review and technical hiring",
      "Cross-functional collaboration",
    ],
    jobs: [
      {
        role: "Front End Developer",
        company: "Snapp!",
        location: "Iran - Tehran",
        start: "Month Year",
        end: "Present",
        intro:
          "Snapp is the first and leading ride-hailing application in Iran with **48 Million** users and **3 Million** drivers and more than **3 Million** rides per day, which is the largest and fastest-growing internet company in the Middle East.",
        bullets: [
          "Increased website performance, updated and implemented optimized layouts that met usability and performance requirements using React/Vue and Redux for integration and cross-browser compatibility.",
          "Analyzed designs and increased website performance up to **60%** to meet specific requirements, such as quick-loading with particular layouts and increasing user accessibility.",
          "Crafted SEO strategy and intuitive interface for the site to achieve prominent ranking across search engines.",
          "Wrote tests using Jest and React-testing-library, reviewed and tested customer-facing prototypes before deployment and applied best practice diagnostic techniques to verify usability.",
          "Took charge of developing MVP and working overtime to ensure that it got completed by the deadline and completed **100%** of deadlines ahead of schedule.",
        ],
      },
      {
        role: "Front End Developer",
        company: "Company B",
        location: "Iran - Tehran",
        start: "Month Year",
        end: "Month Year",
        intro: "Brief intro of the company (see company's about page on Linkedin, eg: **Snapp!**)",
        bullets: [
          "Managed full-cycle design tasks, handling all phases from developing to deploying while maintaining guidelines.",
          "Trained new developers of the team to develop ongoing projects and maintain developed projects.",
          "Completed full redesign of existing website to improve navigation, enhance visuals and strengthen search engine rankings.",
          "Designed and prepared end-to-end product features in collaboration with UI/UX designers and stakeholders.",
          "Reviewed code to validate structures and refactored the old-technology designs using modern tools for maintainability, functionality and optimization.",
        ],
      },
      {
        role: "Front End Developer",
        company: "Company C",
        location: "Iran - Tehran",
        start: "Month Year",
        end: "Month Year",
        intro: "Brief intro of the company (see company's about page on Linkedin, eg: **Snapp!**)",
        bullets: [
          "Enhanced the code quality of given projects and fixed significant issues based on customer needs.",
          "Collected, defined and translated user requirements into project redesign and implementation plans.",
          "Collaborated with teammates and researched customer needs for choosing the best technologies.",
          "Revamped services to increase user experience and ease customers payment.",
          "Translated the user requirements and mockups into fully functioning features using JavaScript, HTML/CSS and tested customer-facing prototypes before deployment.",
          "Implemented fast and high-quality **admin panels, government agencies** and **online shopping websites** using **React/Next.js**.",
        ],
      },
    ],
    projects: [
      {
        title: "Open Source Packages",
        desc: "A hook for optimizing/compressing images in React on top of the \u201cbrowser-image-compression\u201d package.",
      },
    ],
    education: [
      {
        school: "X University of technology",
        location: "",
        date: "Month Year - Month Year",
        degree: "Bachelor of Computer Software Engineering",
        note: "",
      },
    ],
    development: [
      {
        title: "React Advanced Workshop",
        mode: "Remote",
        date: "Month Year",
        org: "Example Org",
        note: "A short note about what you learned and why it matters.",
        link: "",
      },
    ],
  };
}

function emptyData() {
  return {
    template: "modern",
    personal: { name: "", title: "", location: "", phone: "", email: "", github: "", linkedin: "" },
    summary: "",
    skillGroups: [{ label: "", items: "" }],
    mgmtSkills: [""],
    jobs: [{ role: "", company: "", location: "", start: "", end: "", intro: "", bullets: [""] }],
    projects: [{ title: "", desc: "" }],
    education: [{ school: "", location: "", date: "", degree: "", note: "" }],
    development: [{ title: "", mode: "", date: "", org: "", note: "", link: "" }],
  };
}

/* ---- helpers ---- */
function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
// Escape, then turn **bold** markers into <b>. Used for bullets/intros
// so the sample's bold phrases (48 Million, 60%, React/Next.js) survive.
function boldInline(s) {
  return esc(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
}
function lines(text) {
  return String(text || "")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
}
function nonEmpty(v) {
  return v != null && String(v).trim() !== "";
}
function dates(job) {
  const s = (job.start || "").trim();
  const e = (job.end || "").trim();
  if (s && e) return s + " - " + e;
  return s || e || "";
}

/* ---- template 1: classic (Maghoul CV, A4, orange headings) ---- */
function renderClassic(d) {
  const p = d.personal || {};
  let h = "";
  h += '<div class="r-head"><span class="r-name">' + esc(p.name) + "</span> " +
    '<span class="r-title">' + esc(p.title) + "</span></div>";
  if (nonEmpty(p.location)) h += '<div class="r-loc">' + esc(p.location) + "</div>";
  const contact = [];
  if (nonEmpty(p.phone)) contact.push("<b>Mobile:</b> " + esc(p.phone));
  if (nonEmpty(p.email)) contact.push("<b>E-mail:</b> " + esc(p.email));
  if (nonEmpty(p.github)) contact.push("<b>Github:</b> " + linkOrText(p.github));
  if (nonEmpty(p.linkedin)) contact.push("<b>LinkedIn:</b> " + linkOrText(p.linkedin));
  if (contact.length) h += '<div class="r-contact">' + contact.join(" ") + "</div>";

  if (nonEmpty(d.summary)) {
    h += '<h2 class="r-sec">Personal Summary</h2><p class="r-p">' + esc(d.summary) + "</p>";
  }

  const groups = (d.skillGroups || []).filter((g) => nonEmpty(g.items));
  if (groups.length) {
    h += '<h2 class="r-sec">Technical Skills:</h2><ul class="r-ul">' +
      groups.map((g) =>
        "<li>" + (nonEmpty(g.label) ? "<b>" + esc(g.label) + ":</b> " : "") +
        '<span class="r-gray">' + esc(g.items) + "</span></li>").join("") + "</ul>";
  }

  const mgmt = (d.mgmtSkills || []).filter(nonEmpty);
  if (mgmt.length) {
    h += '<h2 class="r-sec">Management and Team Skills:</h2><ul class="r-ul">' +
      mgmt.map((m) => "<li>" + boldInline(m) + "</li>").join("") + "</ul>";
  }

  const jobs = (d.jobs || []).filter((j) => nonEmpty(j.role) || nonEmpty(j.company));
  if (jobs.length) {
    h += '<h2 class="r-sec">Work Experience</h2>';
    for (const j of jobs) {
      h += '<div class="r-jobhead"><span><b>' + esc(j.role) + "</b>" +
        (nonEmpty(j.company) ? " @ " + esc(j.company) : "") +
        (nonEmpty(j.location) ? ' <span class="r-gray">(' + esc(j.location) + ")</span>" : "") +
        '</span><span class="r-dates"><b>' + esc(dates(j)) + "</b></span></div>";
      if (nonEmpty(j.intro)) h += '<p class="r-intro">' + boldInline(j.intro) + "</p>";
      const bs = (j.bullets || []).filter(nonEmpty);
      if (bs.length) h += '<ul class="r-ul">' + bs.map((b) => "<li>" + boldInline(b) + "</li>").join("") + "</ul>";
    }
  }

  const edu = (d.education || []).filter((e) => nonEmpty(e.school) || nonEmpty(e.degree));
  if (edu.length) {
    h += '<h2 class="r-sec">Education</h2>';
    for (const e of edu) {
      h += "<p><b>" + esc(e.school) + "</b>" +
        (nonEmpty(e.location) ? " (" + esc(e.location) + ")" : "") +
        (nonEmpty(e.date) ? " <b>" + esc(e.date) + "</b>" : "") +
        (nonEmpty(e.degree) ? " (" + esc(e.degree) + ")" : "") + "</p>";
      if (nonEmpty(e.note)) h += '<p class="r-p">' + esc(e.note) + "</p>";
    }
  }

  const dev = (d.development || []).filter((x) => nonEmpty(x.title));
  if (dev.length) {
    h += '<h2 class="r-sec">Professional Development</h2>';
    for (const x of dev) {
      h += "<p><b>" + esc(x.title) + "</b>" +
        (nonEmpty(x.mode) ? " (" + esc(x.mode) + ")" : "") +
        (nonEmpty(x.date) ? " <b>" + esc(x.date) + "</b>" : "") +
        (nonEmpty(x.org) ? " (" + esc(x.org) + ")" : "") +
        (nonEmpty(x.note) ? ": " + esc(x.note) : "") +
        (nonEmpty(x.link) ? " " + linkOrText(x.link) : "") + "</p>";
    }
  }
  return h;
}

function linkOrText(v) {
  const t = String(v || "").trim();
  const href = /^https?:\/\//i.test(t) ? t : "https://" + t;
  return '<a href="' + esc(href) + '">' + esc(t) + "</a>";
}

/* ---- template 2: modern (Resume_1 sample, Letter, black caps) ---- */
function renderModern(d) {
  const p = d.personal || {};
  let h = "";
  h += '<h1 class="r-name">' + esc(p.name) + "</h1>";
  if (nonEmpty(p.title)) h += '<div class="r-title">' + esc(p.title) + "</div>";
  if (nonEmpty(p.location)) h += '<div class="r-loc"><b>' + esc(p.location) + "</b></div>";
  const contact = [p.phone, p.email, p.github, p.linkedin].filter(nonEmpty).map(esc);
  if (contact.length) h += '<div class="r-contact">' + contact.join(" &nbsp;|&nbsp; ") + "</div>";

  if (nonEmpty(d.summary)) {
    h += '<h2 class="r-sec">Summary</h2><p class="r-p">' + esc(d.summary) + "</p>";
  }

  const jobs = (d.jobs || []).filter((j) => nonEmpty(j.role) || nonEmpty(j.company));
  if (jobs.length) {
    h += '<h2 class="r-sec">Work Experience</h2>';
    for (const j of jobs) {
      h += '<div class="r-jobhead"><span><b>' + esc(j.role) + "</b></span>" +
        (nonEmpty(j.company) ? '<span class="r-company">' + linkOrText(j.company) + "</span>" : "") +
        '<span class="r-dates"><b>' + esc(dates(j)) + "</b></span></div>";
      if (nonEmpty(j.location)) h += '<div class="r-jobloc">' + esc(j.location) + "</div>";
      if (nonEmpty(j.intro)) h += '<p class="r-intro"><b>' + boldInline(j.intro) + "</b></p>";
      const bs = (j.bullets || []).filter(nonEmpty);
      if (bs.length) h += '<ul class="r-ul">' + bs.map((b) => "<li>" + boldInline(b) + "</li>").join("") + "</ul>";
    }
  }

  const projects = (d.projects || []).filter((x) => nonEmpty(x.title));
  if (projects.length) {
    h += '<h2 class="r-sec">Personal Works</h2><ul class="r-ul">';
    for (const x of projects) {
      h += "<li><b>" + esc(x.title) + "</b>" +
        (nonEmpty(x.desc) ? '<div class="r-projdesc">' + esc(x.desc) + "</div>" : "") + "</li>";
    }
    h += "</ul>";
  }

  const cells = (d.skillGroups || []).filter((g) => nonEmpty(g.items)).map((g) => g.items);
  if (cells.length) {
    h += '<h2 class="r-sec">Skills</h2><ul class="r-skills">' +
      cells.map((c) => "<li>" + esc(c) + "</li>").join("") + "</ul>";
  }

  const edu = (d.education || []).filter((e) => nonEmpty(e.school) || nonEmpty(e.degree));
  if (edu.length) {
    h += '<h2 class="r-sec">Education</h2><ul class="r-ul">';
    for (const e of edu) {
      h += "<li>" +
        (nonEmpty(e.degree) ? esc(e.degree) + " at " : "") +
        "<b>" + esc(e.school) + "</b>" +
        (nonEmpty(e.date) ? " <b>" + esc(e.date) + "</b>" : "") +
        (nonEmpty(e.note) ? '<div class="r-projdesc">' + esc(e.note) + "</div>" : "") + "</li>";
    }
    h += "</ul>";
  }
  return h;
}

function renderPreview(d) {
  return d.template === "classic" ? renderClassic(d) : renderModern(d);
}

/* ---- state + persistence ---- */
const STORAGE_KEY = "rezomeh_builder_draft_v1";
let state = sampleData();
let saveTimer = null;

function loadDraft() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return false;
    state = Object.assign(sampleData(), parsed);
    return true;
  } catch (e) {
    return false;
  }
}
function saveDraft() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) { /* private mode: draft just isn't saved */ }
}
function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(saveDraft, 300);
}

/* ---- form building (repeaters are rebuilt only on add/remove) ---- */
function fieldHTML(kind, listName, i, item) {
  const f = (name, label, value, type) =>
    '<label class="bf-field"><span>' + label + "</span>" +
    (type === "textarea"
      ? '<textarea data-list="' + listName + '" data-i="' + i + '" data-k="' + name + '" rows="3">' + esc(value || "") + "</textarea>"
      : '<input type="text" data-list="' + listName + '" data-i="' + i + '" data-k="' + name + '" value="' + esc(value || "") + '">') +
    "</label>";
  if (kind === "skillGroups") {
    return '<div class="bf-item">' + f("label", "دسته (مثلاً Languages)", item.label) + f("items", "مهارت‌ها (با ویرگول جدا کن)", item.items) + removeBtn(listName, i) + "</div>";
  }
  if (kind === "mgmtSkills") {
    return '<div class="bf-item">' + f("value", "مهارت مدیریتی", item) + removeBtn(listName, i) + "</div>";
  }
  if (kind === "jobs") {
    return '<div class="bf-item">' +
      '<div class="bf-grid2">' + f("role", "سمت", item.role) + f("company", "شرکت", item.company) + "</div>" +
      '<div class="bf-grid3">' + f("location", "شهر / کشور", item.location) + f("start", "شروع", item.start) + f("end", "پایان (یا Present)", item.end) + "</div>" +
      f("intro", "معرفی کوتاه شرکت (یک خط)", item.intro, "textarea") +
      f("bullets", "دستاوردها — هر بولت یک خط (**متن** برای بولد)", (item.bullets || []).join("\n"), "textarea") +
      removeBtn(listName, i) + "</div>";
  }
  if (kind === "projects") {
    return '<div class="bf-item">' + f("title", "عنوان", item.title) + f("desc", "توضیح", item.desc, "textarea") + removeBtn(listName, i) + "</div>";
  }
  if (kind === "education") {
    return '<div class="bf-item">' +
      '<div class="bf-grid2">' + f("school", "دانشگاه / مدرسه", item.school) + f("degree", "مدرک", item.degree) + "</div>" +
      '<div class="bf-grid2">' + f("location", "شهر / کشور", item.location) + f("date", "تاریخ", item.date) + "</div>" +
      f("note", "توضیح (اختیاری)", item.note, "textarea") + removeBtn(listName, i) + "</div>";
  }
  if (kind === "development") {
    return '<div class="bf-item">' +
      '<div class="bf-grid2">' + f("title", "عنوان دوره / کارگاه", item.title) + f("org", "برگزارکننده", item.org) + "</div>" +
      '<div class="bf-grid3">' + f("mode", "حضوری / آنلاین", item.mode) + f("date", "تاریخ", item.date) + f("link", "لینک (اختیاری)", item.link) + "</div>" +
      f("note", "توضیح (اختیاری)", item.note, "textarea") + removeBtn(listName, i) + "</div>";
  }
  return "";
}
function removeBtn(listName, i) {
  return '<button type="button" class="bf-remove" data-remove="' + listName + '" data-i="' + i + '">حذف</button>';
}
function buildRepeater(listName) {
  const box = document.querySelector('[data-repeater="' + listName + '"]');
  if (!box) return;
  const items = state[listName] || [];
  box.innerHTML = items.map((item, i) => fieldHTML(listName, listName, i, item)).join("");
}
function buildAllRepeaters() {
  ["skillGroups", "mgmtSkills", "jobs", "projects", "education", "development"].forEach(buildRepeater);
}

/* ---- preview + print ---- */
function renderSheet() {
  const sheet = document.getElementById("resumeSheet");
  if (!sheet) return;
  sheet.className = "resume-sheet tpl-" + (state.template === "classic" ? "classic" : "modern");
  sheet.innerHTML = renderPreview(state);
  const pageStyle = document.getElementById("printPageSize");
  if (pageStyle) pageStyle.textContent = state.template === "classic" ? "@page { size: A4; margin: 0; }" : "@page { size: letter; margin: 0; }";
  const holder = document.getElementById("sheetHolder");
  if (holder && holder.style && holder.style.setProperty) {
    holder.style.setProperty("--print-scale", String(PRINT_SCALE));
    holder.style.setProperty("--print-slot-h", printSlotHeight(pageSize().h) + "px");
  }
  paginate();
}

/* ---- preview + print: separate pages, preview == output ----
 * The resume is paginated into real page divs (.resume-sheet, one per
 * page, fixed height), each in a .page-slot wrapper, stacked in the
 * holder. What the user sees is exactly what the PDF gets: the same
 * page divs, at full size in print (no transform), one per printed page.
 * Pagination runs on content/template change only — breaks depend on
 * the sheet width (794/816px), never on the preview column width —
 * while fitPreview() only re-scales on resize. Measurement uses
 * getBoundingClientRect with transforms cleared, so it reads true
 * layout positions (margins and collapsing included). */
function pageCountFor(contentH, pageH) {
  if (!contentH || contentH <= 0 || !pageH || pageH <= 0) return 1;
  return Math.max(1, Math.ceil(contentH / pageH));
}
/* ---- print scale: why the PDF was 4 pages for a 2-page resume ----
 * iOS Safari ignores `@page { margin: 0 }` (the size IS honoured —
 * the print dialog shows US Letter — but the margins are not) and
 * enforces its own print margins, ~0.5in (~52px) on each side. So the
 * printable area is only ~952px tall on Letter, and each 1056px page
 * slot spilled ~104px onto a second printed page; with break-before
 * on the second slot the 2 content pages became 4 printed pages
 * (each spill was a mostly-blank page with a few lines at the top —
 * seen on Reza's iPhone 2026-12-09 19:47). The right edge was clipped
 * too (printable width ~712px < 816px). The fix: in print only, scale
 * each sheet to 0.86 so it fits the printable area on both axes
 * (Letter 702x908 vs ~712x952 printable; A4 683x966 vs ~690x1019),
 * and size the slot to the scaled height so each slot is exactly one
 * printed page. Preview and pagination are untouched (full-size
 * 1056/1123px pages, same content, same page count) — only the
 * printed size shrinks ~14%, which reads as normal print margins. */
const PRINT_SCALE = 0.86;
function printSlotHeight(pageH) {
  return Math.round(pageH * PRINT_SCALE);
}
function pageSize() {
  return state.template === "classic"
    ? { w: 794, h: 1123 }
    : { w: 816, h: 1056 };
}
function faNum(n) {
  return String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}
function newPage() {
  const holder = document.getElementById("sheetHolder");
  const slot = document.createElement("div");
  slot.className = "page-slot";
  const page = document.createElement("div");
  page.className = "resume-sheet tpl-" + (state.template === "classic" ? "classic" : "modern");
  page.setAttribute("dir", "ltr");
  page.setAttribute("lang", "en");
  slot.appendChild(page);
  holder.appendChild(slot);
  return page;
}
function overflows(pageEl, kid, pageH) {
  return kid.getBoundingClientRect().bottom > pageEl.getBoundingClientRect().top + pageH + 0.5;
}
function isHeaderKid(el) {
  return !!el && ((el.tagName === "H2" && el.classList.contains("r-sec")) ||
    el.classList.contains("r-jobhead") || el.classList.contains("r-jobloc"));
}
function moveTrailingHeaders(fromPage, toPage) {
  // A section heading / job header must not sit alone at a page bottom.
  while (fromPage.children.length) {
    const last = fromPage.children[fromPage.children.length - 1];
    if (!isHeaderKid(last)) break;
    toPage.insertBefore(last, toPage.children[0] || null);
  }
}
function splitList(ul, curPage, pageH) {
  // Move trailing <li>s of an overflowing <ul> to a continuation <ul> on
  // a fresh page, until the original fits. Returns the page holding the
  // continuation (which may itself still overflow -> caller loops).
  const next = newPage();
  const cont = ul.cloneNode(false);
  next.appendChild(cont);
  while (ul.children.length > 0 && overflows(curPage, ul, pageH)) {
    cont.insertBefore(ul.children[ul.children.length - 1], cont.children[0] || null);
  }
  return { page: next, list: cont };
}
function paginate() {
  const holder = document.getElementById("sheetHolder");
  const sheet = document.getElementById("resumeSheet");
  if (!holder || !sheet) return;
  // Drop pages from the previous pagination; the sheet itself is page 1.
  const oldSlots = holder.querySelectorAll(".page-slot");
  for (const s of oldSlots) {
    if (!s.contains(sheet)) s.remove();
  }
  sheet.style.transform = "";
  const page = pageSize();
  const kids = Array.from(sheet.children);
  let cur = sheet;
  for (let kid of kids) {
    if (cur !== sheet) cur.appendChild(kid);
    while (overflows(cur, kid, page.h)) {
      // A block taller than a whole page can only be a <ul>: split it.
      // Anything else that is alone on its page and still overflows is
      // accepted (never loop forever creating pages).
      if (cur.children.length === 1 && cur.children[0] === kid) break;
      if (kid.tagName === "UL" && kid.children.length > 1) {
        const r = splitList(kid, cur, page.h);
        cur = r.page;
        kid = r.list;
      } else {
        const next = newPage();
        moveTrailingHeaders(cur, next);
        next.appendChild(kid);
        cur = next;
      }
    }
  }
  fitPreview();
}
function fitPreview() {
  const holder = document.getElementById("sheetHolder");
  const sheet = document.getElementById("resumeSheet");
  if (!holder || !sheet) return;
  const page = pageSize();
  // Column fit only: the holder's content width (clientWidth minus its
  // 12px side padding). Each page is scaled in place inside its slot;
  // the slot's height is the scaled page height, so the pages stack
  // with a fixed gap and no empty space.
  const target = Math.min((holder.clientWidth || 794) - 24, 794);
  const scale = Math.min(1, target / page.w);
  const pages = holder.querySelectorAll(".resume-sheet");
  const slots = holder.querySelectorAll(".page-slot");
  for (const p of pages) {
    p.style.transform = "scale(" + scale + ")";
    p.style.transformOrigin = "top center";
  }
  for (const s of slots) s.style.height = page.h * scale + "px";
  updateFitNote(pages.length);
}
function updateFitNote(pages) {
  const el = document.getElementById("fitNote");
  if (!el) return;
  el.textContent = pages === 1
    ? "رزومه‌ت یک صفحه‌ست — همون چیزی که می‌بینی، همون چیزیه که توی PDF میاد."
    : "رزومه‌ت " + faNum(pages) + " صفحه‌ست — همون چیزی که می‌بینی، همون چیزیه که توی PDF میاد.";
}
function setTemplate(t) {
  state.template = t === "classic" ? "classic" : "modern";
  document.querySelectorAll("[data-template]").forEach((b) =>
    b.classList.toggle("active", b.getAttribute("data-template") === state.template));
  document.querySelectorAll(".tpl-only-classic").forEach((el) => { el.hidden = state.template !== "classic"; });
  document.querySelectorAll(".tpl-only-modern").forEach((el) => { el.hidden = state.template !== "modern"; });
  renderSheet();
  scheduleSave();
}
function resetSample() {
  state = sampleData();
  syncFormFromState();
  renderSheet();
  saveDraft();
  setStatus("نمونه برگشت.");
}
function clearAll() {
  state = emptyData();
  syncFormFromState();
  renderSheet();
  saveDraft();
  setStatus("همه فیلدها خالی شد.");
}
function setStatus(msg) {
  const el = document.getElementById("builderStatus");
  if (el) el.textContent = msg || "";
}

/* ---- form wiring ---- */
function syncFormFromState() {
  document.querySelectorAll("[data-field]").forEach((el) => {
    const path = el.getAttribute("data-field").split(".");
    let v = state;
    for (const k of path) v = v == null ? "" : v[k];
    el.value = v == null ? "" : v;
  });
  buildAllRepeaters();
}
function setByPath(path, value) {
  const keys = path.split(".");
  let o = state;
  for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]];
  o[keys[keys.length - 1]] = value;
}
function bindForm() {
  document.querySelectorAll("[data-field]").forEach((el) => {
    el.addEventListener("input", () => {
      setByPath(el.getAttribute("data-field"), el.value);
      renderSheet();
      scheduleSave();
    });
  });
  document.addEventListener("input", (ev) => {
    const el = ev.target;
    if (!el || !el.getAttribute("data-list")) return;
    const list = el.getAttribute("data-list");
    const i = Number(el.getAttribute("data-i"));
    const k = el.getAttribute("data-k");
    const arr = state[list];
    if (!arr || !arr[i]) return;
    if (k === "value") arr[i] = el.value;
    else if (k === "bullets") arr[i].bullets = lines(el.value);
    else arr[i][k] = el.value;
    renderSheet();
    scheduleSave();
  });
  document.addEventListener("click", (ev) => {
    const t = ev.target;
    if (!t) return;
    if (t.getAttribute("data-template")) { setTemplate(t.getAttribute("data-template")); return; }
    if (t.getAttribute("data-add")) {
      const list = t.getAttribute("data-add");
      const blank = { skillGroups: { label: "", items: "" }, mgmtSkills: "", jobs: { role: "", company: "", location: "", start: "", end: "", intro: "", bullets: [""] }, projects: { title: "", desc: "" }, education: { school: "", location: "", date: "", degree: "", note: "" }, development: { title: "", mode: "", date: "", org: "", note: "", link: "" } }[list];
      state[list].push(blank);
      buildRepeater(list);
      renderSheet();
      scheduleSave();
      return;
    }
    if (t.getAttribute("data-remove")) {
      const list = t.getAttribute("data-remove");
      const i = Number(t.getAttribute("data-i"));
      if (state[list].length > 1) state[list].splice(i, 1);
      buildRepeater(list);
      renderSheet();
      scheduleSave();
      return;
    }
    if (t.id === "printBtn") { window.print(); return; }
    if (t.id === "resetBtn") { resetSample(); return; }
    if (t.id === "clearBtn") { clearAll(); return; }
  });
  const navToggle = document.getElementById("navToggle");
  const siteNav = document.getElementById("siteNav");
  if (navToggle && siteNav) {
    navToggle.addEventListener("click", () => {
      const open = siteNav.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    siteNav.addEventListener("click", () => siteNav.classList.remove("open"));
  }
  window.addEventListener("resize", fitPreview);
}

function init() {
  loadDraft();
  syncFormFromState();
  bindForm();
  setTemplate(state.template || "modern");
  renderSheet();
}

if (typeof document !== "undefined" && document.readyState !== "loading") init();
else if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", init);

/* Exported for the node harness (test-builder.js). */
if (typeof module !== "undefined") {
  module.exports = { sampleData, emptyData, renderClassic, renderModern, renderPreview, esc, boldInline, lines, dates, pageCountFor, faNum, paginate, pageSize, PRINT_SCALE, printSlotHeight };
}
