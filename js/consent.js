// K and Corp: cookie consent (ru / en / he).
// Stores the visitor's choice in a first-party cookie "kc_consent" for 12 months.
// Scripts that need consent are written as
//   <script type="text/plain" data-consent="analytics" data-src="https://..."></script>
// and only run after the visitor allows that category.
// API: KCConsent.get(), KCConsent.open(), KCConsent.onChange(fn)
(function () {
  "use strict";
  var NAME = "kc_consent", VERSION = 1, DAYS = 365;
  // look of the banner: card (default) | bar | night | pill  ->  <script src="js/consent.js" data-variant="bar">
  var me = document.currentScript;
  var VARIANT = (me && me.dataset.variant) || "card";

  var T = {
    ru: {
      title: "Мы используем cookies",
      short: "Cookies для аналитики, только с вашего согласия · ",
      text: "Необходимые cookies нужны, чтобы сайт работал. Аналитические и маркетинговые включаются только с вашего согласия. Подробнее в ",
      policy: "политике конфиденциальности", policyShort: "политика конфиденциальности",
      accept: "Принять все", reject: "Только необходимые", settings: "Настроить", save: "Сохранить выбор",
      dlgTitle: "Настройки cookies",
      dlgText: "Выберите, какие cookies можно использовать. Изменить решение можно в любой момент по ссылке «Настройки cookies» внизу сайта.",
      cats: {
        necessary: ["Необходимые", "Работа сайта, безопасность и запоминание вашего выбора. Отключить нельзя."],
        analytics: ["Аналитика", "Обезличенная статистика посещений, чтобы мы понимали, что улучшить."],
        marketing: ["Маркетинг", "Измерение эффективности рекламы и показ релевантных предложений."]
      },
      always: "Всегда включены", close: "Закрыть", link: "Настройки cookies"
    },
    en: {
      title: "We use cookies",
      short: "Analytics cookies, only with your consent · ",
      text: "Essential cookies keep the site running. Analytics and marketing cookies are used only with your consent. Read more in our ",
      policy: "privacy policy", policyShort: "privacy policy",
      accept: "Accept all", reject: "Essential only", settings: "Customize", save: "Save choices",
      dlgTitle: "Cookie settings",
      dlgText: "Choose which cookies we may use. You can change your mind at any time via “Cookie settings” at the bottom of the site.",
      cats: {
        necessary: ["Essential", "Site operation, security and remembering your choice. Always on."],
        analytics: ["Analytics", "Anonymous visit statistics that help us improve the site."],
        marketing: ["Marketing", "Measuring ad performance and showing relevant offers."]
      },
      always: "Always on", close: "Close", link: "Cookie settings"
    },
    he: {
      title: "אנחנו משתמשים בעוגיות",
      short: "עוגיות סטטיסטיקה, רק בהסכמתך · ",
      text: "עוגיות חיוניות נדרשות לפעילות האתר. עוגיות סטטיסטיקה ושיווק מופעלות רק בהסכמתך. לפרטים נוספים ראו את ",
      policy: "מדיניות הפרטיות", policyShort: "מדיניות פרטיות",
      accept: "אישור הכול", reject: "חיוניות בלבד", settings: "התאמה אישית", save: "שמירת הבחירה",
      dlgTitle: "הגדרות עוגיות",
      dlgText: "בחרו באילו עוגיות מותר לנו להשתמש. אפשר לשנות את הבחירה בכל עת דרך „הגדרות עוגיות” בתחתית האתר.",
      cats: {
        necessary: ["חיוניות", "פעילות האתר, אבטחה ושמירת הבחירה שלך. תמיד פעילות."],
        analytics: ["סטטיסטיקה", "נתוני ביקור אנונימיים שעוזרים לנו לשפר את האתר."],
        marketing: ["שיווק", "מדידת ביצועי פרסום והצגת הצעות רלוונטיות."]
      },
      always: "תמיד פעילות", close: "סגירה", link: "הגדרות עוגיות"
    }
  };

  var lang = (document.documentElement.lang || "ru").slice(0, 2);
  var t = T[lang] || T.ru;
  var POLICY = { ru: "/privacy.html", en: "/en/privacy.html", he: "/privacy.html" }[lang] || "/privacy.html";
  var listeners = [];

  function read() {
    var m = document.cookie.match(new RegExp("(?:^|; )" + NAME + "=([^;]*)"));
    if (!m) return null;
    try {
      var v = JSON.parse(decodeURIComponent(m[1]));
      return v && v.v === VERSION ? v : null;
    } catch (e) { return null; }
  }
  function write(c) {
    var v = { v: VERSION, necessary: true, analytics: !!c.analytics, marketing: !!c.marketing, ts: new Date().toISOString() };
    var secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = NAME + "=" + encodeURIComponent(JSON.stringify(v)) + "; Max-Age=" + DAYS * 86400 + "; Path=/; SameSite=Lax" + secure;
    apply(v);
    listeners.forEach(function (fn) { try { fn(v); } catch (e) {} });
    return v;
  }
  // run scripts the visitor agreed to
  function apply(v) {
    var nodes = document.querySelectorAll('script[type="text/plain"][data-consent]');
    Array.prototype.forEach.call(nodes, function (old) {
      if (!v[old.getAttribute("data-consent")]) return;
      var s = document.createElement("script");
      if (old.dataset.src) s.src = old.dataset.src; else s.textContent = old.textContent;
      if (old.dataset.async !== undefined) s.async = true;
      old.replaceWith(s);
    });
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function btn(cls, text, fn) { var b = el("button", "kc-btn " + cls, text); b.type = "button"; b.addEventListener("click", fn); return b; }

  var banner, dialog;
  function showBanner() {
    if (banner) return;
    banner = el("section", "kc-cookie kc-cookie--" + VARIANT);
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", t.title);
    var h = el("p", "kc-cookie__title", t.title);
    var pill = VARIANT === "pill";
    var p = el("p", "kc-cookie__text", pill ? t.short : t.text);
    var a = el("a", null, pill ? t.policyShort : t.policy); a.href = POLICY; p.append(a, pill ? "" : ".");
    var row = el("div", "kc-cookie__row");
    row.append(
      btn("kc-btn--ink", t.accept, function () { write({ analytics: true, marketing: true }); hideBanner(); }),
      btn("kc-btn--line", t.reject, function () { write({}); hideBanner(); }),
      btn("kc-btn--text", t.settings, function () { openDialog(); })
    );
    var body = el("div", "kc-cookie__body"); body.append(h, p);
    banner.append(body, row);
    document.body.append(banner);
    requestAnimationFrame(function () { requestAnimationFrame(function () { banner.classList.add("is-in"); }); });
  }
  function hideBanner() {
    if (!banner) return;
    var b = banner; banner = null;
    b.classList.remove("is-in");
    setTimeout(function () { b.remove(); }, 600);
  }

  function openDialog() {
    if (!dialog) {
      dialog = el("dialog", "kc-dialog");
      dialog.setAttribute("data-lenis-prevent", "");
      dialog.setAttribute("aria-labelledby", "kcDlgTitle");
      var x = btn("kc-dialog__x", "×", function () { dialog.close(); }); x.setAttribute("aria-label", t.close);
      var h = el("h2", "kc-dialog__title", t.dlgTitle); h.id = "kcDlgTitle";
      var d = el("p", "kc-dialog__text", t.dlgText);
      var list = el("div", "kc-dialog__list");
      ["necessary", "analytics", "marketing"].forEach(function (k) {
        var row = el("label", "kc-opt");
        var txt = el("span", "kc-opt__txt");
        txt.append(el("b", null, t.cats[k][0]), el("small", null, t.cats[k][1]));
        var sw = el("span", "kc-switch");
        var inp = document.createElement("input");
        inp.type = "checkbox"; inp.name = k; inp.setAttribute("role", "switch");
        if (k === "necessary") { inp.checked = true; inp.disabled = true; sw.title = t.always; }
        sw.append(inp, el("i"));
        row.append(txt, sw);
        list.append(row);
      });
      var row = el("div", "kc-cookie__row");
      row.append(
        btn("kc-btn--ink", t.save, function () {
          write({ analytics: dialog.querySelector('[name="analytics"]').checked, marketing: dialog.querySelector('[name="marketing"]').checked });
          dialog.close(); hideBanner();
        }),
        btn("kc-btn--line", t.accept, function () { write({ analytics: true, marketing: true }); dialog.close(); hideBanner(); })
      );
      dialog.append(x, h, d, list, row);
      dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
      document.body.append(dialog);
    }
    var c = read() || {};
    dialog.querySelector('[name="analytics"]').checked = !!c.analytics;
    dialog.querySelector('[name="marketing"]').checked = !!c.marketing;
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", "");
  }

  window.KCConsent = {
    get: read,
    open: openDialog,
    onChange: function (fn) { listeners.push(fn); }
  };

  function init() {
    // any element with data-cookie-settings opens the dialog
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("[data-cookie-settings]");
      if (a) { e.preventDefault(); openDialog(); }
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-cookie-settings]"), function (a) { if (!a.textContent.trim()) a.textContent = t.link; });
    var c = read();
    if (c) apply(c); else setTimeout(showBanner, 1200);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
