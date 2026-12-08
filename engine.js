/* Rezomeh: review engine (pure, no DOM).
 * analyzeResume(text, meta) -> { score, grade, words, pages, yearsExp,
 *   strengths[], issues[], infos[], checks[] }
 * meta: { format: 'paste' | 'pdf' | 'docx', fileName?: string,
 *   template?: boolean } — template: true means the text is a resume
 *   template on purpose (placeholders, no summary, no real dates):
 *   missing summary and placeholder dates are noted as info and do
 *   NOT lower the score. Real resumes are always scored without it.
 * UMD: browser global window.RESUMATO_ENGINE, Node module.exports.
 */
(function (root) {
  "use strict";

  var RULES = (root.RESUMATO_RULES && root.RESUMATO_RULES.RULES) ||
    (typeof require === "function" ? require("./rules.js").RULES : {});

  var FA_DIGITS = { "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9", "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9" };

  function latinDigits(s) {
    return String(s || "").replace(/[۰-۹٠-٩]/g, function (d) { return FA_DIGITS[d] || d; });
  }
  function wordsOf(s) {
    return latinDigits(s).trim().split(/\s+/).filter(Boolean).length;
  }
  function countMatches(s, re) {
    var m = s.match(re);
    return m ? m.length : 0;
  }
  function hasRe(s, re) { return re.test(s); }

  var MONTHS = "(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
  var MONTH_IDX = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

  var DUTY_STARTS = [
    /^\s*(responsible for|was responsible|in charge of|duties included|involved in|assisted (with|in)|helped (with|in)|worked on|handled|performed|carried out|maintained|supported|took part in)\b/i,
    /^\s*(مسئول|مسئولیت|انجام|مشغول|وظیفه|کار (کردم|می‌کردم)|همکاری در)\b/
  ];
  var RESULT_VERBS = /\b(increased|decreased|reduced|improved|grew|boosted|launched|built|designed|delivered|led|implemented|created|achieved|saved|automated|optimized|scaled|drove|generated|raised|cut|shipped|migrated|doubled|tripled|expanded|streamlined|accelerated|won|secured|grew|افزایش|کاهش|بهبود|رشد|راه‌اندازی|ساختم|طراحی|پیاده‌سازی|رساندم|کاهش دادم|افزایش دادم)\b/i;
  var WEAK_STARTS = [
    /^\s*(i was|i did|i worked|my duties|responsible|was |did |worked on|helped|assisted)\b/i,
    /^\s*(بودم|انجام دادم|کار کردم|مسئول بودم|همکاری می‌کردم)\b/
  ];
  var STRONG_STARTS = /^\s*(developed|built|designed|led|launched|implemented|created|improved|increased|reduced|delivered|managed|architected|automated|optimized|mentored|established|drove|توسعه دادم|طراحی کردم|ساختم|رهبری کردم|راه‌اندازی کردم|پیاده‌سازی کردم|بهبود دادم)\b/i;

  var CLICHES = [
    "passionate", "hard-working", "hardworking", "team player", "self-motivated",
    "fast learner", "dynamic", "detail-oriented", "results-driven",
    "علاقه‌مند", "پرتلاش", "تیم‌پلیر", "سخت‌کوش", "پرانگیزه"
  ];

  var TYPO_MAP = {
    "teh": "the", "recieve": "receive", "seperate": "separate", "occured": "occurred",
    "managment": "management", "experiance": "experience", "langauge": "language",
    "writting": "writing", "adress": "address", "enviroment": "environment",
    "succesful": "successful", "neccessary": "necessary", "accomodate": "accommodate",
    "definately": "definitely", "untill": "until", "withing": "within",
    "develope": "develop", "devlop": "develop", "applicaiton": "application",
    "proffesional": "professional", "collaberation": "collaboration",
    "responsiblity": "responsibility", "oppurtunity": "opportunity",
    "achive": "achieve", "beleive": "believe", "begining": "beginning",
    "comming": "coming", "existance": "existence", "goverment": "government",
    "independant": "independent", "knowlege": "knowledge", "liason": "liaison",
    "maintainance": "maintenance", "neigbor": "neighbor", "noticable": "noticeable",
    "occassion": "occasion", "posession": "possession", "prefered": "preferred",
    "publically": "publicly", "refering": "referring", "remeber": "remember",
    "seige": "siege", "speach": "speech", "suprise": "surprise",
    "tommorow": "tomorrow", "truely": "truly", "wierd": "weird",
    "writen": "written", "yeild": "yield"
  };

  var PERSONAL_PATTERNS = [
    { re: /\b(born|date of birth|dob|age\s*[:\-]?\s*\d|aged?\s+\d{2})\b/i, label: "سن / تاریخ تولد" },
    { re: /\b(married|single|divorced|widowed|marital status)\b/i, label: "وضعیت تاهل" },
    { re: /\b(male|female|gender\s*:|he\/him|she\/her)\b/i, label: "جنسیت" },
    { re: /\b(nationality\s*:|iranian|citizen(ship)?\s*:)/i, label: "ملیت" },
    { re: /(تاریخ تولد|متولد|سن\s*[:\-]?\s*[\d۰-۹]+|مجرد|متاهل|متأهل|وضعیت تاهل|مرد|زن(?=\s*[:،,]))/, label: "اطلاعات شخصی فارسی" },
    { re: /\b(expected salary|salary expectation|salary\s*[:\-]?\s*\$?\s*\d|desired salary|حقوق درخواستی|حقوق مورد انتظار)\b/i, label: "حقوق درخواستی" }
  ];

  var SECTION_HEADERS = [
    { key: "summary", re: /^\s*(summary|profile|about(\s+me)?|objective|خلاصه|درباره( من)?|پروفایل)\s*$/im },
    { key: "experience", re: /^\s*(work experience|experience|employment|professional experience|career history|work history|سابقه( کاری)?|تجربه( کاری)?)\s*$/im },
    { key: "education", re: /^\s*(education|academic background|تحصیلات|سوابق تحصیلی)\s*$/im },
    { key: "skills", re: /^\s*(skills|technical skills|core skills|مهارت‌ها|مهارت ها|توانمندی‌ها)\s*$/im },
    { key: "projects", re: /^\s*(projects|personal projects|selected projects|پروژه‌ها|پروژه ها)\s*$/im },
    { key: "languages", re: /^\s*(languages|language skills|زبان‌ها|زبان ها|زبان‌های خارجی)\s*$/im },
    { key: "courses", re: /^\s*(courses|certifications|certificates|دوره‌ها|گواهینامه‌ها|مدارک)\s*$/im }
  ];

  function findSection(text, key) {
    var def = null;
    for (var i = 0; i < SECTION_HEADERS.length; i++) if (SECTION_HEADERS[i].key === key) def = SECTION_HEADERS[i];
    if (!def) return null;
    var m = def.re.exec(text);
    if (!m) return null;
    var start = m.index + m[0].length;
    var rest = text.slice(start);
    // section ends at the next header-like line
    var end = rest.length;
    var lines = rest.split("\n");
    var pos = 0;
    for (var j = 0; j < lines.length; j++) {
      var line = lines[j].trim();
      if (j > 0 && line.length > 0 && line.length < 40 && /^[A-Za-z\u0600-\u06FF][A-Za-z\u0600-\u06FF\s&\/\-]{2,38}$/.test(line) &&
        /^(work|education|skills|projects|languages|courses|experience|summary|profile|certifications|references|سابقه|تحصیلات|مهارت|پروژه|زبان|دوره|خلاصه)/i.test(line)) {
        end = pos;
        break;
      }
      pos += lines[j].length + 1;
    }
    return rest.slice(0, end);
  }

  function bulletLines(text) {
    return text.split("\n").filter(function (l) {
      var t = l.trim();
      return /^[•\-\*–—·▪◦‣⁃]\s+\S/.test(t) || /^\d+[.)]\s+\S/.test(t);
    });
  }

  function parseMonthYear(s) {
    var m = new RegExp(MONTHS + "\\.?\\s+(\\d{4})", "i").exec(s);
    if (!m) return null;
    var mon = MONTH_IDX[m[1].slice(0, 3).toLowerCase()];
    if (mon === undefined) return null;
    return { y: parseInt(m[2], 10), m: mon };
  }
  function monthsBetween(a, b) { return (b.y - a.y) * 12 + (b.m - a.m); }

  function analyzeResume(rawText, meta) {
    meta = meta || {};
    var text = latinDigits(rawText || "");
    var lines = text.split("\n").map(function (l) { return l.trim(); });
    var nonEmpty = lines.filter(Boolean);
    var words = wordsOf(text);
    var issues = [];
    var strengths = [];
    var infos = [];
    var checks = [];
    var score = 100;
    var isTemplate = !!(meta && meta.template);

    function penalize(amount, finding) {
      score -= amount;
      finding.penalty = amount;
      issues.push(finding);
    }
    function good(checkId, title, detail) {
      strengths.push({ check: checkId, title: title, detail: detail || "" });
      checks.push({ check: checkId, status: "good" });
    }
    function issue(checkId, severity, title, detail, fix, level, extra) {
      var f = { check: checkId, severity: severity, title: title, detail: detail, fix: fix || "", level: level || "core", penalty: 0 };
      if (extra) for (var k in extra) f[k] = extra[k];
      checks.push({ check: checkId, status: severity });
      return f;
    }

    // ---------- 1. length / pages ----------
    var pages = Math.max(1, Math.round(words / 500));
    var expSec = findSection(text, "experience");
    var eduSec = findSection(text, "education");
    var skillsSec = findSection(text, "skills");
    var yearsExp = estimateYears(expSec || text);
    var r = RULES.length || {};
    if (words <= 550) {
      good("length", "طول مناسب: حدود یک صفحه", words + " کلمه، در محدوده یک صفحه است.");
    } else if (words <= 1000) {
      if (yearsExp >= 10) {
        infos.push(issue("length", "info", "رزومه حدود دو صفحه است", words + " کلمه و حدود " + yearsExp + " سال سابقه. قاعده «۱۰ سال → ۲ صفحه» در گروه نقل شده اما اجماع نیست؛ اگر محتوا واقعاً دو صفحه ارزش دارد، قابل قبول است.", r.fix || "", "single"));
      } else {
        penalize(8, issue("length", "warn", "رزومه حدود دو صفحه است", words + " کلمه. قاعده غالب گروه یک صفحه است؛ اگر سابقه‌ات زیر ۱۰ سال است، یک صفحه‌اش کن.", r.fix || "", "core"));
      }
    } else {
      penalize(14, issue("length", "error", "رزومه خیلی طولانی است", words + " کلمه، حدود " + pages + " صفحه. دو صفحه سقف مطلق دانسته شد و سه‌صفحه‌ای بودن در گروه با تمسخر تذکر داده شد.", r.fix || "", "core"));
    }

    // ---------- 2. contact ----------
    var email = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.exec(text);
    var phone = /(\+?\d[\d\s\-()]{6,}\d)/.exec(text);
    var linkedin = /linkedin\.com\/in\/[^\s)>\]]+/i.exec(text);
    var github = /github\.com\/[^\s)>\]]+/i.exec(text);
    var rc = RULES.contact || {};
    if (!email) penalize(6, issue("contact", "error", "ایمیل پیدا نشد", "ایمیل در رزومه الزامی است؛ «اسم، شماره تلفن و ایمیل کافیه».", rc.fix || "", "core"));
    else good("contact", "ایمیل هست", email[0]);
    if (!phone) penalize(4, issue("contact", "warn", "شماره موبایل پیدا نشد", "شماره موبایل باید در رزومه باشد.", rc.fix || "", "core"));
    if (!linkedin) {
      var liWord = /\blinkedin\b/i.test(nonEmpty.slice(0, 5).join(" "));
      if (liWord) {
        infos.push(issue("contact", "info", "لینکدین به‌صورت کلمه در هدر هست", "کلمه LinkedIn در هدر دیده شد اما آدرس آن در متن نیست؛ مطمئن شو هایپرلینک شده باشد و آدرسش شخصی‌سازی‌شده و بدون عدد آخر باشد.", "", "core"));
      } else penalize(3, issue("contact", "warn", "لینکدین در هدر نیست", "لینکدین کانال اصلی جست‌وجوی کار در گروه است (۳٬۶۰۲ پیام)؛ آن را در هدر بگذار.", rc.fix || "", "core"));
    }
    else {
      var li = linkedin[0];
      if (/-\d{4,}/.test(li) || /\/in\/[^\s/]*\d{5,}/.test(li)) {
        penalize(1, issue("contact", "info", "آدرس لینکدین شخصی‌سازی نشده", "عدد آخر آدرس لینکدین را بردار و آدرس را شخصی‌سازی کن.", "در تنظیمات لینکدین، آدرس عمومی پروفایل را کوتاه و بدون عدد کن.", "core"));
      } else good("contact", "لینکدین هست", li);
    }
    if (!github) {
      var techy = /\b(developer|engineer|programmer|software|front-?end|back-?end|full-?stack|devops|توسعه‌دهنده|برنامه‌نویس|مهندس نرم‌افزار)\b/i.test(text);
      var ghWord = /\bgithub\b/i.test(nonEmpty.slice(0, 5).join(" "));
      if (ghWord) {
        infos.push(issue("contact", "info", "گیت‌هاب به‌صورت کلمه در هدر هست", "کلمه GitHub در هدر دیده شد اما آدرس آن در متن نیست؛ مطمئن شو هایپرلینک شده باشد، و گیت‌هاب خالی لینک نده.", "", "core"));
      } else if (techy) penalize(2, issue("contact", "info", "گیت‌هاب در هدر نیست", "اگر پروفایل فعالی داری، گیت‌هاب را در هدر بگذار؛ اما گیت‌هاب خالی لینک نده: «وقتی فعالیت ندارید چرا لینک دادید؟»", rc.fix || "", "core"));
    } else good("contact", "گیت‌هاب هست", github[0]);
    if (/mailto:/i.test(text)) penalize(1, issue("contact", "info", "پیشوند «mailto:» در ایمیل", "پیشوند mailto: را از ایمیل حذف کن.", "به‌جای mailto:you@mail.com فقط you@mail.com بنویس.", "core"));
    if (/https?:\/\/\S{40,}/.test(text)) penalize(2, issue("contact", "warn", "لینک کامل به‌جای هایپرلینک", "URLهای طولانی در متن رزومه ایراد رایج است؛ لینک کامل را ننویس، هایپرلینک کن.", "روی کلمه «LinkedIn» یا «GitHub» لینک بگذار، نه آدرس کامل.", "core"));

    // ---------- 3. job title under name ----------
    var head = nonEmpty.slice(0, 4).join(" ");
    var titleRe = /\b(developer|engineer|designer|manager|analyst|architect|lead|senior|junior|scientist|consultant|specialist|administrator|توسعه‌دهنده|برنامه‌نویس|مهندس|طراح|مدیر|تحلیلگر|مشاور)\b/i;
    if (titleRe.test(head)) good("jobTitle", "عنوان شغلی زیر اسم هست", "");
    else penalize(4, issue("jobTitle", "warn", "عنوان شغلی زیر اسم دیده نشد", "عنوان شغلی باید بلافاصله بعد از اسم بیاید و شبیه شغلی باشد که برایش اپلای می‌کنی.", (RULES.jobTitle || {}).fix || "", "core"));

    // ---------- 4. summary ----------
    var summary = findSection(text, "summary");
    var rs = RULES.summary || {};
    if (!summary) {
      if (isTemplate) {
        infos.push(issue("summary", "info", "قالب: سامری عمداً خالی است", "این متن یک قالب است؛ سامری جای خالی قالب است و موقع استفاده با ۳–۴ خط درباره خودت پرش کن. برای قالب، نداشتن سامری نمره کم نمی‌کند.", "", "low"));
      } else {
        penalize(4, issue("summary", "warn", "بخش سامری پیدا نشد", "توصیه غالب گروه سامری کوتاه ۳–۴ خطی است؛ اما یک صدای مخالف می‌گوید سامری را کلاً حذف کن و موضع میانه این است: «اگه یه چیز کلیشه‌ای می‌خوای بنویسی، ننویس کلاً».", rs.fix || "", "disputed"));
      }
    } else {
      var sw = wordsOf(summary);
      var sBullets = bulletLines(summary).length;
      var sTech = countMatches(summary, /\b(JavaScript|TypeScript|Python|Java|React|Vue|Angular|Node\.?js|Django|Spring|Docker|Kubernetes|AWS|Azure|MySQL|PostgreSQL|MongoDB|Redis|HTML|CSS|Git|Linux|PHP|Go|Rust|C\+\+|Flutter|SQL)\b/g);
      var clich = CLICHES.filter(function (c) { return summary.toLowerCase().indexOf(c.toLowerCase()) !== -1; });
      if (sw > 60) penalize(4, issue("summary", "warn", "سامری خیلی طولانی است", "سامری‌ات " + sw + " کلمه است؛ «۶ خط خیلی برای خلاصه زیاده. ۳ تا ۴ خط کافیه».", rs.fix || "", "core"));
      else good("summary", "سامری کوتاه است", sw + " کلمه.");
      if (sBullets > 0) penalize(3, issue("summary", "warn", "سامری بولت دارد", "«سامری رو با bullet point نوشتین که این برای من عجیبه، این قسمت قراره یه توضیح خلاصه و روان از شما باشه».", "سامری را به پاراگراف روان تبدیل کن.", "core"));
      if (sTech >= 5) penalize(3, issue("summary", "warn", "تکنولوژی‌ها در سامری تکرار شده‌اند", "«تو خلاصه نیازی نیست اسم تکنولوژی‌ها رو ذکر کنی. اونا رو تو بخش مهارت‌ها نوشتی».", "اسم تکنولوژی‌ها را از سامری حذف کن؛ فقط در بخش مهارت‌ها باشند.", "core"));
      if (clich.length) penalize(2, issue("summary", "warn", "سامری کلیشه‌ای است", "عبارت‌های کلیشه‌ای پیدا شد: " + clich.join("، ") + ". سامری باید بگوید چه تجربه منحصربه‌فردی داری، نه اینکه «یوزر فرندلی طراحی می‌کنی، مگه بقیه طراح‌ها هدفشون این نیست؟»", rs.fix || "", "core"));
    }

    // ---------- 5. sections / order ----------
    var rsec = RULES.sections || {};
    if (!expSec) penalize(4, issue("sections", "error", "بخش سابقه کاری پیدا نشد", "سابقه/تجربه کاری پرتکرارترین موضوع تاپیک رزومه است (۸۱۸ پیام).", "بخش Work Experience را با ترتیب زمانی معکوس (جدید به قدیم) اضافه کن.", "core"));
    if (/^\s*employment(\s+history)?\s*$/im.test(text)) penalize(2, issue("sections", "warn", "تیتر بخش استاندارد نیست", "به‌جای Employment بنویسید Work Experience؛ «بخش‌ها یا تو جای درستشون قرار نگرفتن یا تایتل‌های اشتباهی دارن» شایع‌ترین ایراد رزومه‌ها بود.", rsec.fix || "", "core"));
    if (!skillsSec) penalize(3, issue("sections", "warn", "بخش مهارت‌ها پیدا نشد", "مهارت‌ها (۶۱۲ پیام) از پرتکرارترین موضوع‌های تاپیک رزومه است.", "بخش Skills را دسته‌بندی‌شده و فشرده اضافه کن.", "core"));
    if (!eduSec) penalize(2, issue("sections", "info", "بخش تحصیلات پیدا نشد", "تحصیلات (۶۱۵ پیام) بخش استاندارد رزومه است؛ فقط آخرین مدرک کافی است.", "بخش Education را با ترتیب «مقطع، رشته، دانشگاه، تاریخ» اضافه کن.", "core"));
    if (expSec && eduSec) {
      var ei = text.search(/work experience|experience/i);
      var di = text.search(/^\s*education/im);
      if (di !== -1 && ei !== -1 && di < ei && yearsExp >= 5) {
        penalize(2, issue("sections", "info", "تحصیلات قبل از سابقه آمده", "برای باتجربه‌ها تحصیلات بعد از سابقه می‌آید؛ برای تازه‌کارها جلوتر. ترتیب پیشنهادی گروه: تماس ← سامری ← مهارت‌ها ← سابقه ← تحصیلات ← پروژه.", rsec.fix || "", "core"));
      } else good("sections", "ترتیب بخش‌ها درست است", "");
    } else if (expSec && skillsSec) good("sections", "بخش‌های اصلی پیدا شدند", "");

    // ---------- 6-9. bullets ----------
    var bullets = bulletLines(expSec || text);
    var rb = RULES.bulletsAchievement || {};
    var rbc = RULES.bulletsCount || {};
    var rn = RULES.numbers || {};
    var rav = RULES.actionVerbs || {};
    if (bullets.length === 0) {
      penalize(6, issue("bulletsAchievement", "warn", "هیچ بولتی در سابقه کاری نیست", "بولت‌ها مهم‌ترین قسمت رزومه‌اند؛ تجربه را با بولت‌های دستاوردمحور بنویس.", rb.fix || "", "core"));
    } else {
      var duty = 0, withNum = 0, weak = 0, strong = 0, highPct = 0;
      bullets.forEach(function (b) {
        var t = b.replace(/^[•\-\*–—·▪◦‣⁃\d.)\s]+/, "");
        var isDuty = DUTY_STARTS.some(function (re) { return re.test(t); });
        var hasResult = RESULT_VERBS.test(t) || /\d/.test(t);
        if (isDuty && !hasResult) duty++;
        if (/\d/.test(t)) withNum++;
        if (WEAK_STARTS.some(function (re) { return re.test(t); })) weak++;
        if (STRONG_STARTS.test(t)) strong++;
        var pct = t.match(/(\d{2,3})\s*%/g);
        if (pct) pct.forEach(function (p) { if (parseInt(p, 10) >= 80) highPct++; });
      });
      var dutyRatio = duty / bullets.length;
      if (dutyRatio > 0.5) penalize(8, issue("bulletsAchievement", "error", "بولت‌ها وظیفه‌محورند، نه دستاورد", Math.round(dutyRatio * 100) + "٪ از بولت‌ها شرح وظیفه‌اند («مسئول… بودم»، «انجام می‌دادم») نه دستاورد. «مواردی که برای هر پوزیشن نوشتین دستاورد نیستن و صرفاً یه سری خروجی مجهول هستن».", rb.fix || "", "core", { example: rb.example }));
      else if (dutyRatio > 0.25) penalize(4, issue("bulletsAchievement", "warn", "بخشی از بولت‌ها وظیفه‌محورند", Math.round(dutyRatio * 100) + "٪ از بولت‌ها شرح وظیفه‌اند؛ آن‌ها را به دستاورد تبدیل کن.", rb.fix || "", "core", { example: rb.example }));
      else good("bulletsAchievement", "بولت‌ها دستاوردمحورند", "فقط " + Math.round(dutyRatio * 100) + "٪ وظیفه‌محور.");

      if (withNum === 0) penalize(4, issue("numbers", "warn", "هیچ عددی در بولت‌ها نیست", "توصیه غالب گروه عدد دادن است (۵۲۵ پیام)، اما فقط اگر واقعی و قابل دفاع باشد. یک مخالفت جدی هم هست: اگر نتوانی متریک را در مصاحبه توضیح دهی، به حساب عدم صداقت گذاشته می‌شود. اگر عدد نداری، مقیاس کار را بگو.", rn.fix || "", "disputed"));
      else if (withNum / bullets.length < 0.2) penalize(3, issue("numbers", "info", "عدد در بولت‌ها کم است", "فقط " + withNum + " تا از " + bullets.length + " بولت عدد دارند؛ «توی شغل اخیرتون یکم از دستاوردهاتون با عدد و رقم بیشتر بگید».", rn.fix || "", "core"));
      else good("numbers", "بولت‌ها عدد و متریک دارند", withNum + " تا از " + bullets.length + " بولت.");

      if (highPct > 0) penalize(Math.min(4, highPct * 2), issue("numbers", "warn", "عددهای خیلی بالا: آماده دفاع باش", highPct + " ادعای بهبود بالای ۸۰٪ پیدا شد. در گروه ادعاهای «۷۸٪ بهبود» و «۹۲٪ بهبود» «اغراق‌آمیز» خوانده شدند؛ مطمئن شو که می‌توانی روش اندازه‌گیری و قبل/بعد را در مصاحبه توضیح دهی.", rn.fix || "", "core"));

      if (weak > 0) penalize(Math.min(5, weak), issue("actionVerbs", "warn", "شروع ضعیف بولت‌ها", weak + " بولت با فعل ضعیف شروع شده‌اند («بودم»، «انجام دادم»، «مسئول بودم»).", rav.fix || "", "core"));
      if (strong > 0) good("actionVerbs", "افعال کنشی در بولت‌ها", strong + " بولت با فعل کنشی شروع شده‌اند.");

      // bullets per job
      var jobBlocks = splitJobs(expSec || "");
      var over = jobBlocks.filter(function (j) { return j.bullets > 5; });
      if (over.length) penalize(Math.min(6, over.length * 3), issue("bulletsCount", "warn", "بولت‌های یک شغل خیلی زیاد است", over.length + " شغل بیش از ۵ بولت دارند؛ «۱۰ تا بولت هم خیلی زیاده. حداکثر ۵ تا میتونه کافی باشه».", rbc.fix || "", "core"));
      else if (jobBlocks.length) good("bulletsCount", "تعداد بولت هر شغل مناسب است", "");
    }

    // ---------- 10. dates ----------
    var rd = RULES.dates || {};
    var monthYearCount = countMatches(text, new RegExp(MONTHS + "\\.?\\s+\\d{4}", "gi"));
    var yearOnly = text.match(/\b(19|20)\d{2}\s*[-–—]\s*((19|20)\d{2}|present|now)\b/gi) || [];
    var yearOnlyReal = yearOnly.filter(function (d) { return !new RegExp(MONTHS, "i").test(d); });
    if (yearOnlyReal.length > 0 && monthYearCount === 0) {
      if (!isTemplate) penalize(3, issue("dates", "warn", "تاریخ‌ها فقط با سال نوشته شده‌اند", yearOnlyReal.length + " بازه فقط سال دارند («2021 تا 2022 می‌تونه فقط یک ماه آخر 2021 و یک ماه اول 2022 باشه»).", rd.fix || "", "core"));
    } else if (monthYearCount > 0) good("dates", "تاریخ‌ها با ماه و سال‌اند", monthYearCount + " تاریخ ماه‌دار پیدا شد.");
    if (/\bpresent\b/i.test(text) && !/present/i.test(text.slice(0, 200))) {
      // present exists somewhere; check it has a start date
      var presIdx = text.search(/\bpresent\b/i);
      var around = text.slice(Math.max(0, presIdx - 60), presIdx);
      if (!new RegExp(MONTHS, "i").test(around) && !/\d{4}/.test(around)) {
        if (!isTemplate) penalize(2, issue("dates", "warn", "تاریخ شروع شغل فعلی جا افتاده", "«از چه تاریخی شروع به کار کردید؟ چرا فقط Present؟»", rd.fix || "", "core"));
      }
    }
    if (isTemplate && monthYearCount === 0) {
      infos.push(issue("dates", "info", "قالب: تاریخ‌ها جای خالی‌اند", "تاریخ‌ها در قالب با «Month Year» آمده‌اند؛ موقع استفاده با ماه و سال واقعی پرشان کن. برای قالب، مشخص نبودن تاریخ نمره کم نمی‌کند.", "", "low"));
    }
    // overlaps
    var ranges = extractRanges(expSec || text);
    var overlapFound = false;
    for (var oi = 0; oi < ranges.length; oi++) for (var oj = oi + 1; oj < ranges.length; oj++) {
      // only month-precise ranges can prove a real overlap; year-only
      // ranges (Jan–Dec) would flag back-to-back jobs as overlapping
      if (ranges[oi].precise && ranges[oj].precise && rangesOverlap(ranges[oi], ranges[oj])) overlapFound = true;
    }
    if (overlapFound && !/\b(full-?time|part-?time|remote|تمام‌وقت|پاره‌وقت|ریموت)\b/i.test(text)) {
      penalize(2, issue("overlap", "warn", "هم‌پوشانی شغل‌ها بدون توضیح", "دو بازه کاری هم‌پوشانی دارند اما نوع همکاری مشخص نیست؛ «هم‌پوشانی کار در دو شغل در رزومه واضح نیست. چون ذکر نکردین کار تمام‌وقت بوده یا پاره‌وقت».", (RULES.overlap || {}).fix || "", "core"));
    }

    // ---------- 11. skills ----------
    var rsk = RULES.skills || {};
    if (skillsSec) {
      var skillText = skillsSec.replace(/[\n\r]+/g, ", ");
      var items = skillText.split(/[,،;|]/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 1 && s.length < 40; });
      var catLabels = countMatches(skillsSec, /\b(languages?|backend|frontend|databases?|devops|cloud|infrastructure|tools?|frameworks?|testing|security|زبان‌ها|دیتابیس|ابزارها|فرانت‌اند|بک‌اند|زیرساخت|ابر)\b/gi);
      if (items.length > 25) penalize(4, issue("skills", "warn", "لیست مهارت‌ها خیلی بلند است", items.length + " مهارت شمرده شد؛ «تعداد مهارتی که نوشتین خیلی زیاده، این باعث میشه باورپذیر نباشه».", rsk.fix || "", "core"));
      else if (items.length >= 12 && catLabels === 0) penalize(3, issue("skills", "warn", "مهارت‌ها دسته‌بندی نشده‌اند", items.length + " مهارت بدون دسته‌بندی؛ «توی بخش مهارت‌هاتم یه‌خورده ساختارش بهم‌ریخته‌ست… زبان‌ها، ابزارها، دیتابیس و امنیتو جدا دسته‌بندی کنی».", rsk.fix || "", "core"));
      else if (items.length > 0) good("skills", "بخش مهارت‌ها فشرده و مرتب است", items.length + " مهارت" + (catLabels > 0 ? " در " + catLabels + " دسته" : "") + ".");
      // repetition of skills in jobs
      var restText = text.replace(skillsSec, " ");
      var repeated = items.filter(function (it) {
        if (it.length < 3) return false;
        var esc = it.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return countMatches(restText, new RegExp("\\b" + esc + "\\b", "gi")) >= 4;
      });
      if (repeated.length) penalize(2, issue("skills", "info", "تکرار تکنولوژی در شغل‌ها", "این‌ها در چند جا تکرار شده‌اند: " + repeated.slice(0, 4).join("، ") + ". «فکر می‌کنم می‌خواستین تکرار کلمه پایتون تو رزومتون زیاد کنید… نمی‌خواد اینقدر تاکید کنید».", "تکنولوژی‌ها فقط یک بار در بخش مهارت‌ها باشند.", "core"));
      if (/(\d{1,3}\s*%|★{2,}|☆{2,})/.test(skillsSec)) {
        infos.push(issue("skills", "info", "سطح مهارت با درصد یا ستاره", "درباره نشان دادن سطح مهارت در گروه اجماع نیست: یک نفر می‌گوید سطح را نشان بده (بیگینر تا ادونس)، یک نفر می‌گوید «برا اسکیل‌ها درصد ننویس، تو مصاحبه مشخص میشه».", "", "disputed"));
      }
    }

    // ---------- 12. projects ----------
    var projSec = findSection(text, "projects");
    var rp = RULES.projects || {};
    if (!projSec) {
      if (yearsExp < 2) penalize(4, issue("projects", "warn", "بخش پروژه پیدا نشد", "برای تازه‌کار، پروژه جای تجربه را می‌گیرد.", rp.fix || "", "core"));
      else penalize(1, issue("projects", "info", "بخش پروژه پیدا نشد", "پروژه‌ها (۷۰۳ پیام) از پرتکرارترین موضوع‌های تاپیک رزومه‌اند.", rp.fix || "", "core"));
    } else if (!/https?:\/\/|github\.com/i.test(projSec)) {
      penalize(3, issue("projects", "warn", "پروژه‌ها لینک ندارند", "«برای پروژه‌هاتون یا لینکشون رو هایپرلینک کنید یا گیتهاب پروژه رو هایپرلینک کنید».", rp.fix || "", "core"));
    } else good("projects", "پروژه‌ها لینک دارند", "");

    // ---------- 13. education ----------
    if (eduSec) {
      var degrees = countMatches(eduSec, /\b(b\.?sc|m\.?sc|ph\.?d|bachelor|master|diploma|associate|کارشناسی|کارشناسی ارشد|دکتری|دیپلم|کاردانی)\b/gi);
      if (degrees >= 3) penalize(2, issue("education", "info", "مدارک تحصیلی زیاد", degrees + " مدرک شمرده شد؛ برای باتجربه‌ها فقط آخرین مدرک کافی است.", (RULES.education || {}).fix || "", "core"));
      else good("education", "بخش تحصیلات مرتب است", "");
      if (/\bgpa\b|\bمعدل\b/i.test(eduSec)) {
        infos.push(issue("education", "info", "معدل (GPA) ذکر شده", "معدل فقط ۳۴ پیام در تاپیک دارد و عمدتاً در بافت دکتری بحث شد؛ معدل پایین را باید با مقاله جبران کرد.", "", "low"));
      }
    }

    // ---------- 14. languages ----------
    var langSec = findSection(text, "languages");
    var rl = RULES.languages || {};
    if (!langSec) penalize(3, issue("languages", "warn", "بخش زبان پیدا نشد", "«مهارت زبان رو اضافه کنید»؛ جا انداختن بخش زبان ایراد رایج است.", rl.fix || "", "core"));
    else {
      if (/\b[ABC][12]\b/.test(langSec)) good("languages", "سطح زبان با CEFR مشخص است", "");
      else penalize(2, issue("languages", "info", "سطح زبان مشخص نیست", "برای هر زبان یک سطح کلی با CEFR بنویس (A1 تا C2).", rl.fix || "", "core"));
      if (/\b(reading|writing|listening|speaking)\b/i.test(langSec) && countMatches(langSec, /\b(reading|writing|listening|speaking)\b/gi) >= 3) {
        penalize(2, issue("languages", "warn", "زبان به زیرمهارت تفکیک شده", "«برای زبان‌ها، نیازی نیست تفکیک دانش کنی. یه سطح کلی بنویس».", "به‌جای تفکیک Reading/Writing، یک سطح کلی بنویس: English: B2.", "core"));
      }
    }

    // ---------- 15. personal info ----------
    var rper = RULES.personal || {};
    var personalFound = [];
    PERSONAL_PATTERNS.forEach(function (p) {
      if (p.re.test(text)) personalFound.push(p.label);
    });
    // photo can't be detected from text, so say so in infos
    if (personalFound.length) {
      penalize(Math.min(8, personalFound.length * 4), issue("personal", "error", "اطلاعات شخصی اضافه پیدا شد", personalFound.join("، ") + " در رزومه هست. «هیچ اطلاعات اضافه‌ای قرار ندید؛ سن، جنسیت، عکس، وضعیت تاهل و… همه رو پاک کنید».", rper.fix || "", "core"));
    } else good("personal", "اطلاعات شخصی اضافه نیست", "سن، جنسیت، وضعیت تاهل و ملیت در متن دیده نشد.");
    var targetsGermany = /\b(germany|deutschland|berlin|munich|hamburg|آلمان|برلین|مونیخ)\b/i.test(text);
    if (targetsGermany) {
      infos.push(issue("personal", "info", "نکته آلمان: عکس", "اگر برای آلمان اپلای می‌کنی، بدان که عکس در رزومه آلمانی عادی دانسته شد و یک عضو می‌گوید با فرمت آلمانیِ عکس‌دار کانورژن بالاتری گرفته؛ این استثنای ثبت‌شده قاعده «بدون عکس» است.", "", "disputed"));
    }
    var loc = RULES.location || {};
    if (/\b(iran|tehran|karaj|isfahan|shiraz|tabriz|ایران|تهران|کرج)\b/i.test(text)) {
      infos.push(issue("location", "info", "محل سکونت (ایران): اختلاف حل‌نشده", "یک سو می‌گوید وقتی از ایران اپلای می‌کنی لوکیشن را نگذار؛ سوی دیگر می‌گوید کشور را ذکر کن (مثلاً Sanandaj, Iran). گروه این را حل نکرده است.", loc.fix || "", "disputed"));
    }
    infos.push(issue("personal", "info", "درباره عکس", "از روی متن نمی‌توانم بگویم عکست هست یا نه؛ قاعده گروه: بدون عکس، به‌جز رزومه آلمانی.", "", "core"));

    // ---------- 16. ATS / format ----------
    var rats = RULES.ats || {};
    var exotic = text.match(/[✦❖➤➢❀✿✧✩☛☞❯❱⟡⬢⬣]/g);
    if (exotic && exotic.length) penalize(2, issue("ats", "warn", "کاراکترهای تزئینی غیراستاندارد", exotic.length + " کاراکتر تزئینی پیدا شد که ممکن است ATS آن را نخواند؛ از کاراکترهای یونیکد استاندارد استفاده کن.", rats.fix || "", "core"));
    else good("ats", "کاراکترهای غیراستاندارد نیست", "");
    var rf = RULES.format || {};
    if (meta.format === "pdf") good("format", "فرمت PDF است", "«PDF بفرستید»: ۸۷ پیام در تاپیک.");
    else if (meta.format === "docx") penalize(3, issue("format", "warn", "فایل Word است، نه PDF", "«هیچ وقت، هیچ وقت، هیچ وقت به جز فرمت پی دی اف هیچ فایل دیگه‌ای رو نفرسید… مخصوصاً مایکروسافت ورد».", "نسخه نهایی را PDF بفرست.", "core"));
    else infos.push(issue("format", "info", "نسخه نهایی را PDF بفرست", "«هیچ وقت… به جز فرمت پی دی اف هیچ فایل دیگه‌ای رو نفرسید». اسم فایل هم مهم است، مثلاً resume_name_date.pdf.", rf.fix || "", "core"));
    if (/lebenslauf/i.test(text)) penalize(1, issue("format", "info", "کلمه Lebenslauf به‌عنوان تیتر", "«به معنی رزومه هست، نیازی نیست توی رزومه ذکر بشه».", "تیتر Lebenslauf را حذف کن.", "core"));
    if (/europass/i.test(text)) {
      infos.push(issue("template", "info", "Europass", "Europass در ۲۰۲۰–۲۰۲۱ توصیه شد، اما بعداً دیگر توصیه نشد و یک تجربه منفی ثبت شده است (نمره ۳۴ از ResumeWorded).", "", "core"));
    }
    if (/harvard/i.test(text)) {
      infos.push(issue("template", "info", "قالب هاروارد", "«قالب هاروارد» در این گروه توصیه پرتکرار نیست؛ فقط ۱ بار در کل تاپیک آمده و یک توصیه تک‌نفره در ۲۰۲۶ است.", "", "single"));
    }

    // ---------- 17. spelling ----------
    var rspell = RULES.spelling || {};
    var typos = [];
    Object.keys(TYPO_MAP).forEach(function (w) {
      var re = new RegExp("\\b" + w + "\\b", "gi");
      var m = text.match(re);
      if (m) typos.push(w + " ← " + TYPO_MAP[w]);
    });
    if (typos.length) penalize(Math.min(6, typos.length * 2), issue("spelling", "warn", "غلط املایی احتمالی", typos.slice(0, 6).join("، ") + ". «سعی کنید غلط تایپی… اصلاً اتفاق نیفته».", rspell.fix || "", "core"));
    else good("spelling", "غلط املایی رایج پیدا نشد", "قبل از فرستادن، با Grammarly یا QuillBot هم چک کن.");

    // ---------- gaps (info only, no rule in data) ----------
    var gaps = detectGaps(ranges);
    if (gaps.length) {
      infos.push(issue("dates", "info", "فاصله بین شغل‌ها", "بین دو شغل " + gaps[0] + " ماه فاصله دیده می‌شود. برای گپ شغلی، قاعده کلیِ ثبت‌شده‌ای در داده نیست؛ فقط برای گپ تحصیلی در اپلای دکتری توصیه شده که در کاورلتر توضیح بدهی.", "", "low"));
    }

    // ---------- score ----------
    if (score < 5) score = 5;
    if (score > 100) score = 100;
    var grade = score >= 85 ? "عالی" : score >= 70 ? "خوب" : score >= 50 ? "نیاز به بازبینی جدی" : "نیاز به بازنویسی";

    // sort issues: errors first, then warns, then infos; keep penalties visible
    issues.sort(function (a, b) {
      var rank = { error: 0, warn: 1, info: 2 };
      return (rank[a.severity] - rank[b.severity]) || (b.penalty - a.penalty);
    });

    return {
      score: score, grade: grade, words: words, pages: pages, yearsExp: yearsExp,
      bullets: bullets.length,
      strengths: strengths, issues: issues, infos: infos, checks: checks
    };
  }

  function estimateYears(text) {
    var ranges = extractRanges(text);
    if (!ranges.length) return 0;
    var total = 0;
    ranges.forEach(function (rg) { total += Math.max(0, monthsBetween(rg.start, rg.end)); });
    return Math.round(total / 12 * 10) / 10;
  }

  function extractRanges(text) {
    var out = [];
    var re = new RegExp(MONTHS + "\\.?\\s+(\\d{4})\\s*[-–—to]+\\s*(?:" + MONTHS + "\\.?\\s+)?(\\d{4}|present|now|current)", "gi");
    var m;
    while ((m = re.exec(text)) !== null) {
      var sMon = MONTH_IDX[m[1].slice(0, 3).toLowerCase()];
      var sY = parseInt(m[2], 10);
      var eY, eMon;
      if (/present|now|current/i.test(m[4] || "")) { eY = 2026; eMon = 11; }
      else { eY = parseInt(m[4], 10); eMon = m[3] ? MONTH_IDX[m[3].slice(0, 3).toLowerCase()] : 11; }
      if (sMon === undefined || eMon === undefined) continue;
      out.push({ start: { y: sY, m: sMon }, end: { y: eY, m: eMon }, precise: true });
    }
    if (out.length) return out;
    // fallback: year-only ranges (2021 - 2022), less precise, Jan to Dec
    var re2 = /\b(19|20)\d{2}\s*[-–—]\s*((19|20)\d{2}|present|now|current)\b/gi;
    while ((m = re2.exec(text)) !== null) {
      var sY2 = parseInt(m[0].slice(0, 4), 10);
      var ePart = (m[2] || "").toLowerCase();
      var eY2 = /present|now|current/.test(ePart) ? 2026 : parseInt(ePart, 10);
      if (!eY2) continue;
      out.push({ start: { y: sY2, m: 0 }, end: { y: eY2, m: 11 }, precise: false });
    }
    return out;
  }

  function rangesOverlap(a, b) {
    var aS = a.start.y * 12 + a.start.m, aE = a.end.y * 12 + a.end.m;
    var bS = b.start.y * 12 + b.start.m, bE = b.end.y * 12 + b.end.m;
    return aS < bE && bS < aE;
  }

  function detectGaps(ranges) {
    var gaps = [];
    var sorted = ranges.slice().sort(function (a, b) { return (a.start.y * 12 + a.start.m) - (b.start.y * 12 + b.start.m); });
    for (var i = 1; i < sorted.length; i++) {
      var prevEnd = sorted[i - 1].end.y * 12 + sorted[i - 1].end.m;
      var curStart = sorted[i].start.y * 12 + sorted[i].start.m;
      var gap = curStart - prevEnd - 1;
      if (gap >= 12) gaps.push(gap);
    }
    return gaps;
  }

  function splitJobs(expSec) {
    if (!expSec) return [];
    var lines = expSec.split("\n");
    var jobs = [];
    var cur = null;
    lines.forEach(function (line) {
      var t = line.trim();
      var hasDate = new RegExp(MONTHS + "\\.?\\s+\\d{4}", "i").test(t) || /\b(19|20)\d{2}\b/.test(t);
      var isBullet = /^[•\-\*–—·▪◦‣⁃]\s+\S/.test(t);
      if (!isBullet && t.length > 3 && hasDate && /[A-Za-z\u0600-\u06FF]/.test(t)) {
        if (cur) jobs.push(cur);
        cur = { bullets: 0 };
      }
      if (isBullet && cur) cur.bullets++;
      if (isBullet && !cur) { cur = { bullets: 1 }; }
    });
    if (cur) jobs.push(cur);
    return jobs;
  }

  var EXPORT = { analyzeResume: analyzeResume, estimateYears: estimateYears };
  if (typeof module !== "undefined" && module.exports) module.exports = EXPORT;
  root.RESUMATO_ENGINE = EXPORT;
})(typeof window !== "undefined" ? window : globalThis);
