// K and Corp — "Painted sky": Lenis smooth scroll + GSAP ScrollTrigger scenes over a painted cobalt sky
import { T, RTL } from "./i18n.js?v=2";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
root.classList.add("js");

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const mobile = matchMedia("(max-width: 900px)").matches;
const { gsap, ScrollTrigger, SplitText, Lenis } = window;
const PROJECTS = T.projects;

// ---------------- Static bits ----------------
$("#year").textContent = new Date().getFullYear();
const baseTitle = document.title;
document.addEventListener("visibilitychange", () => { document.title = document.hidden ? T.away : baseTitle; });

// portfolio frames: the page ships them as HTML (for search engines); build only if missing
const track = $("#workList");
if (track && track.children.length < PROJECTS.length) {
  track.textContent = "";
  for (const p of PROJECTS) {
    const li = document.createElement("li"); li.className = "frame";
    li.innerHTML = `<figure class="frame__pic"><img loading="lazy" width="1280" height="800" alt=""></figure><div class="frame__plaque"><p class="frame__tag"></p><h3></h3><p></p></div>`;
    const img = $("img", li); img.src = p.img.replace(/\.jpg$/, "-720.webp"); img.alt = p.title;
    $(".frame__tag", li).textContent = p.tag; $("h3", li).textContent = p.title; $(".frame__plaque p:last-child", li).textContent = p.desc;
    track.append(li);
  }
}
const total = $("#workTotal"); if (total) total.textContent = String(PROJECTS.length).padStart(2, "0");

// studio paragraph → words that light up while scrolling
const studio = $("#studioText");
const words = studio.textContent.trim().split(/\s+/);
studio.textContent = "";
words.forEach((w, i) => { const s = document.createElement("span"); s.className = "w"; s.textContent = w; studio.append(s, i < words.length - 1 ? " " : ""); });

// ---------------- Form ----------------
// hidden honeypot field: people never see it, form-filling bots do (server.mjs drops those leads)
const hp = document.createElement("input");
Object.assign(hp, { name: "website", tabIndex: -1, autocomplete: "off", className: "hp" });
hp.setAttribute("aria-hidden", "true");
$("#form").prepend(hp);
$("#form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, d = new FormData(f), note = $("#formNote"), btn = $("button[type=submit]", f);
  if (!String(d.get("name")).trim() || !String(d.get("contact")).trim()) { note.textContent = T.fillForm; return; }
  const check = $(".form__check", f);
  if (!d.get("consent")) { note.textContent = T.agree; check.classList.add("is-missing"); $("input", check).focus(); return; }
  check.classList.remove("is-missing");
  if (btn.disabled) return;
  btn.disabled = true;
  try {
    // server.mjs forwards the lead to the Telegram bot
    const r = await fetch("/api/lead", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: d.get("name"), contact: d.get("contact"), website: d.get("website") || "", consent: true, lang: root.lang, page: location.pathname }),
    });
    if (!r.ok) throw new Error(String(r.status));
    note.textContent = T.thanks;
    f.reset();
  } catch {
    note.textContent = T.sendFail;
  } finally {
    btn.disabled = false;
  }
});

// ---------------- Sky ----------------
// A painted cobalt sky with crisp clouds drifting (CSS). It stops moving while it can't be seen.
const skyEl = $("#sky");
function pauseSky(p) { skyEl.classList.toggle("is-paused", p); }
function startSky() {}

// ---------------- Without GSAP (or reduced motion): a calm static page ----------------
if (!gsap || !ScrollTrigger || reduce) {
  root.classList.remove("js");
  document.body.classList.remove("is-loading");
  $$(".studio__text .w").forEach((w) => { w.style.opacity = 1; });
  startSky();
} else {
  gsap.registerPlugin(ScrollTrigger);
  if (SplitText) gsap.registerPlugin(SplitText);
  run();
}

function run() {
  // ---------- Smooth scroll ----------
  let lenis = null;
  if (Lenis) {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 0.95 });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  window.scrollTo(0, 0);
  $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
    const id = a.getAttribute("href"); const el = id === "#top" ? 0 : $(id);
    if (el === null) return; e.preventDefault();
    lenis ? lenis.scrollTo(el, { duration: 1.8 }) : window.scrollTo({ top: el ? el.offsetTop : 0, behavior: "smooth" });
  }));

  // ---------- Sky only renders while it can be seen ----------
  const vis = { hero: true, contact: false, stars: false };
  const setVis = (k, v) => { vis[k] = v; pauseSky(!(vis.hero || vis.contact || vis.stars)); };

  // ---------- Hero: the arch opens into the painting ----------
  // same media query as the .arch / .archframe rules in styles.css, so the gold frame and the arch stay aligned
  // a function, re-read on every refresh, so a resize across the breakpoint keeps them aligned
  const archFrom = () => matchMedia("(max-width: 900px) and (orientation: portrait)").matches ? "inset(24% 12% 16% 12% round 38vw 38vw 0vw 0vw)" : "inset(17% 34% 7% 34% round 16vw 16vw 0vw 0vw)";
  const archTo = "inset(0% 0% 0% 0% round 0vw 0vw 0vw 0vw)";
  const lines = $$(".hero__title .line");
  // the title is split into letters: they rise in on load and scatter upwards on scroll
  const heroSplit = SplitText ? SplitText.create(".hero__title", { type: "words,chars", charsClass: "ch" }) : null;
  const chars = heroSplit ? heroSplit.chars : lines;
  const hero = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: "#hero", start: "top top", end: mobile ? "+=175%" : "+=240%", scrub: .6, pin: true, anticipatePin: 1, invalidateOnRefresh: true,
      onUpdate: (s) => setVis("hero", s.progress < .97),
    },
  });
  hero.fromTo("#heroArch", { clipPath: archFrom }, { clipPath: archTo, duration: 1 }, 0)
    .fromTo("#heroArch img", { scale: 1.3 }, { scale: 1.02, duration: 1 }, 0)
    .to(chars, {
      yPercent: () => gsap.utils.random(-260, -120), rotate: () => gsap.utils.random(-28, 28), opacity: 0,
      duration: .42, ease: "power2.in", stagger: { each: .012, from: "center" },
    }, 0)
    .to(".hero .kicker, .hero__scroll", { opacity: 0, duration: .3 }, 0)
    .fromTo(".hero__lede", { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: .35 }, .62)
    .to(".hero__lede", { opacity: 0, y: -30, duration: .2 }, 1.02);
  // the gold frames open up and fade as the arch widens; the sun swells
  hero.to(".archframe", { scale: 1.9, opacity: 0, duration: .8, ease: "power1.in" }, 0)
    .to(".hero__glow", { scale: 1.6, opacity: .7, duration: 1 }, 0);
  // ...then we fly forward through the clouds
  const flight = [[-62, -30, 0], [58, -18, .05], [-24, 34, .1], [42, 38, .15], [4, -46, .2], [-48, 8, .25], [30, -6, .3], [-6, 22, .35]];
  $$(".hc").forEach((c, i) => {
    const [dx, dy, d] = flight[i];
    hero.fromTo(c, { x: 0, y: 0, scale: .22, opacity: 0 }, { x: dx + "vw", y: dy + "vh", scale: 3.6, duration: .62, ease: "power2.in" }, .82 + d * .6)
      .to(c, { opacity: 1, duration: .16 }, .82 + d * .6)
      .to(c, { opacity: 0, duration: .14 }, 1.3 + d * .6);
  });
  hero.to("#heroArch img", { scale: 1.25, duration: .7, ease: "power1.in" }, .9);
  hero.to(".hero__mist", { opacity: .92, duration: .3, ease: "power1.in" }, 1.08).to(".hero__mist", { opacity: 0, duration: .22 }, 1.42);
  // behind the clouds the arch and its sun go away, so the fog clears onto the open sky the studio sits on
  hero.to("#heroArch, .hero__sun", { opacity: 0, duration: .12 }, 1.26);

  // ---------- Storm: first scroll darkens the sky, rain falls, two bolts strike the logo ----------
  const pin = $(".hero__pin"), logoImg = $("#heroArch img");
  const NS = "http://www.w3.org/2000/svg";
  const mkEl = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; };
  const storm = mkEl("i", "storm"), rain = mkEl("canvas", "rain"), halo = mkEl("i", "halo"), flash = mkEl("i", "flash");
  const bolt = document.createElementNS(NS, "svg"); bolt.setAttribute("class", "bolt"); bolt.setAttribute("aria-hidden", "true");
  rain.setAttribute("aria-hidden", "true");
  $("#heroArch").before(storm);            // under the arch: the sky darkens, the logo in the arch stays lit
  // dark rain clouds along the top: the same engraved clouds, dimmed
  const sclouds = ["cloud-3", "cloud-1", "cloud-2", "cloud-3"].map((n, i) => {
    const im = mkEl("img", `scloud scloud--${i + 1}`); im.src = `/assets/art/${n}.webp?v=6`; im.alt = ""; im.decoding = "async"; return im;
  });
  pin.append(rain, ...sclouds, halo, bolt, flash);
  hero.fromTo(sclouds, { opacity: 0, yPercent: -35 }, { opacity: 1, yPercent: 0, duration: .08, stagger: .01 }, 0)
    .to(sclouds, { opacity: 0, yPercent: -35, duration: .25 }, .5);
  hero.fromTo(storm, { opacity: 0 }, { opacity: 1, duration: .08 }, 0).to(storm, { opacity: 0, duration: .25 }, .5)
    .fromTo(rain, { opacity: 0 }, { opacity: 1, duration: .08 }, 0).to(rain, { opacity: 0, duration: .25 }, .55)
    .fromTo("#sky", { filter: "brightness(1) saturate(1)" }, { filter: "brightness(.6) saturate(.65)", duration: .08 }, 0)
    .to("#sky", { filter: "brightness(1) saturate(1)", duration: .25 }, .5);

  // rain: slanted streaks on a canvas, drawn only while the rain layer is visible
  if (!reduce) {
    const ctx = rain.getContext("2d");
    let drops = [], rw = 0, rh = 0, raf = 0;
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      rw = rain.width = pin.clientWidth * dpr; rh = rain.height = pin.clientHeight * dpr;
      const n = Math.round(rw * rh / (dpr * dpr) / 2600);
      drops = Array.from({ length: n }, () => ({ x: Math.random() * rw, y: Math.random() * rh, l: (14 + Math.random() * 26) * dpr, v: (14 + Math.random() * 12) * dpr, a: .25 + Math.random() * .45 }));
    };
    const tick = () => {
      raf = 0;
      if (+getComputedStyle(rain).opacity < .02) return;
      ctx.clearRect(0, 0, rw, rh);
      ctx.lineCap = "round"; ctx.lineWidth = 1.3 * (rw / pin.clientWidth);
      for (const d of drops) {
        d.y += d.v; d.x -= d.v * .22;
        if (d.y - d.l > rh) { d.y = -Math.random() * rh * .2; d.x = Math.random() * rw * 1.2; }
        ctx.strokeStyle = `rgba(205,220,255,${d.a})`;
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.l * .22, d.y - d.l); ctx.stroke();
      }
      raf = requestAnimationFrame(tick);
    };
    size(); addEventListener("resize", size);
    hero.eventCallback("onUpdate", () => { if (!raf && hero.progress() < .4) raf = requestAnimationFrame(tick); });
  }

  // jagged line from a to b: midpoint displacement, `rough` = sideways kick relative to segment length
  const jag = (ax, ay, bx, by, rough, depth) => {
    let pts = [[ax, ay], [bx, by]];
    for (let d = 0; d < depth; d++) {
      const next = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], len = Math.hypot(x1 - x0, y1 - y0) || 1;
        const off = (Math.random() - .5) * len * rough;
        next.push([(x0 + x1) / 2 - (y1 - y0) / len * off, (y0 + y1) / 2 + (x1 - x0) / len * off], pts[i]);
      }
      pts = next;
    }
    return pts;
  };
  const toD = (pts) => "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L");
  // the gold sun above the K sits at (803, 718) in hero-logo.svg (1600×1000, object-fit: cover)
  const target = () => {
    const r = logoImg.getBoundingClientRect(), pr = pin.getBoundingClientRect();
    const s = Math.max(r.width / 1600, r.height / 1000);
    return [r.left - pr.left + (r.width - 1600 * s) / 2 + 803 * s, r.top - pr.top + (r.height - 1000 * s) / 2 + 718 * s];
  };
  // one bolt (main channel + forks + impact) as SVG markup; numbers only, nothing user-supplied
  const boltSVG = (W, H, tx, ty, u, i) => {
    const main = jag(tx + (Math.random() - .5) * W * .5, -40, tx, ty, .45, 7);
    const forks = [0, 1, 2, 3].map(() => {
      const p = main[4 + Math.floor(Math.random() * main.length * .55)];
      return jag(p[0], p[1], p[0] + (Math.random() - .5) * W * .32, p[1] + H * (.08 + Math.random() * .16), .6, 5);
    });
    const line = (pts, k) => {
      const d = toD(pts);
      return `<path class="bolt__aura" d="${d}" stroke-width="${110 * k * u}"/><path class="bolt__glow" d="${d}" stroke-width="${46 * k * u}"/>` +
        `<path class="bolt__ink" d="${d}" stroke-width="${19 * k * u}"/><path class="bolt__core" d="${d}" stroke-width="${8.5 * k * u}"/>`;
    };
    const sparks = Array.from({ length: 18 }, (_, j) => {
      const a = (j / 18) * Math.PI * 2 + Math.random() * .3, r0 = 26 * u, r1 = (90 + Math.random() * 110) * u;
      return `<path class="bolt__spark" d="M${(tx + Math.cos(a) * r0).toFixed(1)} ${(ty + Math.sin(a) * r0).toFixed(1)}L${(tx + Math.cos(a) * r1).toFixed(1)} ${(ty + Math.sin(a) * r1).toFixed(1)}" stroke-width="${(2.5 + Math.random() * 3) * u}"/>`;
    }).join("");
    return `<g class="bolt__g bolt__g--${i}">${forks.map((f) => line(f, .4)).join("")}${line(main, 1)}` +
      `<circle class="bolt__wave" cx="${tx}" cy="${ty}" r="${60 * u}" stroke-width="${6 * u}"/><circle class="bolt__burst" cx="${tx}" cy="${ty}" r="${80 * u}"/>${sparks}</g>`;
  };
  let striking = null;
  const strike = () => {
    if (reduce) return;
    striking && striking.kill();
    const W = pin.clientWidth, H = pin.clientHeight, [tx, ty] = target(), u = Math.min(1, W / 1200) * .6 + .4;
    bolt.setAttribute("viewBox", `0 0 ${W} ${H}`);
    bolt.innerHTML = boltSVG(W, H, tx, ty, u, 0) + boltSVG(W, H, tx, ty, u, 1);
    halo.style.left = tx + "px"; halo.style.top = ty + "px";
    flash.style.setProperty("--fx", (tx / W * 100).toFixed(1) + "%");
    flash.style.setProperty("--fy", (ty / H * 100).toFixed(1) + "%");
    $$("path", bolt).forEach((p) => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
    const shake = (k) => ({ keyframes: { x: [-16 * k, 13 * k, -9 * k, 6 * k, -3 * k, 0], y: [9 * k, -12 * k, 7 * k, -4 * k, 2 * k, 0] }, duration: .5, ease: "none" });
    striking = gsap.timeline({ onComplete: () => { bolt.textContent = ""; } }).set(bolt, { opacity: 1 });
    [0, .62].forEach((t0, i) => {
      const g = $(`.bolt__g--${i}`, bolt), strokes = $$(".bolt__aura, .bolt__glow, .bolt__ink, .bolt__core", g), sp = $$(".bolt__spark", g);
      const hit = t0 + .12, k = i ? .7 : 1;
      striking.set(g, { opacity: 1 }, t0)
        .to(strokes, { strokeDashoffset: 0, duration: .12, ease: "power3.in" }, t0)
        .fromTo(flash, { opacity: 0 }, { opacity: 1, duration: .03 }, hit).to(flash, { opacity: .2, duration: .1 }, hit + .04)
        .to(flash, { opacity: .8 * k, duration: .03 }, hit + .17).to(flash, { opacity: 0, duration: .6, ease: "power2.out" }, hit + .21)
        .fromTo($(".bolt__burst", g), { scale: .1, opacity: 1, transformOrigin: "50% 50%" }, { scale: 1.9, opacity: 0, duration: .55, ease: "expo.out" }, hit)
        .fromTo($(".bolt__wave", g), { scale: .2, opacity: 1, transformOrigin: "50% 50%" }, { scale: 6, opacity: 0, duration: .9, ease: "expo.out" }, hit)
        .to(sp, { strokeDashoffset: 0, duration: .3, ease: "expo.out", stagger: .008 }, hit).to(sp, { opacity: 0, duration: .35 }, hit + .3)
        .fromTo(halo, { opacity: 1, scale: .6 }, { opacity: 0, scale: 1.4, duration: 1.8, ease: "power2.out" }, hit)
        .fromTo(logoImg, { filter: "brightness(1.7)" }, { filter: "brightness(1)", duration: 1.2, ease: "power2.out" }, hit)
        .to(g, { opacity: .15, duration: .04, repeat: 5, yoyo: true }, hit + .08)
        .to(g, { opacity: 0, duration: .3 }, hit + .4)
        .to(pin, shake(k * u), hit);
    });
  };
  // the first turn of the wheel starts the storm and the strike
  hero.call(() => { if (hero.scrollTrigger && hero.scrollTrigger.direction === 1) strike(); }, null, .04);

  // ---------- Studio: words light up, the fresco drifts ----------
  gsap.to(".studio__text .w", {
    opacity: 1, stagger: 0.04, ease: "none",
    scrollTrigger: { trigger: "#studioText", start: "top 80%", end: "bottom 45%", scrub: true },
  });
  // the painting in the portal drifts slowly inside its arch; the portal rises into place
  gsap.fromTo(".studio__arch img", { yPercent: 7, scale: 1.4 }, { yPercent: -7, scale: 1.18, ease: "none", scrollTrigger: { trigger: "#studio", start: "top bottom", end: "bottom top", scrub: true } });
  gsap.from(".studio__portal", { y: 90, opacity: 0, duration: 1.6, ease: "expo.out", scrollTrigger: { trigger: "#studio", start: "top 65%" } });
  gsap.from(".studio__portal i", { scaleX: .9, scaleY: .94, opacity: 0, transformOrigin: "50% 100%", stagger: .15, duration: 1.8, ease: "expo.out", scrollTrigger: { trigger: "#studio", start: "top 65%" } });
  // facts: always visible (they used to pop in late, and two fade-ins on top of each other could leave one hidden);
  // the numbers count up as soon as the block enters the screen, so they are done by the time you read them
  $$(".fact b").forEach((b) => {
    const m = b.textContent.match(/^(\d+)(.*)$/); if (!m) return;
    const end = +m[1], tail = m[2], o = { v: 0 };
    gsap.to(o, { v: end, duration: 1.6, ease: "power2.out", onUpdate: () => { b.textContent = Math.round(o.v) + tail; }, scrollTrigger: { trigger: ".facts", start: "top bottom" } });
  });
  gsap.fromTo(".plate--studio img", { yPercent: -6 }, { yPercent: 6, ease: "none", scrollTrigger: { trigger: "#studio", start: "top bottom", end: "bottom top", scrub: true } });

  // ---------- Craft: the painting assembles itself from dots, then we dive into the easel ----------
  const craftImg = $(".craft__art img"), dotsCv = $(".craft__dots");
  const ht = halftone(dotsCv, craftImg);
  const dp = { t: 0 };
  const craft = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: { trigger: "#craft", start: "top top", end: mobile ? "+=170%" : "+=220%", pin: true, scrub: .6, anticipatePin: 1 },
  });
  craft.from(".craft__title .line", { yPercent: 60, opacity: 0, stagger: .05, duration: .14, ease: "power2.out" }, 0)
    .from(".craft__lede, .craft .eyebrow", { opacity: 0, y: 20, duration: .12 }, .06)
    .to(dp, { t: 1, duration: .52, onUpdate: () => ht.draw(dp.t) }, 0)
    .fromTo(craftImg, { opacity: 0 }, { opacity: 1, duration: .14 }, .5)
    .to(dotsCv, { opacity: 0, duration: .14 }, .58)
    .to(".craft__copy, .craft .cap", { opacity: 0, y: -40, duration: .14 }, .64)
    .fromTo(craftImg, { scale: 1 }, { scale: 2.3, duration: .36, ease: "power2.in" }, .64)
    .to(".craft__veil", { opacity: 1, duration: .1 }, .9);

  // ---------- Work: horizontal gallery ----------
  const frames = $$(".frame", track);
  const workIndex = $("#workIndex");
  const span = () => Math.max(0, track.scrollWidth - innerWidth);
  const slide = gsap.to(track, {
    x: () => (RTL ? 1 : -1) * span(), ease: "none", modifiers: { x: (v) => Math.round(parseFloat(v)) + "px" }, // whole pixels keep the screenshots sharp
    scrollTrigger: {
      trigger: "#work", start: "top top", end: () => "+=" + span(), pin: true, scrub: .6, invalidateOnRefresh: true, anticipatePin: 1,
      onUpdate: (s) => { workIndex.textContent = String(Math.min(frames.length, Math.round(s.progress * (frames.length - 1)) + 1)).padStart(2, "0"); },
    },
  });
  // screenshots stay at their real size (no zoom): sharp, and the whole page fits inside the frame.
  // The page's vertical hairlines fade out while the gallery is on screen, so they never cross the cards.
  ScrollTrigger.create({ trigger: "#work", start: "top 60%", end: () => "+=" + (span() + innerHeight), invalidateOnRefresh: true, onToggle: (s) => document.body.classList.toggle("in-work", s.isActive) });
  gsap.fromTo(".plate--work img", { xPercent: RTL ? -3 : 3 }, { xPercent: RTL ? 3 : -3, ease: "none", scrollTrigger: { trigger: "#work", start: "top top", end: () => "+=" + span(), scrub: true } });

  // ---------- Services ----------

  // ---------- Process: one painting per step, curtain wipes ----------
  const plates = $$(".process__plates .plate"), steps = $$(".step"), dots = $$(".process__dots li");
  plates.forEach((p, i) => p.classList.toggle("is-on", i === 0));
  steps.forEach((s, i) => s.classList.toggle("is-on", i === 0));
  const proc = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: "#process", start: "top top", end: () => "+=" + innerHeight * (plates.length - 0.4) * (mobile ? .8 : 1), pin: true, scrub: .6, anticipatePin: 1,
      onUpdate: (s) => { const k = Math.min(plates.length - 1, Math.floor(s.progress * plates.length + .12)); dots.forEach((d, i) => d.classList.toggle("is-on", i === k)); },
    },
  });
  proc.fromTo($("img", plates[0]), { scale: 1.12 }, { scale: 1, duration: 1 }, 0);
  for (let i = 1; i < plates.length; i++) {
    const at = i - .35;
    proc.fromTo(plates[i], { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: .55, ease: "power2.inOut" }, at)
      .fromTo($("img", plates[i]), { scale: 1.25, yPercent: 6 }, { scale: 1, yPercent: 0, duration: 1.3 }, at)
      .to(steps[i - 1], { opacity: 0, y: -40, duration: .22 }, at)
      .fromTo(steps[i], { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: .28 }, at + .3);
  }
  proc.to({}, { duration: .3 });

  // ---------- Constellation: stars light up, lines draw between them ----------
  const starEls = $$(".stars__labels .star"), starLines = $$(".stars__line"), starLabels = $$(".stars__labels span");
  const starTl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: { trigger: "#stars", start: "top top", end: mobile ? "+=140%" : "+=180%", pin: true, scrub: .6, anticipatePin: 1 },
  });
  starTl.from(".stars__title .line", { yPercent: 60, opacity: 0, stagger: .05, duration: .12, ease: "power2.out" }, 0)
    .from(".stars__lede, .stars .eyebrow", { opacity: 0, y: 20, duration: .1 }, .05)
    .fromTo(".sc--1", { xPercent: 0, yPercent: 10 }, { xPercent: -18, yPercent: -8, duration: 1 }, 0)
    .fromTo(".sc--2", { xPercent: 0, yPercent: 14 }, { xPercent: 20, yPercent: -6, duration: 1 }, 0)
    .fromTo(".sc--3", { yPercent: 30 }, { yPercent: -10, duration: 1 }, 0)
    .fromTo(".sc--4", { xPercent: -10 }, { xPercent: 14, duration: 1 }, 0);
  // the fixed background clouds drift behind the constellation copy: fade them out there (the section has its own clouds)
  ScrollTrigger.create({ trigger: "#stars", start: "top 70%", end: () => starTl.scrollTrigger.end + innerHeight * .7, invalidateOnRefresh: true, onToggle: (s) => document.body.classList.toggle("in-stars", s.isActive) });
  const step = .085;
  starEls.forEach((el, i) => {
    starTl.fromTo(el, { scale: 0 }, { scale: 1, duration: .05, ease: "back.out(3)" }, .1 + i * step)
      .fromTo(starLabels[i], { opacity: 0 }, { opacity: 1, duration: .05 }, .13 + i * step);
  });
  // each line is drawn right after the star it starts from
  const lineFrom = [0, 1, 2, 3, 4, 5, 6, 6];
  starLines.forEach((l, j) => starTl.to(l, { strokeDashoffset: 0, duration: .07 }, .12 + lineFrom[j] * step + (j === 7 ? .1 : 0)));
  starTl.to({}, { duration: .12 });

  // ---------- Headings: lines rise out of a mask ----------
  if (SplitText) {
    $$(".h2, .contact__title").forEach((el) => {
      const split = SplitText.create(el, { type: "lines,words", mask: "lines", wordsClass: "word" });
      gsap.from(split.words, { yPercent: 120, rotate: RTL ? -6 : 6, duration: 1.4, stagger: .06, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 86%" } });
    });
  }
  gsap.from(".faq__item", { y: 30, opacity: 0, stagger: .06, duration: 1, ease: "expo.out", scrollTrigger: { trigger: ".faq__list", start: "top 85%" } });
  gsap.from(".contact__arch", { y: 80, opacity: 0, duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: "#contact", start: "top 75%" } });
  gsap.fromTo(".footer__word", { yPercent: 40 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: ".footer", start: "top bottom", end: "bottom bottom", scrub: true } });
  ScrollTrigger.create({ trigger: "#contact", start: "top bottom", end: "bottom top", onToggle: (s) => setVis("contact", s.isActive) });
  ScrollTrigger.create({ trigger: "#stars", start: "top bottom", end: "bottom top", onToggle: (s) => setVis("stars", s.isActive) });

  // ---------- Motion details ----------
  // clouds drift at different depths while scrolling
  const sky = $("#sky");
  ScrollTrigger.create({ start: 0, end: "max", onUpdate: (s) => sky.style.setProperty("--py", Math.round(s.scroll() * .15)) });

  // (the speed "bend" of the gallery frames was removed: skewing made the screenshots blurry)

  // service cards: rise with a clip reveal
  gsap.fromTo(".card", { clipPath: "inset(100% 0% 0% 0%)", y: 40 }, { clipPath: "inset(0% 0% 0% 0%)", y: 0, duration: 1.3, stagger: .12, ease: "expo.out", clearProps: "clipPath", scrollTrigger: { trigger: ".cards", start: "top 85%" } });

  // footer word: letters rise one by one
  if (SplitText) {
    const fw = SplitText.create(".footer__word", { type: "chars" });
    gsap.from(fw.chars, { yPercent: 100, opacity: 0, stagger: .04, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".footer", start: "top 85%" } });
  }

  // ---------- Cloud bridge: clouds cover the seam, then part to the sides and the next block is already there ----------
  const wipe = $(".cloudwipe"), wipeImgs = $$("img", wipe), mist = $(".cloudwipe__mist", wipe);
  // [start x, start y, end x, end y] in vw/vh: clouds fly apart left/right/up/down
  const parts = [[-22, -8, -95, -30], [24, -6, 95, -22], [-14, 16, -80, 40], [18, 14, 85, 38], [0, 2, 0, -70]];
  const CLOUD_BRIDGE = false; // full-screen cloud wipes between blocks were switched off (felt out of place)
  (CLOUD_BRIDGE ? ["#craft", "#work", "#services", "#process", "#faq", "#stars", "#contact"] : []).forEach((id) => {
    const next = $(id); if (!next) return;
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: next, start: "top 95%", end: "top 30%", scrub: .35,
        onToggle: (s) => { wipe.style.visibility = s.isActive ? "visible" : "hidden"; },
      },
    });
    wipeImgs.forEach((im, i) => {
      const [sx, sy, ex, ey] = parts[i];
      tl.fromTo(im, { scale: 1.15, x: sx + "vw", y: sy + "vh", opacity: 0 }, { scale: 1.9, x: ex + "vw", y: ey + "vh", duration: 1, ease: "power1.inOut" }, 0)
        .to(im, { opacity: 1, duration: .18 }, 0)
        .to(im, { opacity: 0, duration: .25 }, .6);
    });
    tl.fromTo(mist, { opacity: 0 }, { opacity: .3, duration: .18 }, 0)
      .to(mist, { opacity: 0, duration: .2 }, .2);
  });

  // (created after the pinned scenes so their positions include the pin spacing)
  // ---------- Nav: hide on the way down, dark text on paper sections ----------
  const nav = $("#nav");
  ScrollTrigger.create({ start: 0, end: "max", onUpdate: (s) => nav.classList.toggle("is-hidden", s.direction === 1 && s.scroll() > 400) });
  $$(".services, .faq").forEach((sec) => ScrollTrigger.create({
    trigger: sec, start: "top 40px", end: "bottom 40px",
    onToggle: (s) => document.body.classList.toggle("on-light", s.isActive),
  }));

  // ---------- Rail: chapter number, label, progress ----------
  const railN = $("#railN"), railLabel = $("#railLabel"), railBar = $("#railBar");
  $$("[data-chapter]").forEach((sec) => ScrollTrigger.create({
    trigger: sec, start: "top 55%", end: "bottom 55%",
    onToggle: (s) => { if (s.isActive) { railN.textContent = sec.dataset.chapter; railLabel.textContent = sec.dataset.label; } },
  }));
  ScrollTrigger.create({ start: 0, end: "max", onUpdate: (s) => { railBar.style.transform = `scaleY(${s.progress.toFixed(4)})`; } });

  // ---------- Hero depth: the painting, frames and sun move with the mouse at different depths ----------
  if (!reduce && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const mk = (sel, k) => ({ x: gsap.quickTo(sel, "x", { duration: 1.1, ease: "power3.out" }), y: gsap.quickTo(sel, "y", { duration: 1.1, ease: "power3.out" }), k });
    const layers = [mk("#heroArch picture", -16), mk(".archframe", 10), mk(".hero__sun", 26), mk(".hero__copy", -8)];
    addEventListener("pointermove", (e) => {
      const nx = e.clientX / innerWidth - .5, ny = e.clientY / innerHeight - .5;
      layers.forEach((l) => { l.x(nx * l.k); l.y(ny * l.k); });
    }, { passive: true });
  }

  // ---------- Intro ----------
  const intro = () => {
    document.body.classList.remove("is-loading");
    lenis && lenis.start();
    ScrollTrigger.refresh();
    gsap.timeline({ defaults: { ease: "expo.out" } })
      // the painting rises inside the arch like a curtain going up
      .from("#heroArch picture", { clipPath: "inset(100% 0% 0% 0%)", duration: 1.7, ease: "expo.inOut" }, 0)
      .from("#heroArch picture", { scale: 1.35, duration: 2.4 }, 0)
      .from(chars, { yPercent: 120, rotate: RTL ? -10 : 10, opacity: 0, duration: 1.5, stagger: .035 }, .45)
      .from(".archframe i", { scale: .86, opacity: 0, transformOrigin: "50% 100%", duration: 2, stagger: .12 }, .1)
      .from(".hero__glow", { opacity: 0, scale: .6, duration: 2.6 }, 0)
      .from(".sky__cloud", { opacity: 0, y: 80, duration: 2.2, stagger: .12 }, .1)
      .from(".hero .kicker, .hero__scroll, .nav, .rail", { opacity: 0, duration: 1.2 }, .9);
    // ?y=3.5 jumps 3.5 screens down (handy for previews)
    const jump = parseFloat(new URLSearchParams(location.search).get("y"));
    if (jump > 0) { const y = jump * innerHeight; lenis ? lenis.scrollTo(y, { immediate: true }) : window.scrollTo(0, y); }
  };
  const heroImg = $("#heroArch img");
  Promise.race([
    Promise.all([document.fonts ? document.fonts.ready : 0, heroImg.complete ? 0 : new Promise((r) => heroImg.addEventListener("load", r, { once: true }))]),
    new Promise((r) => setTimeout(r, 2500)),
  ]).then(intro);
  startSky();
  addEventListener("load", () => ScrollTrigger.refresh());
}

// ---------------- Halftone: a painting drawn as printed dots ----------------
// Samples the image once into a grid, then each frame draws the dots grouped by colour (one fill per colour).
function halftone(canvas, img) {
  const ctx = canvas.getContext("2d");
  let groups = [], cell = 0, w = 0, h = 0, ready = false, last = -1, pic = null;
  const pos = mobile ? [0.7, 0.5] : [0.5, 0.42]; // same as the <img> object-position
  function build() {
    // a srcset <img> reports density-corrected sizes, so sample from a plain copy of the same file
    if (!pic || !pic.naturalWidth) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    w = canvas.clientWidth; h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cell = mobile ? 9 : Math.max(10, Math.round(w / 140));
    const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
    // object-fit: cover crop
    const iw = pic.naturalWidth, ih = pic.naturalHeight, k = Math.max(w / iw, h / ih);
    const sw = w / k, sh = h / k, sx = (iw - sw) * pos[0], sy = (ih - sh) * pos[1];
    const off = document.createElement("canvas"); off.width = cols; off.height = rows;
    const o = off.getContext("2d", { willReadFrequently: true });
    o.drawImage(pic, sx, sy, sw, sh, 0, 0, cols, rows);
    const px = o.getImageData(0, 0, cols, rows).data;
    const map = new Map();
    const ox = cols * 0.78, oy = rows * 0.62, maxd = Math.hypot(cols, rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4;
      let r = px[i], g = px[i + 1], b = px[i + 2];
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      // lift the darks a little so the dots read on the night background
      r = Math.min(255, r * 1.15 + 18); g = Math.min(255, g * 1.15 + 18); b = Math.min(255, b * 1.15 + 26);
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const delay = (Math.hypot(x - ox, y - oy) / maxd) * 0.62 + ((x * 7 + y * 13) % 10) * 0.008;
      const rad = cell * 0.5 * (0.32 + 0.78 * lum);
      let gr = map.get(key);
      if (!gr) { gr = { color: `rgb(${(key >> 8) * 17},${((key >> 4) & 15) * 17},${(key & 15) * 17})`, d: [] }; map.set(key, gr); }
      gr.d.push((x + 0.5) * cell, (y + 0.5) * cell, rad, delay);
    }
    groups = [...map.values()];
    ready = true; last = -1;
  }
  function draw(t) {
    if (!ready) { build(); if (!ready) { last = t; return; } }
    if (Math.abs(t - last) < 0.002) return;
    last = t;
    ctx.clearRect(0, 0, w, h);
    for (const gr of groups) {
      const d = gr.d; let any = false;
      ctx.beginPath();
      for (let i = 0; i < d.length; i += 4) {
        const k = (t - d[i + 3]) / 0.32;
        if (k <= 0) continue;
        const r = d[i + 2] * (k >= 1 ? 1 : k * (2 - k));
        ctx.moveTo(d[i] + r, d[i + 1]); ctx.arc(d[i], d[i + 1], r, 0, 6.2832); any = true;
      }
      if (any) { ctx.fillStyle = gr.color; ctx.fill(); }
    }
  }
  const rebuild = () => { const t = last; ready = false; last = -1; if (t >= 0) draw(t); };
  const load = () => { pic = new Image(); pic.onload = rebuild; pic.src = img.currentSrc || img.src; };
  if (img.complete && img.naturalWidth) load(); else img.addEventListener("load", load, { once: true });
  addEventListener("resize", () => { clearTimeout(rebuild.tid); rebuild.tid = setTimeout(rebuild, 200); });
  return { draw };
}

// ---------------- Pointer niceties (mouse only) ----------------
if (!reduce && matchMedia("(hover: hover) and (pointer: fine)").matches && window.gsap) {
  // cursor: a gold dot and a ring that follows with a little lag
  const cur = $(".cursor");
  if (cur) {
    const dx = gsap.quickTo(cur.firstElementChild, "x", { duration: .12 }), dy = gsap.quickTo(cur.firstElementChild, "y", { duration: .12 });
    const rx = gsap.quickTo(cur.lastElementChild, "x", { duration: .5, ease: "power3.out" }), ry = gsap.quickTo(cur.lastElementChild, "y", { duration: .5, ease: "power3.out" });
    addEventListener("pointermove", (e) => { dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); }, { passive: true });
    addEventListener("pointerdown", () => cur.classList.add("is-down"));
    addEventListener("pointerup", () => cur.classList.remove("is-down"));
    document.addEventListener("pointerover", (e) => cur.classList.toggle("is-hover", !!e.target.closest("a, button, summary, input, .frame")));
    document.addEventListener("pointerleave", () => gsap.to(cur, { opacity: 0, duration: .3 }));
    document.addEventListener("pointerenter", () => gsap.to(cur, { opacity: 1, duration: .3 }));
  }
  // buttons are pulled slightly towards the mouse
  $$(".btn").forEach((b) => {
    const x = gsap.quickTo(b, "x", { duration: .5, ease: "power3.out" }), y = gsap.quickTo(b, "y", { duration: .5, ease: "power3.out" });
    b.addEventListener("pointermove", (e) => { const r = b.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * .3); y((e.clientY - r.top - r.height / 2) * .4); });
    b.addEventListener("pointerleave", () => { x(0); y(0); });
  });
  // service cards lean towards the mouse
  $$(".card").forEach((c) => {
    c.addEventListener("pointermove", (e) => {
      const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
      // through GSAP, so the tilt never fights the reveal animation (cards used to stay raised after the mouse left)
      gsap.to(c, { rotationY: px * 8, rotationX: -py * 8, transformPerspective: 900, duration: .4, ease: "power2.out", overwrite: "auto" });
    });
    // the card under the mouse lifts up, and comes back down when the mouse leaves
    c.addEventListener("pointerenter", () => { gsap.to(c, { y: -28, duration: .5, ease: "power3.out", overwrite: "auto" }); });
    c.addEventListener("pointerleave", () => { gsap.to(c, { rotationY: 0, rotationX: 0, y: 0, duration: .7, ease: "power3.out", overwrite: "auto" }); });
  });
}

// ---------------- FAQ: answers open and close smoothly ----------------
$$(".faq__item").forEach((d) => {
  const sum = $("summary", d), body = $(".faq__a", d);
  if (!sum || !body || reduce || !window.gsap) return;
  sum.addEventListener("click", (e) => {
    e.preventDefault();
    if (d.open) {
      gsap.to(body, { height: 0, opacity: 0, duration: .5, ease: "power3.inOut", onComplete: () => { d.open = false; gsap.set(body, { clearProps: "all" }); ScrollTrigger.refresh(); } });
    } else {
      d.open = true;
      gsap.fromTo(body, { height: 0, opacity: 0 }, { height: "auto", opacity: 1, duration: .6, ease: "power3.out", onComplete: () => { gsap.set(body, { clearProps: "all" }); ScrollTrigger.refresh(); } });
    }
  });
});
