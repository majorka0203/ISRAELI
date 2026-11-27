// K and Corp 3D (three.js r134, global THREE): a white marble Greek temple standing on a sea of clouds,
// floating marble relics for the studio, and the same temple at sunset behind the contact form.
// Everything is built from code (no 3D files): fluted columns, arched openings, pediment, gold details.

const THREE = window.THREE;
const mobile = matchMedia("(max-width: 900px)").matches;

export function webglOK() {
  if (!THREE) return false;
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; }
}

// ---------------- shared helpers ----------------
function makeRenderer(canvas, shadows) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75));
  r.outputEncoding = THREE.sRGBEncoding;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.0;
  r.setClearColor(0x000000, 0);
  if (shadows) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; }
  return r;
}

// a soft sky to reflect in the marble and the gold
function skyEnvironment(renderer, top = [0.55, 0.68, 1], horizon = [0.98, 0.93, 0.86], ground = [0.8, 0.78, 0.82]) {
  const pm = new THREE.PMREMGenerator(renderer);
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 48, 24);
  const p = geo.attributes.position, cols = [];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 50;
    const a = y > 0 ? top : ground, k = Math.min(1, Math.abs(y) * 1.6);
    cols.push(horizon[0] + (a[0] - horizon[0]) * k, horizon[1] + (a[1] - horizon[1]) * k, horizon[2] + (a[2] - horizon[2]) * k);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  // a bright "sun" patch gives the gold a highlight
  const sun = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.4, 4.4) }));
  sun.position.set(-25, 22, 30); scene.add(sun);
  const tex = pm.fromScene(scene, 0.03).texture;
  pm.dispose();
  return tex;
}

// white marble with soft clouding and thin grey veins, drawn on a canvas
function marbleTexture(warm) {
  const size = 1024, c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d");
  g.fillStyle = warm ? "#f4ede2" : "#f3f1ec"; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 500; i++) {
    const x = Math.random() * size, y = Math.random() * size, r = 30 + Math.random() * 140;
    const gr = g.createRadialGradient(x, y, 0, x, y, r), a = Math.random() * 0.04;
    gr.addColorStop(0, `rgba(118,118,134,${a})`); gr.addColorStop(1, "rgba(118,118,134,0)");
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.lineCap = "round"; g.lineJoin = "round";
  for (let v = 0; v < 16; v++) {
    let x = Math.random() * size, y = Math.random() * size, ang = Math.random() * Math.PI * 2;
    g.beginPath(); g.moveTo(x, y);
    const steps = 50 + Math.random() * 90;
    for (let s = 0; s < steps; s++) { ang += (Math.random() - 0.5) * 0.7; x += Math.cos(ang) * 9; y += Math.sin(ang) * 9; g.lineTo(x, y); }
    g.strokeStyle = `rgba(130,130,148,${0.1 + Math.random() * 0.2})`; g.lineWidth = 0.6 + Math.random() * 1.6; g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  return t;
}

function materials(renderer, warm) {
  const map = marbleTexture(warm);
  map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return {
    marble: new THREE.MeshStandardMaterial({ map, color: warm ? 0xe6dccf : 0xdcd8d0, roughness: 0.42, metalness: 0, envMapIntensity: 0.32 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xcf9a34, metalness: 1, roughness: 0.28, envMapIntensity: 1.15 }),
  };
}

function scaleUV(geo, k) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * k);
  return geo;
}

function shadowy(obj) { obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return obj; }

// a Doric column: plinth, torus base, fluted shaft with a little entasis, echinus and abacus
function column(mat, h, r) {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(scaleUV(new THREE.BoxGeometry(r * 2.7, r * 0.45, r * 2.7), 0.6), mat);
  plinth.position.y = r * 0.225; g.add(plinth);
  const torus = new THREE.Mesh(new THREE.TorusGeometry(r * 1.06, r * 0.16, 12, 48), mat);
  torus.rotation.x = Math.PI / 2; torus.position.y = r * 0.6; g.add(torus);
  const shaftH = h - r * 0.75 - r * 0.85;
  const geo = new THREE.CylinderGeometry(r * 0.86, r, shaftH, 160, 16, true);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const a = Math.atan2(v.z, v.x), rr = Math.hypot(v.x, v.z);
    const flute = 1 - 0.055 * Math.pow(Math.max(0, Math.cos(a * 20)), 0.7);
    pos.setXYZ(i, Math.cos(a) * rr * flute, v.y, Math.sin(a) * rr * flute);
  }
  geo.computeVertexNormals();
  const shaft = new THREE.Mesh(geo, mat); shaft.position.y = r * 0.75 + shaftH / 2; g.add(shaft);
  const echinus = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(r * 0.86, 0), new THREE.Vector2(r * 0.9, r * 0.08), new THREE.Vector2(r * 1.12, r * 0.3), new THREE.Vector2(r * 1.3, r * 0.45)], 64), mat);
  echinus.position.y = h - r * 0.85; g.add(echinus);
  const abacus = new THREE.Mesh(scaleUV(new THREE.BoxGeometry(r * 2.8, r * 0.4, r * 2.8), 0.6), mat);
  abacus.position.y = h - r * 0.2; g.add(abacus);
  return g;
}

// the temple: steps, a marble wall with three arched openings, archivolts, gold keystones,
// four columns, entablature, pediment with a gold sun of Apollo, and the painting inside the arches
function temple(mats, paintingTex) {
  const T = new THREE.Group();
  const { marble, gold } = mats;
  const W = 13, H = 7.2, D = 1.2;
  const arches = [{ x: 0, w: 3.6, h: 5.7 }, { x: -4.3, w: 2.4, h: 4.3 }, { x: 4.3, w: 2.4, h: 4.3 }];
  // steps
  [[15.6, 5, -0.75], [15, 4.4, -0.45], [14.4, 3.8, -0.15]].forEach(([w, d, y]) => {
    const s = new THREE.Mesh(scaleUV(new THREE.BoxGeometry(w, 0.3, d), 0.12), marble);
    s.position.set(0, y, 0.5); T.add(s);
  });
  // wall with arched openings
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2, -0.3); shape.lineTo(W / 2, -0.3); shape.lineTo(W / 2, H); shape.lineTo(-W / 2, H); shape.closePath();
  for (const a of arches) {
    const r = a.w / 2, hole = new THREE.Path();
    hole.moveTo(a.x - r, -0.2); hole.lineTo(a.x + r, -0.2); hole.lineTo(a.x + r, a.h - r);
    hole.absarc(a.x, a.h - r, r, 0, Math.PI, false); hole.lineTo(a.x - r, -0.2);
    shape.holes.push(hole);
  }
  const wallGeo = new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: false, curveSegments: 48 });
  wallGeo.translate(0, 0, -D / 2); scaleUV(wallGeo, 0.11);
  T.add(new THREE.Mesh(wallGeo, marble));
  // archivolts and keystones
  for (const a of arches) {
    const r = a.w / 2;
    const av = new THREE.Mesh(new THREE.TorusGeometry(r + 0.13, 0.12, 12, 64, Math.PI), marble);
    av.position.set(a.x, a.h - r, D / 2 + 0.04); T.add(av);
    const ks = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.3), gold);
    ks.position.set(a.x, a.h + 0.12, D / 2 + 0.1); T.add(ks);
    // impost mouldings where the arch springs
    [-1, 1].forEach((s) => { const im = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.22), marble); im.position.set(a.x + s * (r + 0.1), a.h - r, D / 2 + 0.08); T.add(im); });
  }
  // columns in front of the piers
  [-6.0, -2.45, 2.45, 6.0].forEach((x) => { const c = column(marble, H, 0.3); c.position.set(x, 0, D / 2 + 0.38); T.add(c); });
  // entablature
  const arch = new THREE.Mesh(scaleUV(new THREE.BoxGeometry(14, 0.55, D + 1.0), 0.12), marble); arch.position.set(0, H + 0.275, 0.3); T.add(arch);
  const frieze = new THREE.Mesh(scaleUV(new THREE.BoxGeometry(13.8, 0.62, D + 0.9), 0.12), marble); frieze.position.set(0, H + 0.86, 0.3); T.add(frieze);
  // triglyphs on the frieze
  for (let i = -6; i <= 6; i++) { const tg = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.52, 0.06), marble); tg.position.set(i * 1.05, H + 0.86, 0.3 + (D + 0.9) / 2 + 0.03); T.add(tg); }
  const cornice = new THREE.Mesh(scaleUV(new THREE.BoxGeometry(14.6, 0.3, D + 1.4), 0.12), marble); cornice.position.set(0, H + 1.32, 0.3); T.add(cornice);
  // a thin gold line under the cornice
  const line = new THREE.Mesh(new THREE.BoxGeometry(14.62, 0.05, D + 1.42), gold); line.position.set(0, H + 1.16, 0.3); T.add(line);
  // pediment
  const tri = new THREE.Shape(); tri.moveTo(-7.3, 0); tri.lineTo(7.3, 0); tri.lineTo(0, 2.2); tri.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(tri, { depth: D + 0.8, bevelEnabled: false }); pedGeo.translate(0, 0, -(D + 0.8) / 2); scaleUV(pedGeo, 0.11);
  const ped = new THREE.Mesh(pedGeo, marble); ped.position.set(0, H + 1.47, 0.3); T.add(ped);
  // raking cornices
  const slope = Math.atan2(2.2, 7.3), len = Math.hypot(7.3, 2.2);
  [-1, 1].forEach((s) => {
    const rc = new THREE.Mesh(scaleUV(new THREE.BoxGeometry(len + 0.3, 0.26, D + 1.3), 0.12), marble);
    rc.position.set(s * 3.65, H + 1.47 + 1.1 + 0.12, 0.3); rc.rotation.z = -s * slope; T.add(rc);
  });
  // gold sun of Apollo in the pediment
  const front = 0.3 + (D + 0.8) / 2 + 0.06;
  const sun = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 48), gold); sun.rotation.x = Math.PI / 2; sun.position.set(0, H + 2.15, front); T.add(sun);
  for (let i = 0; i < 16; i++) {
    const ray = new THREE.Mesh(new THREE.BoxGeometry(0.06, i % 2 ? 0.34 : 0.5, 0.05), gold);
    const a = (i / 16) * Math.PI * 2, rr = i % 2 ? 0.66 : 0.74;
    ray.position.set(Math.sin(a) * rr, H + 2.15 + Math.cos(a) * rr, front); ray.rotation.z = -a; T.add(ray);
  }
  // acroteria: small gold palmettes on the roof corners and top
  [[-7.2, H + 1.62], [7.2, H + 1.62], [0, H + 3.8]].forEach(([x, y]) => { const ac = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 24), gold); ac.position.set(x, y, 0.3); T.add(ac); });
  shadowy(T);
  // the painting seen through the arches: the heavens behind the portal
  if (paintingTex) {
    const pw = 12.4, ph = 6.2;
    const img = paintingTex.image, ia = img ? img.width / img.height : 1.6, pa = pw / ph;
    if (pa > ia) { paintingTex.repeat.set(1, ia / pa); paintingTex.offset.set(0, (1 - ia / pa) / 2); } else { paintingTex.repeat.set(pa / ia, 1); paintingTex.offset.set((1 - pa / ia) / 2, 0); }
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: paintingTex, toneMapped: false }));
    pm.position.set(0, 2.9, -D / 2 - 0.04); T.add(pm);
    // a warm light glows out of the portal
    const glow = new THREE.PointLight(0xffd9a0, 0.9, 14, 2); glow.position.set(0, 2.6, 0.6); T.add(glow);
  }
  return T;
}

function loadTexture(url, cb) {
  const t = new THREE.TextureLoader().load(url, cb);
  t.encoding = THREE.sRGBEncoding;
  return t;
}

// cartoon clouds as sprites; mipmaps + anisotropy keep them crisp at any distance
function cloudSprites(renderer, list, tint) {
  const tex = ["/assets/art/cloud-1.webp?v=6", "/assets/art/cloud-2.webp?v=6", "/assets/art/cloud-3.webp?v=6"].map((u) => {
    const t = loadTexture(u); t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
  });
  const aspect = [1977 / 666, 1727 / 644, 2006 / 721];
  return list.map(([x, y, z, w, k, flip]) => {
    const m = new THREE.SpriteMaterial({ map: tex[k], color: tint ? tint.clone() : new THREE.Color(1, 1, 1), transparent: true, depthWrite: false, fog: false, toneMapped: false });
    const s = new THREE.Sprite(m);
    s.scale.set(w * (flip ? -1 : 1), w / aspect[k], 1);
    s.position.set(x, y, z);
    s.userData = { x, y, z, base: m.color.clone(), drift: (Math.random() - 0.5) * 0.25 };
    return s;
  });
}

// a jagged lightning bolt drawn on a canvas (redrawn for every strike)
function boltCanvas() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 1024;
  const g = c.getContext("2d");
  function draw() {
    g.clearRect(0, 0, 256, 1024);
    const pts = [[128, 0]];
    let x = 128;
    for (let y = 40; y <= 1024; y += 40) { x += (Math.random() - 0.5) * 70; x = Math.max(30, Math.min(226, x)); pts.push([x, y]); }
    const stroke = (w, col, blur) => { g.save(); g.shadowColor = "rgba(170,200,255,1)"; g.shadowBlur = blur; g.strokeStyle = col; g.lineWidth = w; g.lineJoin = "round"; g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke(); g.restore(); };
    stroke(22, "rgba(150,185,255,.4)", 44); stroke(8, "rgba(205,225,255,.95)", 20); stroke(3.2, "#ffffff", 5);
    // a couple of branches
    for (let b = 0; b < 3; b++) {
      const i = 4 + Math.floor(Math.random() * (pts.length - 8)); let [bx, by] = pts[i];
      g.save(); g.strokeStyle = "rgba(220,235,255,.85)"; g.shadowColor = "rgba(170,200,255,1)"; g.shadowBlur = 10; g.lineWidth = 1.6; g.beginPath(); g.moveTo(bx, by);
      const dir = Math.random() < 0.5 ? -1 : 1;
      for (let s = 0; s < 6; s++) { bx += dir * (8 + Math.random() * 18); by += 20 + Math.random() * 20; g.lineTo(bx, by); }
      g.stroke(); g.restore();
    }
  }
  draw();
  return { canvas: c, draw };
}

function sizer(renderer, camera, canvas) {
  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  fit();
  addEventListener("resize", () => { clearTimeout(fit.t); fit.t = setTimeout(fit, 150); });
  return fit;
}

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.max(0, Math.min(1, t));

// ================= Hero: the temple on the clouds =================
export function heroScene(canvas, { onFlash } = {}) {
  const renderer = makeRenderer(canvas, true);
  const scene = new THREE.Scene();
  scene.environment = skyEnvironment(renderer);
  scene.fog = new THREE.Fog(0xb9cdf6, 40, 120);
  const camera = new THREE.PerspectiveCamera(mobile ? 46 : 34, 1, 0.1, 300);
  const fit = sizer(renderer, camera, canvas);
  const mats = materials(renderer, false);

  scene.add(new THREE.HemisphereLight(0xb8ccff, 0x6f655e, 0.32));
  const sun = new THREE.DirectionalLight(0xfff0d8, 3.4);
  sun.position.set(-16, 20, 14); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 14, bottom: -4, near: 1, far: 70 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xb8ccff, 0.35); fill.position.set(16, 8, 10); scene.add(fill);
  const flash = new THREE.PointLight(0xcfe0ff, 0, 60, 1.6); scene.add(flash);

  const painting = loadTexture(mobile ? "/assets/art/hero-m720.webp" : "/assets/art/hero-1600.webp", () => { built.needsShadow = true; });
  const T = temple(mats, painting);
  scene.add(T);
  const built = { needsShadow: true };

  // clouds: a ring around the temple's foot, a few high ones, and a deep layer we dive into
  const ring = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, r = 9 + Math.random() * 6;
    ring.push([Math.cos(a) * r * 1.4, -1.2 + Math.random() * 1.4, Math.sin(a) * r * 0.7 + 2, 9 + Math.random() * 7, i % 3, i % 2]);
  }
  const front = [[-9, -0.4, 10, 12, 0, 0], [9, -0.6, 11, 13, 2, 1], [0, -1.6, 14, 16, 1, 0], [-15, 1.5, 4, 10, 1, 1], [15, 2.2, 3, 10, 0, 0]];
  const high = [[-16, 12, -14, 12, 2, 0], [14, 14, -18, 14, 0, 1], [-4, 16, -30, 16, 1, 0], [20, 6, -6, 9, 1, 0], [-22, 7, -8, 10, 0, 1]];
  const deep = [];
  for (let i = 0; i < 26; i++) deep.push([(Math.random() - 0.5) * 30, -3 - Math.random() * 9, 14 - Math.random() * 26, 8 + Math.random() * 9, i % 3, i % 2]);
  const clouds = cloudSprites(renderer, [...ring, ...front, ...high, ...deep]);
  clouds.forEach((c) => scene.add(c));

  // lightning
  const bolt = boltCanvas();
  const boltTex = new THREE.CanvasTexture(bolt.canvas);
  const boltMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 22), new THREE.MeshBasicMaterial({ map: boltTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  scene.add(boltMesh);

  // camera path, driven by scroll progress p (0..1)
  const P = mobile
    ? { start: [-6, 8.5, 49], target0: [0, 10, 0], near: [-2, 3.4, 18], target1: [0, 3.6, 0], dive: [0, -5.5, 8], target2: [0, -11, -8] }
    : { start: [-11, 8, 40], target0: [0, 10.6, 0], near: [-3, 3.2, 12.5], target1: [0, 3.4, 0], dive: [0, -5, 6], target2: [0, -10, -7] };
  const cam = new THREE.Vector3(), tgt = new THREE.Vector3();
  let p = 0, intro = 0, mx = 0, my = 0, smx = 0, smy = 0, raf = 0, on = false, lastP = 0, flashT = -1, nextAmbient = 0;
  function place(t) {
    const a = ease(clamp01(t / 0.38)), b = ease(clamp01((t - 0.38) / 0.4));
    const L = (k) => (b > 0 ? lerp(lerp(P.start[k], P.near[k], a), P.dive[k], b) : lerp(P.start[k], P.near[k], a));
    const LT = (k) => (b > 0 ? lerp(lerp(P.target0[k], P.target1[k], a), P.target2[k], b) : lerp(P.target0[k], P.target1[k], a));
    // during the intro the camera eases in from a little higher and further away
    const io = 1 - ease(intro);
    cam.set(L(0) + smx * 0.8, L(1) + io * 3 + smy * 0.5, L(2) + io * 8);
    tgt.set(LT(0) + smx * 0.3, LT(1) + io * 1.5, LT(2));
    camera.position.copy(cam); camera.lookAt(tgt);
  }
  function strike(where) {
    bolt.draw(); boltTex.needsUpdate = true;
    const side = Math.random() < 0.5 ? -1 : 1;
    const pos = where || new THREE.Vector3(side * (6 + Math.random() * 5), 8.5, -3 - Math.random() * 4);
    boltMesh.position.copy(pos); boltMesh.lookAt(camera.position); boltMesh.rotation.z += (Math.random() - 0.5) * 0.3;
    flash.position.set(pos.x, pos.y - 4, pos.z + 3);
    flashT = performance.now();
    if (onFlash) onFlash();
  }
  function flashLevel(now) {
    if (flashT < 0) return 0;
    const t = (now - flashT) / 1000;
    if (t > 0.6) { flashT = -1; return 0; }
    // flicker: bright, dim, bright again, fade
    return t < 0.06 ? 1 : t < 0.12 ? 0.25 : t < 0.2 ? 0.9 : Math.max(0, 1 - (t - 0.2) / 0.4) * 0.8;
  }
  function frame(now) {
    smx += (mx - smx) * 0.05; smy += (my - smy) * 0.05;
    place(p);
    // clouds drift slowly; during the intro the ring parts outwards
    const part = 1 - ease(intro);
    for (const c of clouds) {
      const u = c.userData;
      c.position.x = u.x * (1 - part * 0.65) + Math.sin(now * 0.00005 + u.z) * 0.6; // they start bunched in the middle and part
      c.position.y = u.y + Math.sin(now * 0.0003 + u.x) * 0.08;
    }
    T.position.y = lerp(-2.2, 0, ease(intro));
    const f = flashLevel(now);
    boltMesh.material.opacity = f;
    flash.intensity = f * 6;
    for (const c of clouds) c.material.color.copy(c.userData.base).multiplyScalar(1 + f * 0.7);
    renderer.toneMappingExposure = 1.0 + f * 0.35;
    if (built.needsShadow) { renderer.shadowMap.needsUpdate = true; built.needsShadow = false; }
    renderer.render(scene, camera);
  }
  function loop(now) {
    if (!on) return;
    raf = requestAnimationFrame(loop);
    // a rare distant strike while the visitor looks at the temple
    if (p < 0.05 && intro >= 1 && now > nextAmbient) { if (nextAmbient) strike(); nextAmbient = now + 9000 + Math.random() * 7000; }
    frame(now);
  }
  addEventListener("pointermove", (e) => { mx = (e.clientX / innerWidth - 0.5) * 2; my = -(e.clientY / innerHeight - 0.5) * 2; }, { passive: true });
  return {
    setProgress(v) {
      // strikes when diving into the storm, once per pass in each direction
      if (lastP < 0.36 && v >= 0.36) strike(new THREE.Vector3(-5, 4, 2));
      if (lastP < 0.58 && v >= 0.58) strike(new THREE.Vector3(3, -3, 0));
      lastP = v; p = v;
    },
    setIntro(v) { intro = v; },
    strike: () => strike(),
    start() { if (on) return; on = true; fit(); raf = requestAnimationFrame(loop); },
    stop() { on = false; cancelAnimationFrame(raf); },
  };
}

// ================= Studio: floating marble relics =================
export function relicsScene(canvas) {
  const renderer = makeRenderer(canvas, false);
  const scene = new THREE.Scene();
  scene.environment = skyEnvironment(renderer, [0.35, 0.48, 1], [0.9, 0.86, 0.95], [0.5, 0.45, 0.6]);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 16);
  const fit = sizer(renderer, camera, canvas);
  const { marble, gold } = materials(renderer, false);
  scene.add(new THREE.HemisphereLight(0xbcd0ff, 0x2a3a90, 0.9));
  const key = new THREE.DirectionalLight(0xffe2b8, 1.7); key.position.set(-6, 8, 8); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fb8ff, 1.1); rim.position.set(6, -2, -6); scene.add(rim);

  const items = [];
  const add = (mesh, x, y, z, s, spin) => { const g = new THREE.Group(); g.add(mesh); g.position.set(x, y, z); g.scale.setScalar(s); g.userData = { x, y, z, spin, ph: Math.random() * 6 }; g.rotation.set(Math.random(), Math.random() * 6, Math.random() * 0.4); scene.add(g); items.push(g); };
  // broken column: a fluted drum on a base, tilted
  const col = column(marble, 2.8, 0.42); col.remove(col.children[4], col.children[3]); col.children.forEach((m) => (m.position.y -= 1.4)); // drop the capital
  const brokenTop = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.06, 40), marble); brokenTop.position.y = 1.06; col.add(brokenTop);
  const capital = column(marble, 1.2, 0.42); const cap = new THREE.Group(); capital.children.slice(3).forEach((m) => { const c = m.clone(); c.position.y -= 0.6; cap.add(c); });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.62, 64, 32), marble);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 24, 96), gold);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 16, 72), gold);
  const archShape = new THREE.Shape(); archShape.absarc(0, 0, 0.9, 0, Math.PI, false); archShape.lineTo(-0.6, 0); archShape.absarc(0, 0, 0.6, Math.PI, 0, true); archShape.closePath();
  const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 0.35, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 48 }); archGeo.center();
  const archMesh = new THREE.Mesh(archGeo, marble);
  const ks = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.42), gold); ks.position.y = 0.42; archMesh.add(ks);
  const goldBall = new THREE.Mesh(new THREE.SphereGeometry(0.22, 48, 24), gold);
  const cube = new THREE.Mesh(scaleUV(new THREE.BoxGeometry(0.8, 0.8, 0.8), 0.7), marble);
  const W = mobile ? 0.55 : 1;
  const M = mobile ? 0.6 : 1;
  add(col, -5.8 * W, -0.8, 0, 1 * M, 0.12);
  add(cap, -4.4 * W, 3.0, -2, 0.9 * M, -0.2);
  add(sphere, -7.4 * W, 3.6, -5, 1 * M, 0.1);
  add(ring, -3.9 * W, -3.4, 1, 0.9 * M, 0.35);
  add(archMesh, 4.6 * W, -4.4, -2, 1.1 * M, -0.15);
  add(ring2, 7.2 * W, 4.8, -6, 1 * M, 0.4);
  add(goldBall, -1.8 * W, 5.2, -6, 1 * M, 0);
  add(cube, 8.2 * W, -3.4, -7, 0.9 * M, 0.18);
  let raf = 0, on = false, sp = 0, mx = 0, my = 0, smx = 0, smy = 0;
  addEventListener("pointermove", (e) => { mx = (e.clientX / innerWidth - 0.5) * 2; my = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });
  function loop(now) {
    if (!on) return;
    raf = requestAnimationFrame(loop);
    const t = now * 0.001;
    smx += (mx - smx) * 0.04; smy += (my - smy) * 0.04;
    for (const g of items) {
      const u = g.userData;
      g.rotation.y += u.spin * 0.006; g.rotation.x += u.spin * 0.002;
      g.position.y = u.y + Math.sin(t * 0.6 + u.ph) * 0.18 + (sp - 0.5) * (2 + u.z * -0.25);
      g.position.x = u.x + smx * (0.3 - u.z * 0.06);
    }
    camera.position.x = smx * 0.6; camera.position.y = -smy * 0.4; camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  return {
    setScroll(v) { sp = v; },
    start() { if (on) return; on = true; fit(); raf = requestAnimationFrame(loop); },
    stop() { on = false; cancelAnimationFrame(raf); },
  };
}

// ================= Contact: a colonnade at sunset =================
// two rows of columns run towards the setting sun; the form stands in the middle of the walk
export function sunsetScene(canvas) {
  const renderer = makeRenderer(canvas, true);
  const scene = new THREE.Scene();
  scene.environment = skyEnvironment(renderer, [0.36, 0.38, 0.8], [1, 0.7, 0.5], [0.5, 0.38, 0.45]);
  scene.fog = new THREE.Fog(0xe9a684, 30, 95);
  const camera = new THREE.PerspectiveCamera(mobile ? 58 : 44, 1, 0.1, 300);
  const fit = sizer(renderer, camera, canvas);
  const { marble, gold } = materials(renderer, true);
  scene.add(new THREE.HemisphereLight(0xffc8a0, 0x4b3c74, 0.45));
  // the low sun at the far end throws long shadows towards us
  const sun = new THREE.DirectionalLight(0xffa860, 3.2); sun.position.set(-6, 9, -70); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 20, far: 130 });
  sun.target.position.set(0, 0, -10); scene.add(sun, sun.target);
  const front = new THREE.DirectionalLight(0xffd8b8, 0.35); front.position.set(6, 8, 20); scene.add(front);
  const walk = new THREE.Group();
  const N = 7, gap = 7, X = 6.2, Hc = 9;
  for (let i = 0; i < N; i++) {
    [-1, 1].forEach((s) => { const c = column(marble, Hc, 0.5); c.position.set(s * X, 0, -i * gap); walk.add(c); });
  }
  const len = (N - 1) * gap + 2;
  [-1, 1].forEach((s) => {
    const beam = new THREE.Mesh(scaleUV(new THREE.BoxGeometry(1.7, 0.9, len), 0.12), marble); beam.position.set(s * X, Hc + 0.45, -(N - 1) * gap / 2); walk.add(beam);
    const cor = new THREE.Mesh(scaleUV(new THREE.BoxGeometry(2.1, 0.3, len + 0.6), 0.12), marble); cor.position.set(s * X, Hc + 1.05, -(N - 1) * gap / 2); walk.add(cor);
    const line = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.06, len + 0.62), gold); line.position.set(s * X, Hc + 0.88, -(N - 1) * gap / 2); walk.add(line);
  });
  // cross beams every other bay
  for (let i = 0; i < N; i += 2) { const cb = new THREE.Mesh(scaleUV(new THREE.BoxGeometry(X * 2 + 1.7, 0.6, 0.9), 0.12), marble); cb.position.set(0, Hc + 0.6, -i * gap); walk.add(cb); }
  // marble floor slabs
  const floorGeo = scaleUV(new THREE.BoxGeometry(X * 2 + 6, 0.4, len + 10), 0.08);
  const floor = new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial({ map: marble.map, color: 0xcdbfb3, roughness: 0.22, metalness: 0, envMapIntensity: 0.6 }));
  floor.position.set(0, -0.2, -(N - 1) * gap / 2); walk.add(floor);
  // the steps down to the sea of clouds at the far end
  for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(scaleUV(new THREE.BoxGeometry(X * 2 + 6 - i * 0.01, 0.3, 1.2), 0.12), marble); st.position.set(0, -0.55 - i * 0.3, -len - 3.5 - i * 1.2); walk.add(st); }
  shadowy(walk);
  scene.add(walk);
  // sun disc and clouds beyond the colonnade
  const disc = new THREE.Mesh(new THREE.CircleGeometry(7, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.15, 0.75), toneMapped: false, fog: false, transparent: true, opacity: 0.95 }));
  disc.position.set(-3, 6, -120); scene.add(disc);
  const clouds = cloudSprites(renderer, [[-30, 0, -95, 34, 0, 0], [26, -2, -100, 36, 2, 1], [0, -6, -85, 44, 1, 0], [-50, 6, -110, 30, 1, 1], [50, 3, -112, 32, 0, 0], [-14, -8, -70, 26, 2, 1], [16, -9, -68, 26, 0, 0]], new THREE.Color(1, 0.8, 0.68));
  clouds.forEach((c) => scene.add(c));
  let raf = 0, on = false, sp = 0, shadowDone = false, mx = 0, smx = 0;
  addEventListener("pointermove", (e) => { mx = (e.clientX / innerWidth - 0.5) * 2; }, { passive: true });
  function loop(now) {
    if (!on) return;
    raf = requestAnimationFrame(loop);
    smx += (mx - smx) * 0.04;
    // we walk slowly down the colonnade as the page scrolls
    camera.position.set(smx * 0.9 + Math.sin(now * 0.00012) * 0.4, 3.4, 16 - sp * 14);
    camera.lookAt(smx * 0.4, 5.2, -60);
    for (const c of clouds) c.position.x = c.userData.x + Math.sin(now * 0.00006 + c.userData.z) * 1.5;
    if (!shadowDone) { renderer.shadowMap.needsUpdate = true; shadowDone = true; }
    renderer.render(scene, camera);
  }
  return {
    setScroll(v) { sp = v; },
    start() { if (on) return; on = true; fit(); shadowDone = false; raf = requestAnimationFrame(loop); },
    stop() { on = false; cancelAnimationFrame(raf); },
  };
}
