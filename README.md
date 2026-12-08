# Rezomeh

**Rezomeh**: بررسی رایگان رزومه، بر اساس حرف‌های واقعی مهاجران کاری.

نام برند **Rezomeh** است؛ تگ‌لاین فارسی «رزومه‌ت ۶ ثانیه وقت داره» در هیرو می‌آید. رابط کاربری با اسکیل anti-slop بازنویسی شده است (حین کار).

آدرس نهایی: `https://rezomeh.github.io/`

## چیست؟

دو نما دارد: **صفحه معرفی** و **گفت‌وگوی بررسی**.

صفحه معرفی: اسم Rezomeh، تگ‌لاین «رزومه‌ت ۶ ثانیه وقت داره»، جمله‌ای ساده درباره کار ابزار، نمونه بررسی (رزومه نمونه ضعیف با نمره واقعی ۴۱ از ۱۰۰)، منبع داده‌ها (۱۳۸٬۵۸۰ پیام، ۹ موضوع) و سؤال‌های پرتکرار با جواب‌های واقعی.

گفت‌وگوی بررسی، متن رزومه را می‌گیرد و این‌ها را برمی‌گرداند:

- **نمره از ۱۰۰** + نقاط قوت
- **فهرست ایرادها**: هر کدام با راه‌حل مشخص و مثال قبل و بعد
- **پاسخ به سؤال‌های بعدی** در همان گفت‌وگو («بولت‌هام چطوره؟»، «برای آلمان عکس بذارم؟» …)

منبع همه قواعد: تحلیل ۱۳۸٬۵۸۰ پیام گروه تلگرام **Tech Immigrants** (۲۰۲۰ تا ۲۰۲۶)، تاپیک رزومه با ۲۰٬۵۲۲ پیام. جایی که گروه اختلاف‌نظر داشته (مثلاً عدد در بولت‌ها، عکس برای آلمان، محل سکونت)، هر دو طرف نشان داده می‌شود؛ جایی که داده کم بوده (مثلاً حقوق در رزومه)، صریح گفته می‌شود «داده‌ای نیست» و حدس زده نمی‌شود.

## بررسی فوری و بررسی عمیق

- **بررسی فوری (قانون‌محور)**: ۱۰۰٪ داخل مرورگر، بدون ثبت‌نام، بدون فرستادن متن رزومه به سرور، رایگان برای مهمان. متن رزومه هرگز از مرورگر خارج نمی‌شود.
- **بررسی عمیق با هوش مصنوعی**: روی Worker (Cloudflare) انجام می‌شود و ورود می‌خواهد. ورود رایگان است و بررسی عمیق سقف روزانه دارد. نشست با کوکی httpOnly نگه داشته می‌شود؛ هیچ توکنی در جاوااسکریپت یا localStorage ذخیره نمی‌شود.

روش اصلی ورود، **ورود با گوگل** است: دکمه «ورود با گوگل» اولین دکمه در پنجره ورود است و با یک جابه‌جایی کامل صفحه به `${RESUMATO_API_BASE}/auth/google` می‌رود؛ کل OAuth را Worker انجام می‌دهد و فرانت‌اند هیچ توکن یا کدی نمی‌بیند. بعد از برگشت از گوگل، Worker کوکی نشست را می‌گذارد و کاربر را به همین برنامه برمی‌گرداند؛ ورود با همان فراخوانی `GET /api/auth/me` در بارگذاری صفحه بازیابی می‌شود. **ایمیل و گذرواژه** زیر دکمه گوگل می‌ماند، با برچسب «یا با ایمیل ادامه بده»؛ گذرواژه حداقل ۸ کاراکتر است.

ورود فقط برای هویت و سقف روزانه است، نه برای پول گرفتن؛ هیچ اشتراک، پلن و پرداختی در کار نیست.

### اتصال تلگرام و سابقه‌ی بررسی‌ها

- **اتصال تلگرام**: وقتی وارد شده‌ای، دکمه «اتصال تلگرام» در بالای صفحه دیده می‌شود. روی آن بزن تا لینک اتصال (`https://t.me/<bot>?start=link_<code>`) را بگیری؛ روی لینک در تلگرام بزن تا حسابت وصل شود. بعد از آن بررسی‌های وب و تلگرام در یک سابقه می‌آیند. ربات تلگرام خودش در Worker زندگی می‌کند؛ اینجا فقط لینک اتصال ساخته می‌شود.
- **سابقه‌ی بررسی‌ها**: وقتی وارد شده‌ای، بخش «سابقه‌ی بررسی‌ها» زیر گفت‌وگو دیده می‌شود؛ نمره، منبع (وب / تلگرام)، خلاصه و تاریخ هر بررسی، از جدید به قدیم. اگر هنوز بررسی‌ای ثبت نشده باشد، یک جمله ساده می‌گوید که سابقه‌ای نیست.

### شمردن کاربران و آمار مدیر

- **شمردن ناشناس (وب)**: در بارگذاری صفحه، یک شناسه تصادفی (UUID) در `localStorage` با کلید `resumato_anon_id` ساخته یا خوانده می‌شود و فقط یک بار در هر نشست مرورگر به `POST /api/anon` فرستاده می‌شود؛ فقط همین شناسه، بدون هیچ متن رزومه و بدون هیچ اطلاعات شخصی. اگر سرور در دسترس نباشد، هیچ خطایی نشان داده نمی‌شود و بررسی ادامه پیدا می‌کند. این شناسه برای ورود یا هویت استفاده نمی‌شود.
- **آمار مدیر**: وقتی وارد شده‌ای، `GET /api/stats` فراخوانی می‌شود؛ فقط اگر سرور بگوید کاربر مدیر است (۲۰۰)، کارت کوچک «آمار مدیر» کنار سابقه دیده می‌شود: کاربران ثبت‌نام‌شده (دقیق)، کاربران ناشناس وب و تلگرام (تقریبی)، بررسی‌ها به تفکیک وب و تلگرام، و مجموع بررسی‌های عمیق. در غیر این صورت کارت بی‌صدا پنهان می‌ماند.

### تنظیم Worker

فایل `config.js` فقط آدرس پایه API را دارد (بدون کلید و رمز):

```js
window.RESUMATO_API_BASE = ""; // مثلا https://resumato-api.<subdomain>.workers.dev
```

پیش‌فرض خالی یعنی همان مبدا (`/api`). اگر Worker هنوز بالا نیست، ورود و بررسی عمیق با پیام خطای واقعی (علت + قدم بعدی) ناموفق می‌شوند و بررسی فوری بدون مشکل کار می‌کند.

### کتابخانه‌های CDN

فقط دو کتابخانه از CDN خوانده می‌شوند (برای خواندن فایل، نه برای فرستادن داده):

- `pdf.js` (cdnjs): خواندن PDF داخل مرورگر
- `mammoth.js` (cdnjs): خواندن Word (.docx) داخل مرورگر

فونت Vazirmatn از Google Fonts خوانده می‌شود؛ اگر در دسترس نباشد، فونت سیستمی جایگزین می‌شود.

## حمایت داوطلبانه

بررسی رزومه **همیشه رایگان** است و هیچ‌وقت کسی به‌خاطر پول محروم نمی‌شود. بخش «حمایت» فقط **بعد از تحویل بررسی** ظاهر می‌شود: نه قبل از آن، نه پاپ‌آپ، نه اجبار. متن آن: پرداخت داوطلبانه، مثلاً بعد از ساخت رزومه‌ی خوب، تا برای نفر بعدی هم رایگان بماند.

هیچ اشتراک ماهانه‌ای نیست؛ پرداخت یک‌باره هم فقط یک گزینه احتمالی آینده است و الان ساخته نشده است.

> ⚠️ هنوز هیچ لینک پرداخت واقعی نیست. در `index.html` یک `TODO` مشخص هست؛ لینک را آنجا بگذارید.

## اجرای محلی

```bash
cd rezomeh
python3 -m http.server 8000
# بعد در مرورگر: http://localhost:8000
```

یا هر سرور استاتیک دیگری. برای تست موتور بررسی بدون مرورگر:

```bash
node -e "const e=require('./engine.js'); const s=require('./samples.js'); console.log('weak:', e.analyzeResume(s.WEAK).score); console.log('strong:', e.analyzeResume(s.STRONG).score);"
```

تست فرانت‌اند (بدون مرورگر، با استاب DOM):

```bash
node test-landing.js    # لندینگ: ساختار، فونت‌ها، ریاضی گیج، کلیک همه کنترل‌ها، کنتراست
node test-frontend.js   # نمای گفت‌وگو و جدایی لندینگ/اپ
node contrast-check.js  # کنتراست پالت بروتالیست نمای گفت‌وگو
```

## فایل‌ها

| فایل | توضیح |
|---|---|
| `index.html` | صفحه اصلی: هدر ورود با منوی همبرگر موبایل، نمای معرفی (گیج نمونه، کارت رزومه نمونه قوی، آمار، مراحل، منبع داده، سؤال‌ها)، نمای گفت‌وگو، بخش سابقه، بخش حمایت، فوتر، دیالوگ ورود و دیالوگ تلگرام |
| `styles.css` | استایل صفحه: لندینگ ادیتوریال (سبز تیره + کرم + یک قرمز، فونت انجمن و ایران‌سنس)؛ نمای گفت‌وگو بروتالیست (سفید و مشکی با یک رنگ لایم اسیدی، حاشیه‌های ضخیم، گوشه‌های تیز)؛ راست‌چین فارسی، موبایل‌اول |
| `config.js` | فقط آدرس پایه API برای Worker (بدون کلید و رمز) |
| `anon.js` | شمارش ناشناس وب: شناسه تصادفی در localStorage (`resumato_anon_id`) و یک پینگ fire-and-forget به `POST /api/anon` در هر نشست؛ فقط شناسه، بدون متن رزومه |
| `auth.js` | ماژول جداگانه ورود/ثبت‌نام/خروج: ورود با گوگل (اصلی، جابه‌جایی به `/auth/google`) و گذرواژه (جایگزین؛ اگر بک‌اند به مجیک‌لینک رفت، فقط همین فایل عوض می‌شود) |
| `rules.js` | پایگاه دانش: همه قواعد و پاسخ‌های Q&A، با برچسب منبع (پرتکرار / تک‌نفره / اختلاف‌نظر / داده کم) |
| `engine.js` | موتور بررسی: تابع خالص `analyzeResume(text, meta)`، قابل تست در Node |
| `samples.js` | دو رزومه نمونه (ضعیف و قوی) برای دمو و تست |
| `app.js` | منطق چت، آپلود PDF/Word، نمایش نمره و ایرادها، تعویض نما، بررسی عمیق با هوش مصنوعی، اتصال تلگرام، سابقه‌ی بررسی‌ها، کارت آمار مدیر |
| `test-landing.js` | هارنس تست لندینگ (۷۱ چک): ساختار، فونت‌ها، گیج زنده، کلیک کنترل‌ها، کنتراست، ۳۷۵ پیکسل |
| `test-frontend.js` | هارنس تست نمای گفت‌وگو و جدایی لندینگ/اپ (۱۰۳ چک) |
| `contrast-check.js` | کنتراست پالت بروتالیست نمای گفت‌وگو |
| `assets/fonts/` | فونت‌های محلی: Anjoman Max FN ‏(Black/Bold/SemiBold)‏ و IranSansX Variable؛ لایسنس وب با کاربر است |
| `DESIGN-NOTES.md` | دلیل هر تصمیم طراحی (R-31) و گزارش Delivery Gate بازنویسی anti-slop |

## برای لایو شدن چه مانده؟

1. ساخت ریپو `rezomeh.github.io` در گیت‌هاب (org rezomeh)
2. پوش همین فایل‌ها به شاخه `main`
3. فعال کردن GitHub Pages (Settings → Pages → Deploy from branch → main, root)

بعد از آن، آدرس `https://rezomeh.github.io/` زنده می‌شود.

---

# Rezomeh: Resume Review (English)

A free resume-review chatbot, grounded in real words from thousands of job-seeking immigrants.

Live URL (after publish): `https://rezomeh.github.io/`

## What it does

Two views: a **landing page** and the **review chat**.

The landing page: the Rezomeh brand, the Persian tagline «رزومه‌ت ۶ ثانیه وقت داره», one plain sentence about what it does, a real sample review (the weak sample, scored 41/100 by the same engine), the data source (138,580 messages, 9 topics), and a short FAQ with only real answers.

The review chat takes your resume text and returns:

- **A score out of 100** + strengths
- **A list of issues**, each with a concrete fix and a before/after example
- **Follow-up Q&A** in the same chat («How are my bullets?», «Should I add a photo for Germany?» …)

Every rule comes from an analysis of **138,580 messages** from the Telegram group **Tech Immigrants** (2020–2026), including 20,522 messages in the resume topic. Where the group disagreed (numbers in bullets, photos for Germany, listing your location), both sides are shown. Where data was thin (e.g. salary in a resume), the bot honestly says "no data" instead of guessing.

## Instant review and AI deep review

- **Instant (rule-based) review**: 100% in the browser, no signup, free for guests; resume text is never sent to a server.
- **AI deep review**: runs on a Cloudflare Worker and requires sign-in. Sign-in is free and the deep review has a daily cap. The session is an httpOnly cookie; no token is stored in JavaScript or localStorage.

The primary sign-in is **Google**: the «ورود با گوگل» button is the first button in the sign-in dialog and navigates top-level to `${RESUMATO_API_BASE}/auth/google`; the Worker owns the whole OAuth flow and the frontend never sees a token or a code. After Google, the Worker sets the session cookie and redirects back to this app, and sign-in is restored by the same `GET /api/auth/me` call on page load. **Email and password** stay below the Google button as the fallback, labelled «یا با ایمیل ادامه بده»; passwords are at least 8 characters.

### Telegram linking and review history

- **Telegram linking**: when signed in, a «اتصال تلگرام» button appears in the header. It fetches a deep link (`https://t.me/<bot>?start=link_<code>`); tapping it in Telegram links the account, so web and Telegram reviews share one history. The bot itself lives in the Worker; this page only creates the link.
- **Review history**: when signed in, a «سابقه‌ی بررسی‌ها» section under the chat lists past reviews newest first: score, source (وب / تلگرام), summary, date. An empty history gets one plain sentence, not a fake list.

Sign-in exists for identity and the daily cap, not for charging; there is no subscription, plan, or payment anywhere.

### Anonymous counting and owner stats

- **Anonymous counting (web)**: on page load, a random UUID is created or read from `localStorage` (`resumato_anon_id`) and sent once per browser session to `POST /api/anon`, only the UUID, no resume text, no personal data. If the server is unreachable, nothing is shown and the review continues. The ID is never used for sign-in or identity.
- **Owner stats**: when signed in, `GET /api/stats` is called; only if the server says the user is the owner (200) does a small «آمار مدیر» card appear next to history: registered users (exact), anonymous web and Telegram users (approximate), reviews by source (web / Telegram), and total AI deep reviews. Otherwise the card stays hidden silently.

Set the Worker URL in `config.js` (`window.RESUMATO_API_BASE`); empty means same-origin `/api`. Without a Worker, sign-in and the AI review fail with a real error state (cause + next step) and the instant review keeps working.

## Free, zero infrastructure

- **Instant review is 100% client-side**: no server, no backend, no API keys for the review itself. Resume text is never sent anywhere.
- **Anonymous counting only**: a random UUID is stored in the browser and sent once per session to count web users approximately; no personal data, no resume text.
- Plain static files (no build step): served directly by GitHub Pages.

CDN libraries used (for reading files only, never for sending data): `pdf.js` (PDF parsing) and `mammoth.js` (Word/.docx parsing) from cdnjs. Vazirmatn font from Google Fonts, with a system-font fallback.

## Voluntary support

The core review is **always free** and nobody is ever blocked for lack of money. A quiet «حمایت» (support) section appears **only after** a review is delivered: never before, no popups, no guilt-tripping. Wording: voluntary support, e.g. after building a good resume, to keep it free for the next person. No monthly subscription; a one-time payment is only a possible future option and is not built now.

> ⚠️ No real payment link yet. There is a clearly marked `TODO` in `index.html`: put the link there.

## Run locally

```bash
cd rezomeh
python3 -m http.server 8000
# then open http://localhost:8000
```

## To go live

1. Create the repo `rezomeh.github.io` on GitHub (org rezomeh)
2. Push these files to `main`
3. Enable GitHub Pages (Settings → Pages → Deploy from branch → main, root)
