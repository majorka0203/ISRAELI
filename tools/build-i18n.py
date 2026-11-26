#!/usr/bin/env python3
"""Build the English (/, the main version) and Hebrew (/he/) home pages from the Russian ru/index.html.

The Russian page is the source of truth. Edit ru/index.html, add the new phrases to the
tables below, then run:   python tools/build-i18n.py
The script stops with an error if a phrase is missing, and checks that no Russian text
is left in the translated pages. It also rewrites the JSON-LD block of all three pages.
"""
import json, re, sys
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = (ROOT / "ru" / "index.html").read_text(encoding="utf-8")
U = "https://DOMAIN"

HEAD = {
    "en": {
        "title": "Web Design & Development in Tel Aviv, Israel — KasheevCorp",
        "description": "KasheevCorp is a Tel Aviv web studio building websites in Hebrew, English and Russian: landing pages, corporate sites, online stores, 3D websites and web apps. Quote in 1 day.",
        "keywords": "web design Tel Aviv, website development Israel, web agency Tel Aviv, web studio Israel, Hebrew website, RTL website, ecommerce website Israel, landing page design, 3D website, multilingual website",
        "og_desc": "Websites in Hebrew, English and Russian: landing pages, online stores, 3D websites and web apps, turnkey.",
        "og_alt": "KasheevCorp — web development studio in Tel Aviv",
        "locale": "en_US", "alt_locales": ["he_IL", "ru_RU"],
        "geo": "Tel Aviv", "path": "/", "label": "Site language",
    },
    "he": {
        "title": "בניית אתרים בתל אביב ובכל הארץ — KasheevCorp",
        "description": "סטודיו KasheevCorp בתל אביב: בניית אתרים בעברית, באנגלית וברוסית — דפי נחיתה, אתרי תדמית, חנויות אונליין, אתרי תלת־ממד ואפליקציות ווב. הצעת מחיר תוך יום.",
        "keywords": "בניית אתרים, בניית אתרים בתל אביב, בניית אתרים לעסקים, עיצוב אתרים, סטודיו לבניית אתרים, בניית חנות אינטרנטית, דף נחיתה, אתר תדמית, קידום אתרים, אתר בעברית",
        "og_desc": "אתרים בעברית, באנגלית וברוסית: דפי נחיתה, חנויות אונליין, אתרי תלת־ממד ואפליקציות ווב — מקצה לקצה.",
        "og_alt": "KasheevCorp — סטודיו לבניית אתרים בתל אביב",
        "locale": "he_IL", "alt_locales": ["en_US", "ru_RU"],
        "geo": "תל אביב", "path": "/he/", "label": "שפת האתר",
    },
}

# (Russian, English, Hebrew). Order matters only where one phrase contains another.
T = [
    ('aria-label="KasheevCorp — наверх"', 'aria-label="KasheevCorp — back to top"', 'aria-label="KasheevCorp — לראש העמוד"'),
    ('aria-label="Меню"', 'aria-label="Menu"', 'aria-label="תפריט"'),
    ('<a href="#work">Работы</a>', '<a href="#work">Work</a>', '<a href="#work">עבודות</a>'),
    ('<a href="#services">Услуги</a>', '<a href="#services">Services</a>', '<a href="#services">שירותים</a>'),
    ('<a href="#process">Процесс</a>', '<a href="#process">Process</a>', '<a href="#process">תהליך</a>'),
    ('<a href="#faq">Вопросы</a>', '<a href="#faq">FAQ</a>', '<a href="#faq">שאלות</a>'),
    ('<a href="#contact">Контакт</a>', '<a href="#contact">Contact</a>', '<a href="#contact">צור קשר</a>'),
    ('<span>Обсудить проект</span>', '<span>Start a project</span>', '<span>בואו נדבר</span>'),
    ('KasheevCorp — создание сайтов в Тель-Авиве и по всему Израилю', 'KasheevCorp — web design and development in Tel Aviv and across Israel', 'KasheevCorp — בניית אתרים בתל אביב ובכל הארץ'),
    ('<span class="line">Делаем</span>\n            <span class="line">сайты</span>\n            <span class="line"><em>в Тель-Авиве</em></span>', '<span class="line">We build</span>\n            <span class="line">websites</span>\n            <span class="line"><em>in Tel Aviv</em></span>', '<span class="line">בונים</span>\n            <span class="line">אתרים</span>\n            <span class="line"><em>בתל אביב</em></span>'),
    ('Лендинги, интернет-магазины и веб-приложения на иврите, русском и английском. Для бизнеса по всему Израилю.', 'Landing pages, online stores and web apps in Hebrew, English and Russian, for businesses all over Israel.', 'דפי נחיתה, חנויות אונליין ואפליקציות ווב בעברית, באנגלית וברוסית, לעסקים בכל הארץ.'),
    ('<p class="eyebrow">Студия</p>', '<p class="eyebrow">Studio</p>', '<p class="eyebrow">הסטודיו</p>'),
    ('KasheevCorp — небольшая веб-студия в Тель-Авиве. Делаем сайты для бизнеса по всему Израилю. Сначала разбираемся, что вы продаёте и кому, потом проектируем структуру, и только после этого рисуем дизайн и пишем код.', 'KasheevCorp is a small web studio in Tel Aviv building websites for businesses all over Israel. First we work out what you sell and to whom, then we plan the structure, and only then do we design and write the code.', 'KasheevCorp הוא סטודיו קטן לבניית אתרים בתל אביב, שבונה אתרים לעסקים בכל רחבי הארץ. קודם מבינים מה אתם מוכרים ולמי, אחר כך מתכננים את המבנה, ורק אז מעצבים וכותבים קוד.'),
    ('<span>языка: иврит, русский, английский</span>', '<span>languages: Hebrew, English, Russian</span>', '<span>שפות: עברית, אנגלית ורוסית</span>'),
    ('<span>правильная вёрстка справа налево с первого дня</span>', '<span>proper right-to-left layout from day one</span>', '<span>עימוד נכון מימין לשמאל מהיום הראשון</span>'),
    ('<span>кода, домен и доступы принадлежат вам</span>', '<span>of the code, domain and accounts belong to you</span>', '<span>מהקוד, הדומיין והגישות שייכים לכם</span>'),
    ('<p class="eyebrow">Работы</p>', '<p class="eyebrow">Work</p>', '<p class="eyebrow">עבודות</p>'),
    ('aria-label="Портфолио: сайты, сделанные студией KasheevCorp"', 'aria-label="Portfolio: websites built by KasheevCorp"', 'aria-label="תיק עבודות: אתרים שבנה הסטודיו KasheevCorp"'),
    ('<p class="eyebrow">Услуги</p>', '<p class="eyebrow">Services</p>', '<p class="eyebrow">שירותים</p>'),
    ('<span class="line">Что мы</span> <span class="line">делаем</span>', '<span class="line">What we</span> <span class="line">do</span>', '<span class="line">מה אנחנו</span> <span class="line">עושים</span>'),
    ('<h3>3D и иммерсивные сайты</h3>', '<h3>3D and immersive websites</h3>', '<h3>אתרי תלת־ממד ואתרים אימרסיביים</h3>'),
    ('WebGL-сцены, 3D-модели и анимация, которые работают и на телефоне.', 'WebGL scenes, 3D models and animation that run smoothly on phones too.', 'סצנות WebGL, מודלים בתלת־ממד ואנימציה שעובדים חלק גם בטלפון.'),
    ('<li>Шейдеры</li>', '<li>Shaders</li>', '<li>שיידרים</li>'),
    ('<h3>Лендинги и корпоративные сайты</h3>', '<h3>Landing pages and corporate websites</h3>', '<h3>דפי נחיתה ואתרי תדמית</h3>'),
    ('Структура под рекламу и поиск, понятная форма заявки и подключённая аналитика.', 'A structure built for ads and search, a clear enquiry form and analytics from day one.', 'מבנה שמתאים לפרסום ולחיפוש, טופס פנייה ברור ואנליטיקס מהיום הראשון.'),
    ('<li>Конверсия</li><li>SEO</li><li>Аналитика</li>', '<li>Conversion</li><li>SEO</li><li>Analytics</li>', '<li>המרות</li><li>SEO</li><li>אנליטיקס</li>'),
    ('<h3>Магазины и платформы</h3>', '<h3>Stores and platforms</h3>', '<h3>חנויות ופלטפורמות</h3>'),
    ('Каталог, корзина, оплата и личный кабинет. Если готового решения мало, пишем свой бэкенд.', 'Catalogue, cart, payments and customer accounts. When off-the-shelf isn’t enough, we write a custom backend.', 'קטלוג, סל קניות, סליקה ואזור אישי. כשפתרון מוכן לא מספיק, כותבים צד שרת ייעודי.'),
    ('<li>Платежи</li>', '<li>Payments</li>', '<li>סליקה</li>'),
    ('<h3>Мультиязычность для Израиля</h3>', '<h3>Multilingual sites for Israel</h3>', '<h3>אתרים רב־לשוניים לישראל</h3>'),
    ('Иврит с вёрсткой справа налево, русский и английский на одном сайте с переключателем языка.', 'Hebrew with right-to-left layout, plus English and Russian, on one site with a language switcher.', 'עברית בעימוד מימין לשמאל, לצד אנגלית ורוסית, באתר אחד עם החלפת שפה.'),
    ('<p class="eyebrow">Процесс</p>', '<p class="eyebrow">Process</p>', '<p class="eyebrow">תהליך</p>'),
    ('<h2 class="h2">Как мы работаем</h2>', '<h2 class="h2">How we work</h2>', '<h2 class="h2">איך אנחנו עובדים</h2>'),
    ('<h3>Погружение</h3><p>Разбираемся в бизнесе, аудитории и конкурентах. Фиксируем цели, сроки и бюджет.</p>', '<h3>Discovery</h3><p>We dig into your business, audience and competitors, and agree on goals, timeline and budget.</p>', '<h3>היכרות</h3><p>לומדים את העסק, הקהל והמתחרים, וקובעים יעדים, לוחות זמנים ותקציב.</p>'),
    ('<h3>Концепция</h3><p>Структура, прототип и визуальный язык. Вы видите сайт до первой строки кода.</p>', '<h3>Concept</h3><p>Structure, prototype and visual language. You see the site before the first line of code.</p>', '<h3>קונספט</h3><p>מבנה, אב־טיפוס ושפה חזותית. אתם רואים את האתר לפני שורת הקוד הראשונה.</p>'),
    ('<h3>Дизайн и 3D</h3><p>Финальный дизайн, 3D-сцены, анимации и микро-взаимодействия.</p>', '<h3>Design and 3D</h3><p>Final design, 3D scenes, animation and micro-interactions.</p>', '<h3>עיצוב ותלת־ממד</h3><p>עיצוב סופי, סצנות תלת־ממד, אנימציות ומיקרו־אינטראקציות.</p>'),
    ('<h3>Разработка</h3><p>Быстрый чистый код, адаптив, RTL, SEO и подключение аналитики.</p>', '<h3>Development</h3><p>Fast, clean code, responsive layout, RTL, SEO and analytics.</p>', '<h3>פיתוח</h3><p>קוד מהיר ונקי, התאמה לכל מסך, RTL, SEO וחיבור אנליטיקס.</p>'),
    ('<h3>Запуск</h3><p>Публикация, передача доступов и поддержка после релиза.</p>', '<h3>Launch</h3><p>Go-live, handover of all accounts and support after release.</p>', '<h3>השקה</h3><p>העלאה לאוויר, העברת כל הגישות ותמיכה אחרי ההשקה.</p>'),
    ('<p class="eyebrow">Вопросы</p>', '<p class="eyebrow">Questions</p>', '<p class="eyebrow">שאלות</p>'),
    ('<span class="line">Частые</span> <span class="line">вопросы</span>', '<span class="line">Frequently asked</span> <span class="line">questions</span>', '<span class="line">שאלות</span> <span class="line">נפוצות</span>'),
    ('<h3>Сколько стоит создание сайта в Израиле?</h3>', '<h3>How much does a website cost in Israel?</h3>', '<h3>כמה עולה בניית אתר בישראל?</h3>'),
    ('<p>Стоимость зависит от задачи: лендинг, корпоративный сайт, интернет-магазин или платформа. После короткого созвона мы присылаем план, сроки и фиксированную смету в шекелях — без скрытых доплат.</p>', '<p>It depends on the job: a landing page, a corporate site, an online store or a platform. After a short call we send a plan, a timeline and a fixed quote in shekels — no hidden extras.</p>', '<p>המחיר תלוי במשימה: דף נחיתה, אתר תדמית, חנות אונליין או פלטפורמה. אחרי שיחה קצרה נשלח תוכנית, לוח זמנים והצעת מחיר קבועה בשקלים — בלי תוספות נסתרות.</p>'),
    ('<h3>Вы работаете только в Тель-Авиве?</h3>', '<h3>Do you only work in Tel Aviv?</h3>', '<h3>אתם עובדים רק בתל אביב?</h3>'),
    ('<p>Нет. Студия находится в Тель-Авиве, а сайты мы делаем для бизнеса по всему Израилю — в Рамат-Гане, Герцлии, Петах-Тикве, Ришон-ле-Ционе, Нетании, Хайфе, Иерусалиме — и онлайн для клиентов из других стран. Встречаемся в районе Тель-Авива или по видеосвязи.</p>', '<p>No. The studio is in Tel Aviv, and we build websites for businesses all over Israel — Ramat Gan, Herzliya, Petah Tikva, Rishon LeZion, Netanya, Haifa, Jerusalem — and online for clients abroad. We meet around Tel Aviv or on a video call.</p>', '<p>לא. הסטודיו נמצא בתל אביב, ואנחנו בונים אתרים לעסקים בכל הארץ — ברמת גן, בהרצליה, בפתח תקווה, בראשון לציון, בנתניה, בחיפה ובירושלים — ואונליין ללקוחות מחו״ל. נפגשים באזור תל אביב או בשיחת וידאו.</p>'),
    ('<h3>Подключаете оплату и израильские сервисы?</h3>', '<h3>Do you connect payments and Israeli services?</h3>', '<h3>אתם מחברים סליקה ושירותים ישראליים?</h3>'),
    ('<p>Да. Подключаем онлайн-оплату через израильские платёжные системы (например Tranzila, Cardcom, PayPlus), Bit, WhatsApp, Google Maps, системы записи и CRM — всё, что нужно бизнесу в Израиле.</p>', '<p>Yes. We connect online payments through Israeli payment gateways (for example Tranzila, Cardcom, PayPlus), Bit, WhatsApp, Google Maps, booking systems and CRMs — everything a business in Israel needs.</p>', '<p>כן. מחברים סליקה אונליין דרך חברות סליקה ישראליות (למשל Tranzila, Cardcom, PayPlus), ביט, WhatsApp, Google Maps, מערכות לקביעת תורים ו־CRM — כל מה שעסק בישראל צריך.</p>'),
    ('<h3>Делаете SEO и продвижение сайта?</h3>', '<h3>Do you do SEO?</h3>', '<h3>אתם עושים גם קידום אתרים (SEO)?</h3>'),
    ('<p>Каждый сайт мы сдаём с технической SEO-оптимизацией: быстрая загрузка, разметка Schema.org, метатеги и hreflang для иврита, русского и английского, sitemap и подготовка к ИИ-поиску. Помогаем завести профиль Google Business и подключить аналитику.</p>', '<p>Every site ships with technical SEO: fast loading, Schema.org markup, meta tags and hreflang for Hebrew, English and Russian, a sitemap and readiness for AI search. We also help set up your Google Business Profile and analytics.</p>', '<p>כל אתר נמסר עם אופטימיזציה טכנית לקידום: טעינה מהירה, סימון Schema.org, תגיות מטא ו־hreflang לעברית, לאנגלית ולרוסית, מפת אתר והכנה לחיפוש מבוסס בינה מלאכותית. עוזרים גם לפתוח פרופיל Google Business ולחבר אנליטיקס.</p>'),
    ('<h3>Сколько времени занимает разработка?</h3>', '<h3>How long does it take?</h3>', '<h3>כמה זמן לוקח לבנות אתר?</h3>'),
    ('<p>Лендинг — от одной до двух недель, корпоративный сайт — от трёх недель, магазин или платформа — от месяца. Точные сроки фиксируем в начале работы.</p>', '<p>A landing page takes one to two weeks, a corporate site from three weeks, a store or platform from a month. We fix the exact timeline at the start.</p>', '<p>דף נחיתה — שבוע עד שבועיים, אתר תדמית — משלושה שבועות, חנות או פלטפורמה — מחודש. את לוח הזמנים המדויק קובעים בתחילת העבודה.</p>'),
    ('<h3>Делаете сайты на иврите?</h3>', '<h3>Do you build websites in Hebrew?</h3>', '<h3>אתם בונים אתרים בעברית?</h3>'),
    ('<p>Да. Мы делаем сайты на иврите с правильной вёрсткой справа налево (RTL), а также на русском и английском — в одной системе, с переключением языка.</p>', '<p>Yes. We build Hebrew websites with proper right-to-left (RTL) layout, as well as English and Russian versions — in one system with a language switcher.</p>', '<p>כן. אנחנו בונים אתרים בעברית עם עימוד נכון מימין לשמאל (RTL), וגם באנגלית וברוסית — במערכת אחת, עם החלפת שפה.</p>'),
    ('<h3>Кому принадлежит готовый сайт?</h3>', '<h3>Who owns the finished website?</h3>', '<h3>למי שייך האתר המוכן?</h3>'),
    ('<p>Вам. Мы передаём код, домен, хостинг и все доступы. Никакой привязки к студии.</p>', '<p>You do. We hand over the code, domain, hosting and all accounts. No lock-in to the studio.</p>', '<p>לכם. אנחנו מעבירים את הקוד, הדומיין, האחסון וכל הגישות. בלי תלות בסטודיו.</p>'),
    ('<h3>Вы помогаете после запуска?</h3>', '<h3>Do you help after launch?</h3>', '<h3>אתם עוזרים אחרי ההשקה?</h3>'),
    ('<p>Да. Подключаем аналитику, обучаем работе с сайтом и остаёмся на связи для поддержки и доработок.</p>', '<p>Yes. We set up analytics, show you how to run the site and stay in touch for support and improvements.</p>', '<p>כן. מחברים אנליטיקס, מלמדים לעבוד עם האתר ונשארים זמינים לתמיכה ולשיפורים.</p>'),
    ('<h3>Сайт с 3D не будет тормозить?</h3>', '<h3>Won’t a 3D website be slow?</h3>', '<h3>אתר עם תלת־ממד לא יהיה איטי?</h3>'),
    ('<p>Нет. 3D-сцены оптимизируются под устройство: на слабых телефонах качество подстраивается автоматически, а контент доступен поисковым системам.</p>', '<p>No. 3D scenes adapt to the device: on weaker phones the quality adjusts automatically, and all content stays visible to search engines.</p>', '<p>לא. סצנות התלת־ממד מותאמות למכשיר: בטלפונים חלשים האיכות מתכווננת אוטומטית, וכל התוכן נשאר גלוי למנועי חיפוש.</p>'),
    ('<p class="eyebrow">Контакт</p>', '<p class="eyebrow">Contact</p>', '<p class="eyebrow">צור קשר</p>'),
    ('<span class="line">Расскажите</span>\n          <span class="line">о <em>проекте</em></span>', '<span class="line">Tell us</span>\n          <span class="line">about your <em>project</em></span>', '<span class="line">ספרו לנו</span>\n          <span class="line">על <em>הפרויקט</em></span>'),
    ('Ответим в течение дня и предложим время для короткого созвона.', 'We’ll reply within a day and suggest a time for a short call.', 'נחזור אליכם תוך יום ונציע זמן לשיחה קצרה.'),
    ('<span>Отправить</span>', '<span>Send</span>', '<span>שליחה</span>'),
    ('<span>Согласен(на), что имя и контакт используют только для ответа на заявку. Подробнее в <a href="/ru/privacy.html">политике конфиденциальности</a>.</span>', '<span>I agree that my name and contact are used only to reply to my enquiry. See the <a href="/privacy.html">privacy policy</a>.</span>', '<span>אני מסכים/ה שהשם ופרטי הקשר ישמשו רק כדי לחזור אליי. פרטים ב<a href="/privacy.html">מדיניות הפרטיות</a>.</span>'),
    ('<span>Можно иногда присылать мне новости и предложения студии (необязательно).</span>', '<span>You may occasionally send me studio news and offers (optional).</span>', '<span>אפשר לשלוח לי מדי פעם עדכונים והצעות מהסטודיו (לא חובה).</span>'),
    ('<span>Создание сайтов: Тель-Авив · Рамат-Ган · Герцлия · Петах-Тиква · Ришон-ле-Цион · Хайфа · Иерусалим · онлайн</span>', '<span>Web design: Tel Aviv · Ramat Gan · Herzliya · Petah Tikva · Rishon LeZion · Haifa · Jerusalem · online</span>', '<span>בניית אתרים: תל אביב · רמת גן · הרצליה · פתח תקווה · ראשון לציון · חיפה · ירושלים · אונליין</span>'),
    ('<a href="/ru/privacy.html">Политика конфиденциальности</a>', '<a href="/privacy.html">Privacy policy</a>', '<a href="/privacy.html">מדיניות פרטיות</a>'),
    ('<button type="button" data-cookie-settings>Настройки cookies</button>', '<button type="button" data-cookie-settings>Cookie settings</button>', '<button type="button" data-cookie-settings>הגדרות עוגיות</button>'),
    ('<a href="#top">Наверх ↑</a>', '<a href="#top">Back to top ↑</a>', '<a href="#top">למעלה ↑</a>'),
    ('<span>Ваше имя</span><input name="name" placeholder="Ваше имя"', '<span>Your name</span><input name="name" placeholder="Your name"', '<span>השם שלך</span><input name="name" placeholder="השם שלך"'),
    ('<span>Телефон, WhatsApp или Telegram</span><input name="contact" placeholder="Телефон, WhatsApp или Telegram"', '<span>Phone, WhatsApp or Telegram</span><input name="contact" placeholder="Phone, WhatsApp or Telegram"', '<span>טלפון, WhatsApp או Telegram</span><input name="contact" placeholder="טלפון, WhatsApp או Telegram"'),
    ('alt="Аполлон в небе — фрагмент плафона Тьеполо"', 'alt="Apollo in the sky — detail of a Tiepolo ceiling sketch"', 'alt="אפולו בשמיים — פרט מסקיצת תקרה של טייפולו"'),
    ('Дж. Б. Тьеполо · Аллегория планет и континентов, 1752', 'G. B. Tiepolo · Allegory of the Planets and Continents, 1752', 'ג׳ובאני בטיסטה טייפולו · אלגוריה של כוכבי הלכת והיבשות, 1752'),
    ('Дж. П. Панини · Галерея видов современного Рима, 1757', 'G. P. Panini · Picture Gallery with Views of Modern Rome, 1757', 'ג׳ובאני פאולו פניני · גלריה עם נופי רומא המודרנית, 1757'),
    ('Г. Бауэрнфайнд · Рынок в Яффо, 1887', 'Gustav Bauernfeind · Market in Jaffa, 1887', 'גוסטב באוארנפיינד · שוק ביפו, 1887'),
    ('Рафаэль · Афинская школа, 1511', 'Raphael · The School of Athens, 1511', 'רפאל · אסכולת אתונה, 1511'),
    ('Дж. Б. Тьеполо · Триумф Зефира и Флоры, ок. 1735', 'G. B. Tiepolo · The Triumph of Zephyr and Flora, c. 1735', 'ג׳ובאני בטיסטה טייפולו · ניצחון זפירוס ופלורה, בערך 1735'),
    ('П. Брейгель Старший · Вавилонская башня, 1563', 'Pieter Bruegel the Elder · The Tower of Babel, 1563', 'פיטר ברויגל האב · מגדל בבל, 1563'),
    ('Клод Лоррен · Гавань с отплытием царицы Савской, 1648', 'Claude Lorrain · Seaport with the Embarkation of the Queen of Sheba, 1648', 'קלוד לורן · נמל עם הפלגת מלכת שבא, 1648'),
    ('<span class="line">Избранные</span> <span class="line">проекты</span>', '<span class="line">Selected</span> <span class="line">projects</span>', '<span class="line">פרויקטים</span> <span class="line">נבחרים</span>'),
    ('Живопись из открытого доступа (Wikimedia Commons, Метрополитен-музей): Тьеполо, Вермеер, Панини, Бауэрнфайнд, Рафаэль, Брейгель, Лоррен.', 'Public-domain paintings (Wikimedia Commons, The Metropolitan Museum of Art): Tiepolo, Vermeer, Panini, Bauernfeind, Raphael, Bruegel, Claude Lorrain.', 'ציורים בנחלת הכלל (Wikimedia Commons, מוזיאון המטרופוליטן): טייפולו, ורמיר, פניני, באוארנפיינד, רפאל, ברויגל, קלוד לורן.'),
    ('<p class="eyebrow">Ремесло</p>', '<p class="eyebrow">Craft</p>', '<p class="eyebrow">אומנות</p>'),
    ('<span class="line">Собираем сайт</span> <span class="line">по точке</span>', '<span class="line">Built</span> <span class="line">dot by dot</span>', '<span class="line">בונים אתר</span> <span class="line">נקודה אחר נקודה</span>'),
    ('Дизайн рисуем под ваш проект, а не берём готовую тему. Вёрстку и анимации пишем сами.', 'We design for your project instead of buying a ready-made theme, and write the layout and animation ourselves.', 'מעצבים במיוחד לפרויקט שלכם במקום לקנות תבנית מוכנה, וכותבים בעצמנו את העימוד והאנימציות.'),
    ('Я. Вермеер · Аллегория живописи, ок. 1666', 'J. Vermeer · The Art of Painting, c. 1666', 'י. ורמיר · אלגוריה של הציור, בערך 1666'),
    ('<p class="eyebrow">Стек</p>', '<p class="eyebrow">Stack</p>', '<p class="eyebrow">טכנולוגיות</p>'),
    ('<span class="line">Чем мы</span> <span class="line">пользуемся</span>', '<span class="line">The tools</span> <span class="line">we use</span>', '<span class="line">הכלים</span> <span class="line">שלנו</span>'),
    ('От вёрстки и анимации до SEO, Telegram-ботов и CRM. С этим мы работаем каждый день.', 'From layout and animation to SEO, Telegram bots and CRMs: the things we work with every day.', 'מעימוד ואנימציה ועד SEO, בוטים לטלגרם ו־CRM: הכלים שאנחנו עובדים איתם כל יום.'),
    ('>RTL / иврит</span></li>', '>RTL / Hebrew</span></li>', '>RTL / עברית</span></li>'),
    ('>Telegram-бот</span></li>', '>Telegram bot</span></li>', '>בוט טלגרם</span></li>'),
    ('>Аналитика</span></li>', '>Analytics</span></li>', '>אנליטיקה</span></li>'),
]

# projects for the static portfolio list and the first gallery caption, read from js/i18n.js
I18N = (ROOT / "js" / "i18n.js").read_text(encoding="utf-8")
def projects(lang):
    block = I18N[I18N.index(f"  {lang}: {{"):]
    block = block[:block.index("    ],")]
    return re.findall(r'P\("([^"]+)", "([^"]+)", "([^"]+)", "([^"]+)"\)', block)

CITIES = {
    "ru": ["Тель-Авив", "Рамат-Ган", "Гиватаим", "Герцлия", "Петах-Тиква", "Ришон-ле-Цион", "Холон", "Бат-Ям", "Нетания", "Ашдод", "Хайфа", "Иерусалим"],
    "en": ["Tel Aviv", "Ramat Gan", "Givatayim", "Herzliya", "Petah Tikva", "Rishon LeZion", "Holon", "Bat Yam", "Netanya", "Ashdod", "Haifa", "Jerusalem"],
    "he": ["תל אביב", "רמת גן", "גבעתיים", "הרצליה", "פתח תקווה", "ראשון לציון", "חולון", "בת ים", "נתניה", "אשדוד", "חיפה", "ירושלים"],
}
COUNTRY = {"ru": "Израиль", "en": "Israel", "he": "ישראל"}
SERVICES = {
    "ru": [("Создание сайтов под ключ", "Корпоративные сайты и сайты-визитки для бизнеса в Израиле: структура, дизайн, разработка, SEO и запуск."),
           ("Лендинги", "Продающие одностраничные сайты для рекламы и запуска продуктов."),
           ("Интернет-магазины", "Магазины с каталогом, корзиной, оплатой и личным кабинетом, на иврите, русском и английском."),
           ("3D и иммерсивные сайты", "Сайты с 3D-графикой и анимацией на WebGL, оптимизированные под мобильные устройства."),
           ("Веб-приложения и платформы", "CRM, личные кабинеты, системы записи и платформы со своим бэкендом."),
           ("Сайты на иврите (RTL)", "Мультиязычные сайты с правильной вёрсткой справа налево и переключением языка."),
           ("SEO и техническая оптимизация", "Скорость, разметка, мультиязычное SEO и подготовка сайта к поиску и ИИ-ассистентам.")],
    "en": [("Turnkey website development", "Corporate and small-business websites in Israel: structure, design, development, SEO and launch."),
           ("Landing pages", "High-converting one-page sites for advertising and product launches."),
           ("Online stores", "E-commerce with catalogue, cart, payments and customer accounts in Hebrew, English and Russian."),
           ("3D and immersive websites", "WebGL websites with 3D graphics and animation, optimised for mobile."),
           ("Web applications and platforms", "CRMs, customer portals, booking systems and platforms on a custom backend."),
           ("Hebrew (RTL) websites", "Multilingual websites with proper right-to-left layout and a language switcher."),
           ("SEO and technical optimisation", "Speed, structured data, multilingual SEO and readiness for search and AI assistants.")],
    "he": [("בניית אתרים מקצה לקצה", "אתרי תדמית ואתרים לעסקים קטנים בישראל: מבנה, עיצוב, פיתוח, קידום והשקה."),
           ("דפי נחיתה", "אתרי עמוד אחד שממירים, לקמפיינים ולהשקת מוצרים."),
           ("חנויות אונליין", "חנויות עם קטלוג, סל קניות, סליקה ואזור אישי, בעברית, באנגלית וברוסית."),
           ("אתרי תלת־ממד ואתרים אימרסיביים", "אתרי WebGL עם גרפיקה תלת־ממדית ואנימציה, מותאמים לנייד."),
           ("אפליקציות ווב ופלטפורמות", "מערכות CRM, אזורים אישיים, מערכות לקביעת תורים ופלטפורמות עם צד שרת ייעודי."),
           ("אתרים בעברית (RTL)", "אתרים רב־לשוניים עם עימוד נכון מימין לשמאל והחלפת שפה."),
           ("קידום אתרים ואופטימיזציה טכנית", "מהירות, נתונים מובנים, קידום רב־לשוני והכנה לחיפוש ולעוזרי בינה מלאכותית.")],
}
DESC = {
    "ru": "Студия веб-разработки в Тель-Авиве: создание сайтов на иврите, русском и английском — лендинги, интернет-магазины, 3D-сайты, веб-приложения и платформы под ключ.",
    "en": "Web development studio in Tel Aviv: websites in Hebrew, English and Russian — landing pages, online stores, 3D websites, web applications and platforms, turnkey.",
    "he": "סטודיו לבניית אתרים בתל אביב: אתרים בעברית, באנגלית וברוסית — דפי נחיתה, חנויות אונליין, אתרי תלת־ממד, אפליקציות ווב ופלטפורמות מקצה לקצה.",
}
KNOWS = {
    "ru": ["веб-разработка", "создание сайтов", "интернет-магазины", "WebGL", "Three.js", "RTL-вёрстка", "мультиязычные сайты", "SEO", "UX/UI-дизайн"],
    "en": ["web development", "web design", "e-commerce", "WebGL", "Three.js", "RTL layout", "multilingual websites", "SEO", "UX/UI design"],
    "he": ["בניית אתרים", "עיצוב אתרים", "חנויות אונליין", "WebGL", "Three.js", "עימוד RTL", "אתרים רב־לשוניים", "קידום אתרים", "עיצוב UX/UI"],
}
PATH = {"ru": "/ru/", "en": "/", "he": "/he/"}

def jsonld(html, lang, title):
    url = U + PATH[lang]
    qs = re.findall(r'<summary><h3>(.*?)</h3>.*?</summary>\s*<div class="faq__a"><p>(.*?)</p>', html, re.S)
    strip = lambda t: re.sub(r"<[^>]+>", "", t)
    data = {"@context": "https://schema.org", "@graph": [
        {"@type": ["ProfessionalService", "LocalBusiness"], "@id": U + "/#studio", "name": "KasheevCorp",
         "alternateName": ["Kasheev Corp", "КашеевКорп", "קשייב קורפ"], "description": DESC[lang],
         "url": url, "image": U + "/assets/og.jpg", "logo": U + "/icon-512.png",
         "address": {"@type": "PostalAddress", "addressLocality": CITIES[lang][0], "addressCountry": "IL"},
         "geo": {"@type": "GeoCoordinates", "latitude": 32.0853, "longitude": 34.7818},
         "areaServed": [{"@type": "City", "name": c} for c in CITIES[lang]] + [{"@type": "Country", "name": COUNTRY[lang]}],
         "knowsLanguage": ["he", "en", "ru"], "priceRange": "₪₪", "knowsAbout": KNOWS[lang],
         "hasOfferCatalog": {"@type": "OfferCatalog", "name": "KasheevCorp",
                             "itemListElement": [{"@type": "Offer", "itemOffered": {"@type": "Service", "name": n, "description": d,
                                                  "areaServed": {"@type": "Country", "name": COUNTRY[lang]}}} for n, d in SERVICES[lang]]}},
        {"@type": "WebSite", "@id": U + "/#website", "url": U + "/", "name": "KasheevCorp", "inLanguage": ["ru", "he", "en"], "publisher": {"@id": U + "/#studio"}},
        {"@type": "WebPage", "@id": url + "#webpage", "url": url, "name": title, "inLanguage": lang, "isPartOf": {"@id": U + "/#website"},
         "about": {"@id": U + "/#studio"}, "primaryImageOfPage": U + "/assets/og.jpg"},
        {"@type": "FAQPage", "@id": url + "#faq", "inLanguage": lang,
         "mainEntity": [{"@type": "Question", "name": strip(q), "acceptedAnswer": {"@type": "Answer", "text": strip(a)}} for q, a in qs]},
    ]}
    a = html.index('<script type="application/ld+json">') + len('<script type="application/ld+json">')
    b = html.index("</script>", a)
    return html[:a] + "\n" + json.dumps(data, ensure_ascii=False, indent=2) + "\n  " + html[b:]

def worklist(html, lang):
    items = projects(lang)
    lis = "\n".join(
        f'          <li class="frame"><figure class="frame__pic"><img src="/assets/work/{img[:-4]}-720.webp" srcset="/assets/work/{img[:-4]}-720.webp 720w, /assets/work/{img[:-4]}.webp 1280w" sizes="(max-width: 900px) 84vw, 52vw" alt="{escape(t, quote=True)}" loading="lazy" width="1280" height="800"></figure>'
        f'<div class="frame__plaque"><p class="frame__tag">{escape(g)}</p><h3>{escape(t)}</h3><p>{escape(d)}</p></div></li>'
        for img, g, t, d in items)
    return re.sub(r'(<ol class="work__track" id="workList"[^>]*>)[\s\S]*?(</ol>)', lambda m: m.group(1) + "\n" + lis + "\n        " + m.group(2), html)

def set_meta(html, attr, key, value):
    pat = re.compile(rf'(<meta {attr}="{re.escape(key)}" content=")[^"]*(">)')
    assert pat.search(html), key
    return pat.sub(lambda m: m.group(1) + escape(value, quote=True) + m.group(2), html, count=1)

def build(lang):
    col = 1 if lang == "en" else 2
    h, html = HEAD[lang], SRC
    for row in T:
        if row[0] not in html:
            sys.exit(f"[{lang}] phrase not found in index.html: {row[0][:80]}")
        html = html.replace(row[0], row[col])
    html = html.replace('<html lang="ru">', f'<html lang="{lang}"' + (' dir="rtl"' if lang == "he" else "") + ">", 1)
    html = re.sub(r"<title>.*?</title>", f"<title>{escape(h['title'])}</title>", html, count=1)
    for k in ("description", "keywords"):
        html = set_meta(html, "name", k, h[k])
    html = set_meta(html, "name", "geo.placename", h["geo"])
    for k, v in (("og:title", h["title"]), ("og:description", h["og_desc"]), ("og:image:alt", h["og_alt"]), ("og:locale", h["locale"]), ("og:url", U + h["path"])):
        html = set_meta(html, "property", k, v)
    html = re.sub(r'(  <meta property="og:locale:alternate" content="[^"]*">\n)+',
                  "".join(f'  <meta property="og:locale:alternate" content="{l}">\n' for l in h["alt_locales"]), html, count=1)
    html = set_meta(html, "name", "twitter:title", h["title"])
    html = set_meta(html, "name", "twitter:description", h["og_desc"])
    html = html.replace('<link rel="canonical" href="https://DOMAIN/ru/">', f'<link rel="canonical" href="https://DOMAIN{h["path"]}">', 1)
    # language switcher: mark the current language
    html = html.replace('<a href="/ru/" hreflang="ru" lang="ru" aria-current="true">RU</a>', '<a href="/ru/" hreflang="ru" lang="ru">RU</a>')
    html = html.replace(f'<a href="{h["path"]}" hreflang="{lang}" lang="{lang}">', f'<a href="{h["path"]}" hreflang="{lang}" lang="{lang}" aria-current="true">')
    html = html.replace('aria-label="Язык сайта"', f'aria-label="{h["label"]}"')
    if lang == "he":   # Hebrew fonts
        html = html.replace("family=Manrope:", "family=Assistant:wght@300;400;500;600&family=Frank+Ruhl+Libre:wght@300;400;500&family=Manrope:", 1)
    html = worklist(html, lang)
    html = jsonld(html, lang, h["title"])
    # nothing Russian may remain outside the language switcher and the "Русский" chip
    rest = re.sub(r'<nav class="lang".*?</nav>|<li>Русский</li>|"alternateName": \[[^\]]*\]|КашеевКорп', "", html, flags=re.S)
    left = re.findall(r"[А-Яа-яЁё][^<>\n\"]{0,40}", rest)
    if left:
        sys.exit(f"[{lang}] Russian text left: {left[:5]}")
    out = ROOT / "index.html" if lang == "en" else ROOT / lang / "index.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, encoding="utf-8")
    print("wrote", out.relative_to(ROOT))

ru = worklist(SRC, "ru")
ru = jsonld(ru, "ru", re.search(r"<title>(.*?)</title>", SRC).group(1))
(ROOT / "ru" / "index.html").write_text(ru, encoding="utf-8")
SRC = ru
for lang in ("en", "he"):
    build(lang)
