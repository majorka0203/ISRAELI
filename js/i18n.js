// K and Corp: texts used by main.js, per page language (<html lang="ru|en|he">).
const P = (img, tag, title, desc) => ({ img: "/assets/work/" + img, tag, title, desc });

const DICT = {
  ru: {
    locale: "ru-RU",
    fillForm: "Заполните имя и контакт",
    thanks: "Спасибо! Мы свяжемся с вами в течение дня.",
    sendFail: "Не удалось отправить заявку. Попробуйте ещё раз через минуту.",
    agree: "Отметьте согласие на обработку данных, чтобы отправить заявку",
    projects: [
      P("shvidli.jpg", "Wellness · Онлайн-запись", "Shvidli Studio", "Сайт студии растяжки: программы, тренеры, расписание, личный кабинет и запись на занятия со своим бэкендом."),
      P("premium.jpg", "iGaming · Платформа", "NexusBet", "Платформа казино: лобби игр, слоты, Crash, глобальный чат, баланс и депозиты. Свой бэкенд на Node.js."),
      P("sofya.jpg", "Портфолио · Тель-Авив", "Sofya Lokshina", "Портфолио ландшафтного архитектора: генеративный рельеф из точек, страницы проектов, заявки в Telegram."),
      P("arseni.jpg", "Портфолио · Арт", "Арсений Смирнов", "Концептуальное портфолио танцовщика: полноэкранная фотография, вертикальная типографика, движение."),
      P("style.jpg", "E-commerce", "STYLE", "Интернет-магазин одежды и обуви: категории, поиск, корзина, личный кабинет и выбор языка."),
      P("crm.jpg", "Финтех · Веб-приложение", "Processing CRM", "CRM для учёта оборота, реквизитов, расходов и распределения прибыли с дашбордом и бэкапами."),
      P("skroyal.jpg", "Строительство · Веб-платформа", "СК-РОЯЛ", "Сайт строительной компании: услуги и проекты, поиск, заявки, личный кабинет и админ-панель. PHP (MVC) и MySQL."),
      P("nexusgames.jpg", "Игры · Каталог", "NexusGames", "Сайт игровой компании: каталог игр с фильтрами, избранное, отзывы и рейтинги, профиль и админ-панель на PHP и MySQL."),
      P("elegance.jpg", "Beauty · Онлайн-запись", "Elegance", "Сайт салона красоты: услуги и цены, мастера с отзывами, онлайн-запись и вход для клиентов на PHP и MySQL."),
    ],
  },
  en: {
    locale: "en-GB",
    fillForm: "Please fill in your name and contact",
    thanks: "Thank you! We’ll get back to you within a day.",
    sendFail: "Couldn’t send your request. Please try again in a minute.",
    agree: "Please tick the consent box to send your enquiry",
    projects: [
      P("shvidli.jpg", "Wellness · Online booking", "Shvidli Studio", "Stretching studio website: programmes, coaches, schedule, client accounts and class booking on a custom backend."),
      P("premium.jpg", "iGaming · Platform", "NexusBet", "Casino platform: game lobby, slots, Crash, global chat, balance and deposits. Custom Node.js backend."),
      P("sofya.jpg", "Portfolio · Tel Aviv", "Sofya Lokshina", "Portfolio of a landscape architect: generative dot terrain, project pages and enquiries straight to Telegram."),
      P("arseni.jpg", "Portfolio · Art", "Arseni Smirnov", "Conceptual portfolio of a dancer: full-screen photography, vertical typography and motion."),
      P("style.jpg", "E-commerce", "STYLE", "Clothing and shoe store: categories, search, cart, customer accounts and a language switcher."),
      P("crm.jpg", "Fintech · Web app", "Processing CRM", "CRM for turnover, payment details, expenses and profit sharing, with a dashboard and backups."),
      P("skroyal.jpg", "Construction · Web platform", "SK-ROYAL", "Construction company website: services and projects, search, enquiries, client accounts and an admin panel. PHP (MVC) and MySQL."),
      P("nexusgames.jpg", "Games · Catalogue", "NexusGames", "Game company website: filterable game catalogue, favourites, reviews and ratings, profiles and an admin panel on PHP and MySQL."),
      P("elegance.jpg", "Beauty · Online booking", "Elegance", "Beauty salon website: services and prices, stylists with reviews, online booking and client login on PHP and MySQL."),
    ],
  },
  he: {
    locale: "he-IL",
    fillForm: "נא למלא שם ופרטי קשר",
    thanks: "תודה! נחזור אליכם תוך יום.",
    sendFail: "השליחה נכשלה. נסו שוב בעוד דקה.",
    agree: "יש לסמן את תיבת ההסכמה כדי לשלוח את הפנייה",
    projects: [
      P("shvidli.jpg", "וולנס · הזמנה אונליין", "Shvidli Studio", "אתר לסטודיו למתיחות: תוכניות, מאמנים, מערכת שעות, אזור אישי והרשמה לשיעורים עם צד שרת ייעודי."),
      P("premium.jpg", "iGaming · פלטפורמה", "NexusBet", "פלטפורמת קזינו: לובי משחקים, סלוטים, Crash, צ׳אט גלובלי, יתרה והפקדות. צד שרת ב־Node.js."),
      P("sofya.jpg", "תיק עבודות · תל אביב", "Sofya Lokshina", "תיק עבודות לאדריכלית נוף: תבליט נקודות גנרטיבי, עמודי פרויקטים ופניות ישירות לטלגרם."),
      P("arseni.jpg", "תיק עבודות · אמנות", "Arseni Smirnov", "תיק עבודות קונספטואלי לרקדן: צילום במסך מלא, טיפוגרפיה אנכית ותנועה."),
      P("style.jpg", "מסחר אונליין", "STYLE", "חנות אונליין לבגדים ונעליים: קטגוריות, חיפוש, סל קניות, אזור אישי ובחירת שפה."),
      P("crm.jpg", "פינטק · אפליקציית ווב", "Processing CRM", "מערכת CRM למעקב אחר מחזור, פרטי חשבון, הוצאות וחלוקת רווחים, עם דשבורד וגיבויים."),
      P("skroyal.jpg", "בנייה · פלטפורמת ווב", "SK-ROYAL", "אתר לחברת בנייה: שירותים ופרויקטים, חיפוש, פניות, אזור אישי ופאנל ניהול. PHP (MVC) ו־MySQL."),
      P("nexusgames.jpg", "משחקים · קטלוג", "NexusGames", "אתר לחברת משחקים: קטלוג משחקים עם סינון, מועדפים, ביקורות ודירוגים, פרופיל ופאנל ניהול ב־PHP ו־MySQL."),
      P("elegance.jpg", "יופי · הזמנה אונליין", "Elegance", "אתר למכון יופי: שירותים ומחירים, מעצבות עם ביקורות, קביעת תור אונליין וכניסה ללקוחות ב־PHP ו־MySQL."),
    ],
  },
};

export const LANG = (document.documentElement.lang || "en").slice(0, 2);
export const RTL = document.documentElement.dir === "rtl";
export const T = DICT[LANG] || DICT.en;
