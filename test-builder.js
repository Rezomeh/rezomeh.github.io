/* Rezomeh resume-builder test harness.
 * Run: node test-builder.js  (from this folder)
 * Checks the two template renderers (pure functions), the sample data,
 * the escaping/bold helpers, and that builder.html / builder.css carry
 * the pieces the page needs. DOM-dependent wiring is stub-checked only:
 * the renderers never touch the DOM, so no real browser is needed.
 */
"use strict";
const fs = require("fs");
const vm = require("vm");
const DIR = "/home/hatch/workspace/resumato-barresi-kon/";

let pass = 0, fail = 0;
function check(name, ok, extra) {
  if (ok) { pass++; console.log("PASS", name); }
  else { fail++; console.log("FAIL", name, extra || ""); }
}

const builderSrc = fs.readFileSync(DIR + "builder.js", "utf8");
const html = fs.readFileSync(DIR + "builder.html", "utf8");
const css = fs.readFileSync(DIR + "builder.css", "utf8");

/* ---- load builder.js in a sandbox with a minimal DOM stub ---- */
function makeEl(tag) {
  const el = {
    tagName: (tag || "div").toUpperCase(),
    children: [],
    style: {},
    dataset: {},
    className: "",
    innerHTML: "",
    textContent: "",
    value: "",
    hidden: false,
    clientWidth: 794,
    scrollHeight: 1000,
    _attrs: {},
    _listeners: {},
    classList: {
      _s: new Set(),
      toggle(c, f) { if (f === undefined) f = !this._s.has(c); if (f) this._s.add(c); else this._s.delete(c); return f; },
      add(c) { this._s.add(c); },
      remove(c) { this._s.delete(c); },
      contains(c) { return this._s.has(c); },
    },
    setAttribute(k, v) { this._attrs[k] = String(v); },
    getAttribute(k) { return this._attrs[k] == null ? null : this._attrs[k]; },
    addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    appendChild(c) { this.children.push(c); return c; },
  };
  return el;
}
const sheetEl = makeEl("div");
sheetEl.id = "resumeSheet";
const store = {};
const sandbox = {
  console,
  setTimeout: (fn) => 0,
  clearTimeout: () => {},
  module: { exports: {} },
  document: {
    readyState: "loading",
    _listeners: {},
    addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); },
    getElementById(id) {
      if (id === "resumeSheet") return sheetEl;
      if (id === "printPageSize") return makeEl("style");
      if (id === "sheetHolder") return makeEl("div");
      if (id === "builderStatus") return makeEl("p");
      if (id === "navToggle") return null;
      if (id === "siteNav") return null;
      return null;
    },
    querySelector(sel) {
      if (sel === ".builder-preview") { const w = makeEl("div"); w.clientWidth = 794; return w; }
      return null;
    },
    querySelectorAll() { return []; },
    createElement: (t) => makeEl(t),
  },
  window: {
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
    },
    addEventListener() {},
    print() {},
  },
};
sandbox.window.document = sandbox.document;
sandbox.localStorage = sandbox.window.localStorage;
vm.createContext(sandbox);
vm.runInContext(builderSrc, sandbox);
const B = sandbox.module.exports;

/* ---- helpers ---- */
check("esc escapes HTML", B.esc('<a href="x">&') === "&lt;a href=&quot;x&quot;&gt;&amp;", B.esc("<a>"));
check("boldInline turns **x** into <b>", B.boldInline("up to **60%** faster") === "up to <b>60%</b> faster");
check("boldInline escapes first, then bolds", B.boldInline("<b>60%</b> and **60%**").includes("&lt;b&gt;60%&lt;/b&gt;") && B.boldInline("<b>60%</b> and **60%**").includes("<b>60%</b>"));
check("lines splits and trims, drops empties", JSON.stringify(B.lines(" a \n\n b \n")) === JSON.stringify(["a", "b"]));
check("dates joins start - end", B.dates({ start: "Jan 2022", end: "Present" }) === "Jan 2022 - Present");
check("dates tolerates missing end", B.dates({ start: "Jan 2022", end: "" }) === "Jan 2022");

/* ---- sample data ---- */
const s = B.sampleData();
check("sample data is the modern template by default", s.template === "modern");
check("sample data has 3 jobs, 8 skill groups, 1 project, 1 education", s.jobs.length === 3 && s.skillGroups.length === 8 && s.projects.length === 1 && s.education.length === 1);
check("sample data uses placeholders, not the Maghoul CV personal data", s.personal.name === "Your Name" && s.personal.email === "test@gmail.com" && !JSON.stringify(s).includes("maghool") && !JSON.stringify(s).includes("176 32269"));
check("empty data has one blank row per list", B.emptyData().jobs.length === 1 && B.emptyData().skillGroups.length === 1);

/* ---- classic template (Maghoul structure) ---- */
const classic = B.renderClassic(s);
check("classic: orange name + gray title on one line", classic.includes('class="r-name">Your Name</span>') && classic.includes('class="r-title">Front End Developer</span>'));
check("classic: section headings are the Maghoul ones", classic.includes(">Personal Summary</h2>") && classic.includes(">Technical Skills:</h2>") && classic.includes(">Management and Team Skills:</h2>") && classic.includes(">Work Experience</h2>") && classic.includes(">Education</h2>") && classic.includes(">Professional Development</h2>"));
check("classic: skill groups render as bold-label bullets", classic.includes("<b>Languages:</b>") && classic.includes("JavaScript, TypeScript, C++"));
check("classic: job header is Role @ Company (location) dates", classic.includes("Front End Developer") && classic.includes("@ Snapp!") && classic.includes("(Iran - Tehran)") && classic.includes("Month Year - Present"));
check("classic: bullets keep **bold** phrases", classic.includes("<b>60%</b>") && classic.includes("<b>100%</b>"));
check("classic: education renders school + date + degree", classic.includes("X University of technology") && classic.includes("Bachelor of Computer Software Engineering"));
check("classic: no modern-only sections leak in", !classic.includes("PERSONAL WORKS") && !classic.includes("r-skills"));

/* ---- modern template (Resume_1 structure) ---- */
const modern = B.renderModern(s);
check("modern: huge name heading + gray title", modern.includes('<h1 class="r-name">Your Name</h1>') && modern.includes('class="r-title">Front End Developer</div>'));
check("modern: caps section headings", modern.includes(">Work Experience</h2>") && modern.includes(">Personal Works</h2>") && modern.includes(">Skills</h2>") && modern.includes(">Education</h2>"));
check("modern: job header has role, company, dates", modern.includes("<b>Front End Developer</b>") && modern.includes("Snapp!") && modern.includes("Month Year - Present"));
check("modern: skills are a two-column grid of cells", modern.includes('class="r-skills"') && modern.includes("<li>JavaScript, TypeScript, C++</li>") && modern.includes("<li>Git, Github</li>"));
check("modern: project renders bold title + desc", modern.includes("<b>Open Source Packages</b>") && modern.includes("browser-image-compression"));
check("modern: no classic-only sections leak in", !modern.includes("Personal Summary") && !modern.includes("Management and Team Skills") && !modern.includes("Professional Development"));
check("modern: summary section appears when set", modern.includes(">Summary</h2>"));

/* ---- renderPreview dispatches on template ---- */
check("renderPreview picks classic for template=classic", B.renderPreview(Object.assign({}, s, { template: "classic" })).includes("Technical Skills:"));
check("renderPreview picks modern otherwise", B.renderPreview(s).includes("r-skills"));

/* ---- empty sections are skipped, user HTML is escaped ---- */
const nasty = B.sampleData();
nasty.personal.name = "<script>alert(1)</script>";
nasty.summary = "";
nasty.jobs = [];
const nastyHtml = B.renderModern(nasty);
check("user HTML is escaped in output", !nastyHtml.includes("<script>alert(1)</script>") && nastyHtml.includes("&lt;script&gt;"));
check("empty summary section is skipped", !nastyHtml.includes(">Summary</h2>"));
check("empty jobs section is skipped", !nastyHtml.includes(">Work Experience</h2>"));

/* ---- page + CSS wiring ---- */
check("builder.html loads builder.css + builder.js", html.includes('href="builder.css"') && html.includes('src="builder.js"'));
check("builder.html has the template picker", html.includes('data-template="classic"') && html.includes('data-template="modern"'));
check("builder.html has print / reset / clear actions", html.includes('id="printBtn"') && html.includes('id="resetBtn"') && html.includes('id="clearBtn"'));
check("builder.html has the resume sheet (ltr, en)", html.includes('id="resumeSheet"') && html.includes('dir="ltr"') && html.includes('lang="en"'));
check("builder.html has all form sections incl. template-only ones", ["مشخصات", "خلاصه", "مهارت‌ها", "مهارت‌های مدیریتی", "سابقه کاری", "پروژه‌ها", "تحصیلات", "توسعه حرفه‌ای"].every((t) => html.includes(t)));
check("builder.html has the print page-size style element", html.includes('id="printPageSize"'));
check("builder.css has A4 classic + Letter modern sheet sizes", css.includes("794px") && css.includes("1123px") && css.includes("816px") && css.includes("1056px"));
check("builder.css has orange classic headings", css.includes("#e67e22"));
check("builder.css has print rules for the sheet only", css.includes("@media print") && css.includes(".resume-sheet { transform: none !important"));
check("builder.css has the modern caps rule style", css.includes("text-transform: uppercase") && css.includes("border-bottom: 1px solid"));
check("builder.html loads the Vazirmatn font link like index.html", html.includes("fonts.googleapis.com/css2?family=Vazirmatn"));
check("builder.css gives the builder H1 the Anjoman display font", css.includes(".builder-intro h1") && css.includes("var(--font-display)"));
check("builder.css has the grid blowout fix (min-width: 0 on layout children)", css.includes(".builder-layout > *") && css.includes("min-width: 0"));
check("fitPreview targets the sheet holder content width", builderSrc.includes('getElementById("sheetHolder")') && builderSrc.includes("holder.clientWidth"));
check("pageCountFor math: content over one page counts up, short content is 1 page", B.pageCountFor(2112, 1056) === 2 && B.pageCountFor(1056, 1056) === 1 && B.pageCountFor(800, 1056) === 1 && B.pageCountFor(0, 1056) === 1 && B.pageCountFor(1057, 1056) === 2);
check("faNum renders Persian digits", B.faNum(2) === "۲" && B.faNum(12) === "۱۲");
check("each page has a fixed one-page height", css.includes(".tpl-classic { width: 794px; height: 1123px;") && css.includes(".tpl-modern { width: 816px; height: 1056px;"));
check("print has no transform (full-size output, paginated by the browser)", css.includes("@media print") && css.includes("transform: none !important") && !css.includes("var(--fit-scale"));
check("print removes everything but the sheet from the layout (no blank pages)", css.includes("display: none !important") && css.includes(".builder-form") && css.includes("height: auto !important"));
check("print keeps section headings and job headers off page bottoms", css.includes("break-inside: avoid"));
check("fitPreview scales to column width only (no fit scale)", builderSrc.includes("const scale = Math.min(1, target / page.w)") && !builderSrc.includes("fitScaleFor") && !builderSrc.includes("--fit-scale"));
check("fitPreview scales every page and sizes its slot to the scaled height", builderSrc.includes('holder.querySelectorAll(".resume-sheet")') && builderSrc.includes("s.style.height = page.h * scale"));
check("paginate distributes blocks across real page divs", builderSrc.includes("function paginate()") && builderSrc.includes("function newPage()") && builderSrc.includes('className = "page-slot"'));
check("paginate splits a long list across pages by items", builderSrc.includes("function splitList") && builderSrc.includes("cloneNode(false)"));
check("paginate keeps headings off page bottoms", builderSrc.includes("function moveTrailingHeaders") && builderSrc.includes("isHeaderKid"));
check("paginate never loops forever on an over-tall block", builderSrc.includes("cur.children.length === 1 && cur.children[0] === kid"));
check("page note reports the page count", builderSrc.includes("صفحه‌ست — همون چیزی که می‌بینی"));
check("no red guide line left anywhere", !css.includes("page-guide") && !builderSrc.includes("updatePageGuides") && !builderSrc.includes("page-guide"));
check("holder stacks the page slots vertically", css.includes(".sheet-holder {") && css.includes("flex-direction: column") && css.includes("gap: 24px"));
check("page slot releases the flex automatic minimum (min-height: 0)", /\.page-slot\s*\{[^}]*min-height:\s*0/.test(css));
check("print starts each page after the first on a fresh sheet", css.includes(".page-slot + .page-slot") && css.includes("break-before: page"));
check("print slots collapse to natural height", css.includes(".page-slot { display: block !important; height: auto !important; }"));
check("all 8 form sections start collapsed (no open attribute)", (html.match(/<details class="bf-section/g) || []).length === 8 && !html.includes('<details class="bf-section" open') && !html.includes('tpl-only-classic" open') && !html.includes('tpl-only-modern" open'));
check("fit note element exists in the preview", html.includes('id="fitNote"'));
check("preview note says preview is the same pages as the PDF", html.includes("دقیقاً همون صفحه‌هایی که توی PDF میاد"));
check("builder.html wraps the sheet in a page slot", html.includes('<div class="page-slot"><div class="resume-sheet'));

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
