/* The opening intro (a holographic pack you swipe open, a dive through the foil, a big bang that reveals the page).
   Taken from the waitlist so the shop can open with it. Usage: DropIntro.play({ logo, store, th, track, done, prize }).
   prize (optional): { target() → element the won gift flies into (the bag), claim(quiet) → called once the visitor takes it }.
   When given, a case-opening reel rises out of the big bang and lands on the welcome gift (free delivery on the first order). */
(function(){
"use strict";
let O = {};
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const store = { get(k){ try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const th = (k, v) => O.th ? O.th(k, v) : k;
const Track = { once(type){ try { O.track && O.track(type); } catch {} } };
const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };
const TILT = { x: 0, y: 0, mouse: false };
const Tilt = { enable(){} };
const intro = { el: null, cv: null, ctx: null };
let STORE_NAME = "", LOGO = "";
/* ---------- smoke intro: domain-warped noise shader with a burning, iridescent dissolve ---------- */
let introDone = false;
const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 r, m; uniform float t, a, ms, tl, amp, tx, sep, pf, k;
float h(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1.0,0.0)), f.x), mix(h(i+vec2(0.0,1.0)), h(i+vec2(1.0,1.0)), f.x), f.y); }
float fbm(vec2 x){ float v = 0.0, s = 0.5; mat2 mm = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++){ v += s*n(x); x = mm*x; s *= 0.5; } return v; }
float jag(float x){ return 0.5*sin(x*37.0+1.3) + 0.3*sin(x*91.0+4.1) + 0.15*sin(x*203.0+2.2) + 0.05*sin(x*411.0+0.7); }
void main(){
  float sx = gl_FragCoord.x / r.x;
  float ly = tl - jag(sx) * amp;                     // tear line (GL pixels, y up)
  float y = gl_FragCoord.y, srcY = y, alpha = 1.0, edge = 1e4;
  if (sep > 0.0) {
    if (y >= ly + sep) { srcY = y - sep; edge = y - (ly + sep); }
    else if (y <= ly - sep) { srcY = y + sep; edge = (ly - sep) - y; }
    else alpha = 0.0;
  }
  vec2 uv = (vec2(gl_FragCoord.x, srcY) - 0.5*r) / min(r.x, r.y);
  float rad = length(uv);
  vec2 dir = rad > 0.0001 ? uv/rad : vec2(0.0);
  vec2 w = uv;
  vec2 dm = w - m; float fall = exp(-dot(dm, dm) * 7.0) * ms;
  w += vec2(-dm.y, dm.x) * fall * 0.9;               // finger stirs the smoke
  float T = t*0.6;
  vec2 q  = vec2(fbm(w*1.8 + vec2(0.0, T*0.25)), fbm(w*1.8 + vec2(5.2, 1.3) - T*0.2));
  vec2 rr = vec2(fbm(w*1.8 + 3.5*q + vec2(1.7, 9.2) + T*0.35), fbm(w*1.8 + 3.5*q + vec2(8.3, 2.8) - T*0.3));
  float d = fbm(w*1.8 + 3.5*rr + vec2(0.0, -T*0.4));
  float d2 = fbm(w*0.85 + 2.0*q + vec2(T*0.12, -T*0.08));
  d = mix(d, d2, 0.32);
  float dens = smoothstep(0.22, 0.88, d);
  vec3 holo = 0.5 + 0.5*cos(6.2832*(d*1.2 + length(rr)*0.6 + t*0.04 + vec3(0.0, 0.33, 0.67)));
  holo = mix(holo, vec3(1.0), 0.55);
  vec3 col = mix(vec3(0.02, 0.02, 0.028), vec3(0.6, 0.6, 0.66), dens*dens);
  col += holo * pow(dens, 3.0) * 0.32;
  col *= a;
  float glow = exp(-rad*rad*4.5) * (0.4 + 0.12*sin(t*2.2)) * a;
  col += glow * mix(vec3(1.0, 0.9, 0.72), holo, 0.5) * (0.6 + dens);
  float shafts = n(dir*3.0 + vec2(t*0.18, 0.0)) * n(dir*7.0 + vec2(5.0, -t*0.14));
  shafts = pow(shafts, 1.4) * exp(-rad*1.5);
  col += shafts * mix(vec3(1.0, 0.92, 0.76), holo, 0.4) * (0.35 + dens) * 0.9 * a;
  col *= 1.0 - 0.38*rad;
  vec3 warm = vec3(1.0, 0.93, 0.8);
  float dist = abs(y - ly);
  // perforation, before the tear reaches it
  float untorn = step(tx, sx);
  float dash = step(0.45, fract(gl_FragCoord.x / (11.0*k)));
  col += warm * dash * exp(-dist*dist / (1.6*k*k)) * pf * untorn * 0.9;
  // the tear: glowing crack behind the head, a white-hot head with sparks
  if (sep <= 0.0 && tx > 0.0) {
    float torn = 1.0 - untorn;
    col += mix(warm, holo, 0.35) * exp(-dist*dist / (4.0*k*k)) * torn * 2.2;
    col += mix(warm, holo, 0.5) * exp(-dist*dist / (90.0*k*k)) * torn * 0.45;
    float hx = (sx - tx) * r.x;
    col += vec3(1.0) * exp(-(hx*hx + dist*dist) / (90.0*k*k)) * step(tx, 0.999) * 2.2;
  }
  // torn paper edges once the halves part
  if (sep > 0.0 && alpha > 0.0) {
    float fib = n(vec2(gl_FragCoord.x * 0.6 / k, srcY * 0.02));
    float e1 = 1.0 - smoothstep(0.0, (1.5 + 2.5*fib) * k, edge);
    col = mix(col, mix(warm, holo, 0.4) * 1.2, e1);
    col *= 1.0 - 0.45 * exp(-edge / (14.0*k)) * (1.0 - e1);       // shadow just inside the rip
    col += mix(warm, holo, 0.6) * exp(-edge / (6.0*k)) * 0.35;
  }
  col += (h(gl_FragCoord.xy + t) - 0.5) * 0.05;     // film grain
  gl_FragColor = vec4(col*alpha, alpha);
}`;
function makeGL(cv){
  const gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
  const vs = sh(gl.VERTEX_SHADER, "attribute vec2 v;void main(){gl_Position=vec4(v,0.,1.);}"), fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "v"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = k => gl.getUniformLocation(pr, k);
  return { gl, ur: u("r"), ut: u("t"), ua: u("a"), um: u("m"), ums: u("ms"), utl: u("tl"), uamp: u("amp"), utx: u("tx"), usep: u("sep"), upf: u("pf"), uk: u("k") };
}
/* logo as particles: sample the wordmark, fly in as glowing dust, resolve into crisp type, burst as light streaks */
const PCOLS = ["#F3F1EC","#FFB3D9","#FFE7A3","#B8FFD9","#A8DCFF","#D4B8FF"];
function glowSprite(col){
  const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d");
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "#fff"); g.addColorStop(.18, col); g.addColorStop(.45, col + "66"); g.addColorStop(1, col + "00");
  x.fillStyle = g; x.fillRect(0, 0, 32, 32); return c;
}
/* intro: the logo forms in the smoke, the visitor tears the drop open along a perforation */
const jagCss = x => 0.5*Math.sin(x*37+1.3) + 0.3*Math.sin(x*91+4.1) + 0.15*Math.sin(x*203+2.2) + 0.05*Math.sin(x*411+0.7);
function startIntro(){
  if (reduce) { finishIntro(); return; }
  const seen = false;
  document.documentElement.classList.add("booting");
    const el = document.createElement("div"); el.id = "intro";
  el.innerHTML = `<canvas></canvas><canvas class="pts"></canvas><div class="flash"></div>
    <div class="pk-wrap"><div class="pk" id="pk">
      <div class="pk-shadow"></div>
      <div class="pk-ring"></div>
      <div class="pk-beams"></div><div class="pk-glow"></div>
      <div class="pk-light"></div>
      <div class="pk-body"><canvas class="pk-gl"></canvas><div class="pk-pillow"></div><div class="pk-crinkle b"></div><div class="pk-spec"></div><div class="pk-shade"></div><div class="pk-glint"></div>
        <div class="pk-print"><small class="pk-k1">${th("shop.intro.kicker", { store: STORE_NAME })}</small><span class="pk-logo">${esc(LOGO)}</span><span class="pk-rule"></span><span class="pk-gift">${th("shop.intro.gift", { store: STORE_NAME })}</span><small class="pk-no">${th("shop.intro.no")}</small></div>
        <div class="pk-perf"></div>
      </div>
      <div class="pk-guide"></div>
      <div class="pk-sb"><canvas class="pk-cb"></canvas><div class="pk-crinkle"></div><div class="pk-shade"></div><div class="pk-strip-print"><span>${th("shop.intro.tear")}</span><span>${esc(STORE_NAME)}</span></div></div>
      <div class="pk-sa"><canvas class="pk-ca"></canvas><div class="pk-crinkle"></div><div class="pk-shade"></div><div class="pk-strip-print"><span>${th("shop.intro.tear")}</span><span>${esc(STORE_NAME)}</span></div></div>
    </div></div>
    <small class="intro-sub intro-chrome" id="intro-sub">${th("shop.intro.sub", { store: STORE_NAME })}</small>
    <div class="tear-hint" id="tear-hint"><svg viewBox="0 0 24 24"><circle cx="6" cy="7" r="3"/><circle cx="6" cy="17" r="3"/><path d="M8.6 8.6 20 18M8.6 15.4 20 6"/></svg><span>${th("shop.intro.swipe")}</span><i></i></div>
    <span class="intro-skip intro-chrome">${th("shop.intro.skip")}</span>
    <div class="intro-meta intro-chrome"><div><span>${th("shop.intro.unsealing", { store: STORE_NAME })}</span><span id="intro-pct">000</span></div><div class="track"><i></i></div></div>`;
  document.body.appendChild(el);
  Track.once("intro_shown");
  intro.el = el; intro.cv = el.querySelector("canvas");
  const pc = el.querySelector(".pts"), px = pc.getContext("2d");
  const pk = el.querySelector("#pk"), wrapEl = el.querySelector(".pk-wrap");
  const body = pk.querySelector(".pk-body"), sa = pk.querySelector(".pk-sa"), sb = pk.querySelector(".pk-sb");
  const glC = pk.querySelector(".pk-gl"), cA = pk.querySelector(".pk-ca"), cB = pk.querySelector(".pk-cb");
  const hintEl = el.querySelector("#tear-hint"), sub = el.querySelector("#intro-sub");
  const pctEl = el.querySelector("#intro-pct"), meta = el.querySelector(".intro-meta");
  const R = makeGL(intro.cv);
  const kP = Math.min(devicePixelRatio || 1, 1.5);
  const AUTO = seen ? 600 : 1500, TEAR_AUTO = 560;

  // ---------- pack geometry ----------
  let W, H, SH, CW, CH, kH = Math.min(devicePixelRatio || 1, 1.5);
  const tooth = 7, depth = 4.5;
  function crimp(y0, down, x0 = 0, x1 = W){            // zigzag edge points from x0 to x1
    const pts = []; for (let x = x0; x <= x1 + .1; x += tooth / 2) pts.push([x, y0 + (Math.round(x / (tooth / 2)) % 2 ? (down ? depth : -depth) : 0)]);
    return pts;
  }
  const jagY = x => SH + jagCss(x / W) * 4;
  function poly(pts){ return "polygon(" + pts.map(p => p[0].toFixed(1) + "px " + p[1].toFixed(1) + "px").join(",") + ")"; }
  function layout(){
    W = Math.round(Math.min(innerWidth * .62, 290, innerHeight * .44)); H = Math.round(W * 1.46); SH = Math.round(H * .13);
    Object.assign(pk.style, { width: W + "px", height: H + "px" });
    const print = pk.querySelector(".pk-print");
    Object.assign(print.style, { paddingTop: (SH + H * .07) + "px", gap: (H * .028) + "px" });
    const lg = print.querySelector(".pk-logo"); let fs = W * .27; lg.style.fontSize = fs + "px"; lg.style.whiteSpace = "nowrap";
    const fit = () => { fs = W * .27; lg.style.fontSize = fs + "px"; const w = lg.scrollWidth; if (w > W * .84) lg.style.fontSize = (fs * W * .84 / w) + "px"; };
    fit(); (document.fonts && document.fonts.ready || Promise.resolve()).then(fit);
    print.querySelectorAll("small").forEach(n => n.style.fontSize = Math.max(8, W * .034) + "px");
    print.querySelector(".pk-gift").style.fontSize = Math.max(11, W * .055) + "px";
    print.querySelector(".pk-no").style.marginTop = (H * .2) + "px";
    pk.querySelector(".pk-perf").style.top = SH + "px";
    pk.querySelectorAll(".pk-strip-print").forEach(n => n.style.height = SH + "px");
    const sh = pk.querySelector(".pk-shadow"); sh.style.top = (H + 18) + "px";
    pk.querySelector(".pk-beams").style.bottom = (H - SH) + "px";
    const gw = pk.querySelector(".pk-glow"); gw.style.top = (SH - 30) + "px";
    pk.querySelector(".pk-light").style.top = (SH - 60) + "px";
    const g = pk.querySelector(".pk-guide"); g.style.top = SH + "px"; g.style.setProperty("--gw", (W * .92) + "px");
    CW = W * .72; CH = CW * 1.375;
    pk.querySelectorAll(".pk-card").forEach(c => {
      Object.assign(c.style, { width: CW + "px", height: CH + "px", left: (W - CW) / 2 + "px", top: (SH + 6) + "px" });
      c.querySelector("small").style.fontSize = Math.max(7, CW * .045) + "px";
      c.querySelector(".big").style.fontSize = (c.classList.contains("c2") ? CW * .62 : CW * .36) + "px";
      c.querySelector("b").style.fontSize = Math.max(10, CW * .075) + "px";
    });
    [glC].forEach(c => { c.width = Math.round(W * kH); c.height = Math.round(H * kH); });
    [cA, cB].forEach(c => { c.width = Math.round(W * kH); c.height = Math.round(SH * kH); c.style.height = SH + "px"; });
    sa.style.height = sb.style.height = SH + "px";
    sub.style.top = (innerHeight / 2 - H / 2 - 52) + "px";
    hintEl.style.top = (innerHeight / 2 + H / 2 + 46) + "px";
    clipFor(0);
  }
  // body: crimped bottom, top edge = perforation (straight) where untorn, rip where torn
  // strip A: the torn part (lifts away), strip B: the part still attached
  function clipFor(t){
    const tx = t * W;
    const ripPts = []; for (let x = 0; x <= tx + .1; x += 3) ripPts.push([x, jagY(x)]);
    const bodyTop = [...ripPts, [tx, SH], [W, SH]];
    const bottom = crimp(H, false).reverse().map(([x, y]) => [x, y - depth]);
    body.style.clipPath = poly([[0, SH], ...bodyTop, ...bottom]);
    const top = crimp(depth, false);
    sb.style.clipPath = poly([...top.filter(p => p[0] >= tx - .1), [W, SH], [Math.max(tx, 0), SH]]);
    sa.style.clipPath = tx < 1 ? "inset(0 100% 0 0)" : poly([...top.filter(p => p[0] <= tx + .1), ...ripPts.slice().reverse().map(([x, y]) => [x, Math.min(y, SH + 6)])]);
  }
  layout(); addEventListener("resize", layout);

  // ---------- holographic surface ----------
  const HOLO = makeHolo(glC); if (HOLO) HOLO.size(W, H);
  addEventListener("resize", () => { if (HOLO) HOLO.size(W, H); });
  const xA = cA.getContext("2d"), xB = cB.getContext("2d");
  function paintStrips(){
    if (!HOLO) return;
    xA.drawImage(glC, 0, 0, glC.width, cA.height, 0, 0, cA.width, cA.height);
    xB.drawImage(glC, 0, 0, glC.width, cB.height, 0, 0, cB.width, cB.height);
  }

  // ---------- state ----------
  let springBack = false;
  let state = "enter", tReady = 0, tOpen = 0, tx = 0, target = 0, autoRun = false, dragging = false, startX = 0;
  let lastBuzz = 0, lastGrain = 0, wantAuto = false, rx = 0, ry = 0, prx = 0, pry = 0, mu = [9, 9], mStr = 0, lastP = null;
  const t0 = performance.now(), sparks = [];

  // pack flies in from the depth of the smoke
  pk.animate([
    { transform: "translate3d(0,40px,-900px) rotateY(-150deg) rotateX(24deg) scale(.6)", filter: "blur(16px) brightness(.4)", opacity: 0 },
    { transform: "translate3d(0,-10px,40px) rotateY(16deg) rotateX(-4deg) scale(1.04)", filter: "blur(0) brightness(1.2)", opacity: 1, offset: .72 },
    { transform: "translate3d(0,0,0) rotateY(0) rotateX(0) scale(1)", filter: "none", opacity: 1 }
  ], { duration: seen ? 800 : 1350, delay: seen ? 80 : 260, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" }).finished.then(() => {
    pk.classList.add("landed"); if (state === "enter") goReady(performance.now());
    // landing: a soft bounce, the smoke is pushed away, a ring of light
    pk.animate([{ transform: "scale(1,1)" }, { transform: "scale(1.04,.96)" }, { transform: "scale(.99,1.01)" }, { transform: "scale(1,1)" }], { duration: 520, easing: "ease-out", composite: "add" });
    mu = [0, 0]; mStr = 1.4;
    const r = pk.getBoundingClientRect();
    for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, sp = (2 + Math.random() * 6) * kP;
      sparks.push({ x: (r.left + r.width / 2 + Math.cos(a) * r.width * .5) * kP, y: (r.top + r.height / 2 + Math.sin(a) * r.height * .5) * kP, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: 0, m: 34 + Math.random() * 26, c: (Math.random() * PCOLS.length) | 0, s: (1.2 + Math.random() * 2) * kP, g: .04 }); }
  }).catch(() => {});

  function goReady(now){ state = "ready"; tReady = now; el.classList.add("ready"); }
  function startAuto(){ autoRun = true; if (state === "ready") { state = "tearing"; el.classList.add("tearing"); sfx.rip(); } else wantAuto = true; }
  function open(now){
    state = "open"; tOpen = now; clipFor(1);
    Track.once("intro_opened");
    pk.classList.add("burst");
    sa.animate([{ transform: sa.style.transform || "none", opacity: 1 }, { transform: "translate(70px,-190px) rotate(-38deg)", opacity: 0 }], { duration: 750, easing: "cubic-bezier(.3,.6,.4,1)", fill: "forwards" });
    vib([18, 30, 40]); sfx.pop();
    const r = pk.getBoundingClientRect();
    for (let i = 0; i < 80; i++) sparks.push({ x: (r.left + Math.random() * r.width) * kP, y: (r.top + SH) * kP, vx: (Math.random() - .5) * 6 * kP, vy: -(3 + Math.random() * 9) * kP, l: 0, m: 40 + Math.random() * 30, c: (Math.random() * PCOLS.length) | 0, s: (1.6 + Math.random() * 2.6) * kP, g: .12 });
    el.classList.add("opened"); mu = [0, .15]; mStr = 1.4;
    setTimeout(dive, 160);
    setTimeout(() => finishIntro(), 9000);                // safety net: the site always opens
  }
  /* ---------- the dive ---------- */
  const DIVE = 560, TUN = 1500, COLLAPSE = 360, HOLDP = 240, BANG = 1450;
  let diving = false, tun = null, out = null;
  const eOut = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  const eIn = t => Math.pow(Math.min(1, Math.max(0, t)), 2.4);
  const TFRAG = `precision mediump float;
uniform vec2 r; uniform float z, tw, wh, wi, sp, cl, tk;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float pn(vec2 x, float N){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  float a = mod(i.x, N), b = mod(i.x + 1.0, N);
  return mix(mix(h(vec2(a, i.y)), h(vec2(b, i.y)), f.x), mix(h(vec2(a, i.y + 1.0)), h(vec2(b, i.y + 1.0)), f.x), f.y); }
void main(){
  vec2 uv0 = (gl_FragCoord.xy - 0.5*r) / r.y;
  float rc = max(0.004, 1.0 - cl), r0 = length(uv0);
  vec2 uv = uv0 / rc;
  float rr = length(uv) + 0.001;
  float u = atan(uv.y, uv.x) / 6.2832 + 0.5 + tw;
  float zz = 0.3 / rr + z;
  float crk = pn(vec2(u*20.0, zz*1.1), 20.0)*0.55 + pn(vec2(u*48.0 + 3.0, zz*2.6), 48.0)*0.3 + pn(vec2(u*110.0, zz*6.0), 110.0)*0.15;
  float ph = zz*0.35 + crk*1.8 + u*3.0;
  vec3 film = 0.5 + 0.5*cos(6.2832*(ph + vec3(0.0, 0.33, 0.67)));
  float refl = smoothstep(0.36, 0.84, crk);
  vec3 col = vec3(0.03, 0.03, 0.045) + film*refl*1.15 + vec3(1.0, 0.97, 0.92)*pow(refl, 6.0)*0.9;
  float st = pow(pn(vec2(u*120.0, zz*0.35), 120.0), 14.0);
  col += vec3(1.0, 0.95, 0.86) * st * (0.6 + 2.6*sp);
  col += vec3(1.0, 0.92, 0.78) * pow(abs(sin(zz*1.5708)), 90.0) * 0.45;
  col *= 0.35 + 0.65*smoothstep(1.5, 0.3, rr);
  col += vec3(1.0, 0.9, 0.78) * exp(-rr*7.0) * 0.45;
  float core = 0.14 + 2.2*wh*wh;
  col = mix(col, vec3(1.0, 0.988, 0.955), smoothstep(core, core*0.15, rr));
  col += vec3(1.0, 0.9, 0.75) * exp(-rr*rr*18.0) * 0.35;
  col = mix(col, vec3(1.0, 0.988, 0.955), wi);
  float rs = rc * 1.6;
  col *= smoothstep(rs, rs * 0.62, r0);                                       // the universe folds into a point
  col += vec3(1.0, 0.96, 0.9) * smoothstep(0.08, 0.0, abs(r0 - rs * 0.62)) * cl * (1.0 - cl) * 2.5;
  float star = exp(-r0*r0 / (0.00006 + 0.004*rc*rc)) * cl * tk;
  float spikes = (exp(-abs(uv0.y)*260.0) * exp(-abs(uv0.x)*9.0) + exp(-abs(uv0.x)*260.0) * exp(-abs(uv0.y)*9.0)) * cl * cl * tk;
  col += vec3(1.0, 0.97, 0.92) * (star * 2.2 + spikes * 0.9);
  gl_FragColor = vec4(col, 1.0);
}`;
  const BFRAG = `precision mediump float;
uniform vec2 r; uniform float t, R;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a*n(p); p = p*2.03 + 1.7; a *= 0.5; } return s; }
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5*r) / r.y;
  float d = length(uv), ang = atan(uv.y, uv.x) / 6.2832 + 0.5;
  float fade = 1.0 - smoothstep(0.62, 1.0, t);
  // the new universe outside the shock: iridescent nebula and stars streaking away
  vec2 q = uv * (1.5 - 0.45*t);
  float n1 = fbm(q*2.0 + vec2(t*0.5, -t*0.35));
  float n2 = fbm(q*3.6 - n1*1.6 + 4.0);
  vec3 film = 0.5 + 0.5*cos(6.2832*(n2*1.5 + ang + t*0.5 + vec3(0.0, 0.33, 0.67)));
  float hug = exp(-max(0.0, d - R)*2.2);
  vec3 neb = film * pow(n2, 2.6) * (0.12 + 1.5*hug*hug);
  float id = floor(ang*720.0), sv = h(vec2(id, 7.0));
  float line = pow(1.0 - abs(fract(ang*720.0) - 0.5)*2.0, 5.0);
  float streak = step(0.93, sv) * line * exp(-max(0.0, d - R)*(1.5 + sv*5.0)) * (1.2 - t);
  float dust = step(0.995, h(floor(gl_FragCoord.xy / 2.0) + floor(t*6.0))) * 1.2;
  vec3 outside = vec3(0.012, 0.012, 0.025) + neb + vec3(1.0, 0.96, 0.9)*(streak*1.6 + dust*hug);
  // the shockwave itself, with chromatic fringes
  float w = 0.01 + 0.06*t;
  vec3 ringCol = mix(vec3(1.0, 0.98, 0.94), 0.5 + 0.5*cos(6.2832*(ang*2.0 + t + vec3(0.0, 0.33, 0.67))), 0.5);
  vec3 ring = vec3(exp(-pow((d - R - 0.014)/w, 2.0)), exp(-pow((d - R)/w, 2.0)), exp(-pow((d - R + 0.014)/w, 2.0))) * ringCol * 1.7;
  ring += ringCol * exp(-pow((d - R*0.9)/(w*3.0), 2.0)) * 0.35;
  float inside = 1.0 - smoothstep(R - 0.004, R + 0.03, d);
  vec3 spill = ringCol * exp(-max(0.0, R - d)*7.0) * inside * 0.3;
  float flare = exp(-abs(uv.y)*110.0) * exp(-abs(uv.x)*1.1) * exp(-t*4.5) * 1.6;
  vec3 add = ring + spill + vec3(0.7, 0.88, 1.0)*flare + vec3(1.0)*exp(-t*14.0);
  float A = (1.0 - inside) * fade;
  gl_FragColor = vec4(outside*A + add*(0.35 + 0.65*fade), A);
}`;
  function makeBang(){
    if (!gl) return null;
    const mk = (ty, src) => { const o = gl.createShader(ty); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
    const vs = mk(gl.VERTEX_SHADER, "attribute vec2 v;void main(){gl_Position=vec4(v,0.,1.);}"), fs = mk(gl.FRAGMENT_SHADER, BFRAG);
    if (!vs || !fs) return null;
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    return { pr, loc: gl.getAttribLocation(pr, "v"), ur: gl.getUniformLocation(pr, "r"), ut: gl.getUniformLocation(pr, "t"), uR: gl.getUniformLocation(pr, "R") };
  }
  function makeTunnel(){
    if (!gl) return null;
    const mk = (ty, src) => { const o = gl.createShader(ty); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
    const vs = mk(gl.VERTEX_SHADER, "attribute vec2 v;void main(){gl_Position=vec4(v,0.,1.);}"), fs = mk(gl.FRAGMENT_SHADER, TFRAG);
    if (!vs || !fs) return null;
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    const u = n => gl.getUniformLocation(pr, n);
    return { pr, loc: gl.getAttribLocation(pr, "v"), ur: u("r"), uz: u("z"), utw: u("tw"), uwh: u("wh"), uwi: u("wi"), usp: u("sp"), ucl: u("cl"), utk: u("tk") };
  }
  let TP = null, BP = null;                                          // compiled up front (below), so the dive never stutters
  const twEl = document.createElement("div"); twEl.className = "tw";
  twEl.innerHTML = `<span class="tw-w">${th("shop.intro.w1")}</span><span class="tw-w">${th("shop.intro.w2")}</span><span class="tw-w last">${th("shop.intro.w3")}</span>`;
  const whiteEl = document.createElement("div"); whiteEl.className = "tw-white";
  el.append(twEl, whiteEl);
  function dive(){
    if (diving) return; diving = true;
    // the camera falls into the opening of the pack
    const r = pk.getBoundingClientRect(), sc = r.width / W, oyS = r.top + SH * sc;
    pk.style.transformOrigin = `50% ${SH}px`;
    pk.animate([{ transform: pk.style.transform || "none" }, { transform: `translate3d(0,${(innerHeight * .5 - oyS).toFixed(0)}px,0) rotateX(-16deg) scale(16)` }],
      { duration: DIVE, easing: "cubic-bezier(.62,0,.88,.35)", fill: "forwards" });
    pk.querySelector(".pk-light").animate([{ transform: "scale(.6)", opacity: .2 }, { transform: "scale(2.5)", opacity: 1, offset: .5 }, { transform: "scale(9)", opacity: 1 }], { duration: DIVE, easing: "cubic-bezier(.5,0,.85,.4)", fill: "forwards" });
    intro.cv.animate([{ transform: "scale(1)" }, { transform: "scale(1.7)" }], { duration: DIVE, easing: "cubic-bezier(.62,0,.88,.35)", fill: "forwards" });
    whiteEl.animate([{ opacity: 0 }, { opacity: 0, offset: .55 }, { opacity: 1 }], { duration: DIVE, easing: "ease-in", fill: "forwards" });
    sfx.whoosh(); vib(14);
    setTimeout(TP ? enterTunnel : landing, DIVE);
  }
  function enterTunnel(){
    pk.style.visibility = "hidden"; intro.cv.getAnimations().forEach(a => a.cancel());
    whiteEl.getAnimations().forEach(a => a.cancel());
    gl.useProgram(TP.pr); gl.enableVertexAttribArray(TP.loc); gl.vertexAttribPointer(TP.loc, 2, gl.FLOAT, false, 0, 0);
    tun = { t0: performance.now(), words: [...twEl.children], next: 0, beat: [150, 470, 780], ended: false, implode: false, bang: 0 };
    sfx.charge(); setTimeout(() => sfx.charge(), 720);
  }
  function stepTunnel(now){
    const t = now - tun.t0, T = Math.min(t, TUN) / 1000;
    if (t >= TUN + HOLDP && BP) { if (!tun.bang) bigBang(now); drawBang(now - tun.bang); return; }
    if (t >= TUN && !BP) { if (!tun.ended) { tun.ended = true; landing(); } return; }
    // speed ramps up the whole way down... then everything folds into a single point
    const z = 1.6 * T + 7.5 * Math.pow(T, 2.3), sp = Math.min(1, T / 1.2);
    const wi = Math.max(1 - t / 260, 0) ** 2, cl = eIn((t - (TUN - COLLAPSE)) / COLLAPSE);
    const tk = t < TUN ? 1 : 1 + .45 * Math.sin(t / 22) + .25 * Math.sin(t / 9);
    if (cl > 0 && !tun.implode) { tun.implode = true; sfx.whoosh(); }
    gl.uniform2f(TP.ur, intro.cv.width, intro.cv.height); gl.uniform1f(TP.uz, z); gl.uniform1f(TP.utw, .05 * T + .12 * T * T);
    gl.uniform1f(TP.usp, sp); gl.uniform1f(TP.uwh, 0); gl.uniform1f(TP.uwi, wi); gl.uniform1f(TP.ucl, cl); gl.uniform1f(TP.utk, tk);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // the words come at you on the beat
    while (tun.next < tun.beat.length && t >= tun.beat[tun.next]) {
      const w = tun.words[tun.next], last = tun.next === tun.beat.length - 1;
      const C = "translate(-50%,-50%) ";
      w.animate([{ transform: C + "scale(.06)", opacity: 0 }, { transform: C + "scale(.5)", opacity: 1, offset: .35 }, { transform: C + (last ? "scale(1.05)" : "scale(1.4)"), opacity: 1, offset: last ? .62 : .7 }, { transform: C + (last ? "scale(9)" : "scale(6)"), opacity: 0 }],
        { duration: last ? 600 : 440, easing: "cubic-bezier(.3,.1,.85,.4)", fill: "forwards" });
      setTimeout(() => { sfx.thump(); vib(last ? [10, 20, 30] : 12); }, last ? 280 : 190);
      tun.next++;
    }
  }
  // ...and the point explodes into a new universe, with the site born inside the shockwave
  function bigBang(now){
    tun.bang = now; twEl.remove(); whiteEl.remove();
    gl.useProgram(BP.pr); gl.enableVertexAttribArray(BP.loc); gl.vertexAttribPointer(BP.loc, 2, gl.FLOAT, false, 0, 0);
    gl.clearColor(0, 0, 0, 0);
    document.documentElement.classList.remove("booting"); el.style.pointerEvents = "none"; el.style.background = "transparent";
    vib([50, 30, 90]); sfx.thump(); setTimeout(() => sfx.thump(), 70); sfx.reveal(); setTimeout(() => sfx.sparkle(), 160);
    el.animate([{ transform: "none" }, { transform: "translate(-9px,6px)" }, { transform: "translate(8px,-7px)" }, { transform: "translate(-5px,4px)" }, { transform: "translate(3px,-2px)" }, { transform: "none" }], { duration: 420, easing: "ease-out" });
    const ox = innerWidth / 2, oy = innerHeight / 2;
    const kS = Math.min(devicePixelRatio || 1, 2), cvs = document.createElement("canvas"); cvs.className = "sh-cv";
    cvs.width = Math.round(innerWidth * kS); cvs.height = Math.round(innerHeight * kS);
    document.body.append(cvs); intro.fx = [cvs];
    const burst = [];
    for (let i = 0; i < 240; i++) { const a = Math.random() * 6.283, sp = .15 + Math.random() ** 1.3 * 1.25;
      burst.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: (Math.random() * PCOLS.length) | 0, s: 2 + Math.random() * 7, life: 700 + Math.random() * 1100, fall: .00012 + Math.random() * .00025 }); }
    out = { t0: now, ox, oy, cvs, ctx: cvs.getContext("2d"), kS, burst, bang: true, maxR: Math.hypot(innerWidth, innerHeight) };
    setTimeout(showPrize, 520);                         // the gift machine is born inside the shockwave
  }
  function drawBang(t){
    const p = Math.min(1, t / BANG), W2 = intro.cv.width, H2 = intro.cv.height;
    const Rmax = Math.hypot(.5 * W2 / H2, .5) + .12, R = Rmax * (1 - Math.pow(1 - p, 3.2));
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(BP.ur, W2, H2); gl.uniform1f(BP.ut, p); gl.uniform1f(BP.uR, R);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // out of the light, onto the page
  function landing(){
    whiteEl.getAnimations().forEach(a => a.cancel()); whiteEl.style.opacity = 1;
    twEl.remove(); pk.style.visibility = "hidden";
    document.documentElement.classList.remove("booting"); el.style.pointerEvents = "none";
    vib([20, 30, 60]); sfx.reveal(); setTimeout(() => sfx.sparkle(), 120);
    const ox = innerWidth / 2, oy = innerHeight * .42;
    const kS = Math.min(devicePixelRatio || 1, 2), cvs = document.createElement("canvas"); cvs.className = "sh-cv";
    cvs.width = Math.round(innerWidth * kS); cvs.height = Math.round(innerHeight * kS);
    const ring = document.createElement("div"); ring.className = "sh-ring"; ring.style.setProperty("--ox", ox + "px"); ring.style.setProperty("--oy", oy + "px");
    document.body.append(ring, cvs); intro.fx = [ring, cvs];
    const burst = [];
    for (let i = 0; i < 170; i++) { const a = Math.random() * 6.283, sp = .12 + Math.random() ** 1.4 * .95;
      burst.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: (Math.random() * PCOLS.length) | 0, s: 2.5 + Math.random() * 7, life: 600 + Math.random() * 900, fall: .00018 + Math.random() * .0003 }); }
    out = { t0: performance.now(), ox, oy, cvs, ctx: cvs.getContext("2d"), kS, ring, burst, maxR: Math.hypot(innerWidth, innerHeight) };
    setTimeout(showPrize, 380);
  }
  function stepOut(now){
    const O = out, t = now - O.t0, x = O.ctx, k = O.kS;
    if (!O.bang) {
      el.style.opacity = (1 - eOut(t / 520)).toFixed(3);         // the light lifts off the page
      const pr = eOut(t / 900);
      O.ring.style.opacity = t < 16 ? 0 : Math.max(0, 1 - pr).toFixed(3);
      O.ring.style.transform = `scale(${((150 + pr * O.maxR) / 100).toFixed(3)})`;
    }
    x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight); x.globalCompositeOperation = "lighter";
    let alive = 0;
    for (const b of O.burst) { if (t > b.life) continue; alive++;
      const e = t / b.life, d = 1 - (1 - e) ** 3, z = b.s * (1 - e * .6);
      x.globalAlpha = (1 - e) * .95;
      x.drawImage(SPR[b.c], O.ox + b.vx * b.life * d - z, O.oy + b.vy * b.life * d + b.fall * t * t - z, z * 2, z * 2); }
    x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
    if ((O.bang ? t > BANG : t > 560) && !alive) finishIntro();
  }

  // ---------- the visitor's hand ----------
  lastP = null;
  el.addEventListener("pointerdown", e => {
    sfx.unlock(); Tilt.enable();
    if (state === "open") return;
    dragging = true; startX = e.clientX - (state === "tearing" ? tx * innerWidth * .6 : 0); try { el.setPointerCapture(e.pointerId); } catch {}
  });
  el.addEventListener("pointermove", e => {
    if (R) { const k = intro.cv.width / innerWidth, W2 = intro.cv.width, H2 = intro.cv.height, mn = Math.min(W2, H2);
      mu = [(e.clientX * k - W2 / 2) / mn, ((innerHeight - e.clientY) * k - H2 / 2) / mn];
      if (lastP) mStr = Math.min(1.4, mStr + Math.hypot(e.clientX - lastP[0], e.clientY - lastP[1]) / 120);
      lastP = [e.clientX, e.clientY]; }
    prx = ((e.clientY / innerHeight) - .5) * -16; pry = ((e.clientX / innerWidth) - .5) * 22;
    if (!dragging || state === "open") return;
    const prog = Math.min(1, Math.abs(e.clientX - startX) / (innerWidth * .6));
    if (prog > .03 && state !== "tearing") { if (state === "enter") goReady(performance.now()); state = "tearing"; el.classList.add("tearing"); }
    if (!autoRun) { springBack = false; target = prog; }
  });
  const release = () => { if (!dragging) return; dragging = false;
    if (state === "tearing" && !autoRun && target < .42) { target = 0; springBack = true; }
    else if (state === "tearing") startAuto(); };
  el.addEventListener("pointerup", release); el.addEventListener("pointercancel", release);

  // ---------- sparks canvas ----------
  const sizeP = () => { pc.width = Math.ceil(innerWidth * kP); pc.height = Math.ceil(innerHeight * kP); };
  sizeP();
  const SPR = PCOLS.map(glowSprite);
  function drawSparks(){
    px.clearRect(0, 0, pc.width, pc.height);
    px.globalCompositeOperation = "lighter";
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i]; sp.vy += (sp.g || .28) * kP; sp.vx *= .97; sp.x += sp.vx; sp.y += sp.vy; sp.l++;
      if (sp.l > sp.m) { sparks.splice(i, 1); continue; }
      px.globalAlpha = 1 - sp.l / sp.m; const z = sp.s * 4;
      px.drawImage(SPR[sp.c], sp.x - z / 2, sp.y - z / 2, z, z);
    }
    px.globalAlpha = 1; px.globalCompositeOperation = "source-over";
  }

  // ---------- the loop ----------
  const gl = R ? R.gl : null;
  const size = () => { if (!gl) return; const k = Math.min(devicePixelRatio || 1, 2) * (innerWidth < 700 ? .5 : .6);
    intro.cv.width = Math.ceil(innerWidth * k); intro.cv.height = Math.ceil(innerHeight * k);
    gl.viewport(0, 0, intro.cv.width, intro.cv.height); sizeP(); };
  size(); addEventListener("resize", size);
  if (!gl) el.classList.add("nogl");
  TP = makeTunnel(); BP = TP && makeBang();
  let lastNow = t0, slowFrames = 0, frames = 0, downscaled = false;
  const specEl = pk.querySelector(".pk-spec"); let lastPct = -1, tick = 0, pkRect = null;
  (function frame(now){
    if (introDone) return;
    requestAnimationFrame(frame);
    try { step(now); } catch (err) { console.error(err); if (state === "open") finishIntro(); }
  })(t0);
  function step(now){
    tick++;
    const dt = Math.min(64, now - lastNow); lastNow = now;
    const el_ms = now - t0;
    if (gl && !downscaled && ++frames > 8 && frames < 60) {
      if (dt > 24) slowFrames++;
      if (slowFrames > 12) { downscaled = true; const k2 = intro.cv.width / innerWidth * .66;
        intro.cv.width = Math.ceil(innerWidth * k2); intro.cv.height = Math.ceil(innerHeight * k2); gl.viewport(0, 0, intro.cv.width, intro.cv.height); }
    }
    if (state === "tearing") {
      pkRect = pk.getBoundingClientRect();                // read before any write this frame
      if (autoRun && !dragging) target = Math.min(1, Math.max(target, tx) + dt / TEAR_AUTO);
      if (springBack) { if (dragging) springBack = false; else { tx += (0 - tx) * .22; if (tx < .004) { tx = 0; target = 0; springBack = false; lastBuzz = 0; lastGrain = 0; state = "ready"; el.classList.remove("tearing"); clipFor(0); sa.style.transform = ""; } } }
      else tx += (target - tx) * (dragging ? .35 : .5);
      if (target >= 1 && tx > .985) tx = 1;
      if (tx - lastBuzz > .07) { lastBuzz = tx; vib(6); }
      if (tx - lastGrain > .035 && dragging) { lastGrain = tx; sfx.tear(); }
      clipFor(tx);
      // the torn piece curls up around the tear point
      sa.style.transformOrigin = `${(tx * W).toFixed(1)}px ${SH}px`;
      sa.style.transform = `rotate(${(-Math.pow(tx, 1.4) * 18).toFixed(2)}deg) translateY(${(-tx * 4).toFixed(1)}px)`;
      // sparks fly from the head of the tear
      if (tx < .999 && pkRect) { const r = pkRect, hx = (r.left + tx * r.width) * kP, hy = (r.top + jagY(tx * W) * (r.height / H)) * kP;
        for (let i = 0; i < 3; i++) sparks.push({ x: hx, y: hy, vx: (Math.random() * 5 - 1) * kP, vy: (Math.random() - .7) * 6 * kP, l: 0, m: 24 + Math.random() * 20, c: (Math.random() * PCOLS.length) | 0, s: (1.6 + Math.random() * 2.4) * kP }); }
      if (tx >= 1) open(now);
    }
    // the pack floats, sways, and leans toward the finger or the tilt of the phone
    { const tt = el_ms / 1000, tiltX = TILT.mouse ? TILT.x * 14 : 0, tiltY = TILT.mouse ? TILT.y * -10 : 0;
      rx += ((prx || 0) + tiltY + Math.sin(tt * .9) * 3 - rx) * .08; ry += ((pry || 0) + tiltX + Math.sin(tt * .6) * 7 - ry) * .08;
      if (out) { stepOut(now); if (introDone) return; }
      if (diving) {} else if (pk.classList.contains("landed")) { pk.style.transform = `translateY(${(Math.sin(tt * 1.4) * 6).toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`; specEl.style.setProperty("--sp", (ry / 14).toFixed(3)); }
      if (HOLO && !diving) { HOLO.draw(tt, ry / 12 + Math.sin(tt * .5) * .4, rx / 10); if (state !== "open" && (tick & 1)) paintStrips(); }
    }
    const pct = state === "open" ? 100 : Math.round(tx * 100);
    if (pct !== lastPct) { lastPct = pct; pctEl.textContent = String(pct).padStart(3, "0"); meta.style.setProperty("--pct", pct + "%"); }
    if (tun) { if (!(out && !out.bang)) stepTunnel(now); }
    else if (gl) {
      mStr *= 0.94;
      gl.uniform2f(R.ur, intro.cv.width, intro.cv.height);
      gl.uniform2f(R.um, mu[0], mu[1]); gl.uniform1f(R.ums, mStr);
      gl.uniform1f(R.ut, el_ms / 1000 + 3.0); gl.uniform1f(R.ua, Math.min(1, el_ms / 500));
      gl.uniform1f(R.utl, -9999); gl.uniform1f(R.uamp, 0); gl.uniform1f(R.utx, 0); gl.uniform1f(R.usep, 0); gl.uniform1f(R.upf, 0); gl.uniform1f(R.uk, 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    drawSparks();
  }
}
function finishIntro(instant){
  if (introDone) return; introDone = true;
  if (intro.el) Track.once("intro_completed");
  document.documentElement.classList.remove("booting");
  if (intro.el) intro.el.remove();
  if (intro.fx) intro.fx.forEach(n => n.remove());
  try { sessionStorage.setItem("drop01-intro", "1"); } catch {}
  if (O.done) O.done();
  showPrize();
}
/* ---------- holographic foil: thin-film rainbow, glitter and a glare that follows the tilt ---------- */
const FOIL = { x: 0, y: 0 };                      // shared, smoothed tilt of the holographic surfaces
function makeHolo(cv){
  const gl = cv.getContext("webgl", { alpha: false, antialias: false, premultipliedAlpha: false });
  if (!gl) return null;
  const FS = `
precision mediump float;
uniform vec2 r; uniform float t; uniform vec2 tl;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1.0,0.0)), f.x), mix(h(i+vec2(0.0,1.0)), h(i+vec2(1.0,1.0)), f.x), f.y); }
void main(){
  vec2 uv = gl_FragCoord.xy / r; vec2 a = vec2(uv.x * r.x / r.y, uv.y);
  float warp = n(a*2.2 + t*0.05) * 0.6 + n(a*6.0 - t*0.03) * 0.15;
  float ph = (uv.x*0.9 + uv.y*0.55) * 1.4 + tl.x*0.9 + tl.y*0.5 + warp;
  vec3 film = 0.5 + 0.5*cos(6.2832*(ph + vec3(0.0, 0.33, 0.67)));
  film = mix(film, vec3(1.0, 0.98, 0.96), 0.56);
  vec2 c = a - vec2(0.5 * r.x / r.y, 0.5);
  float ang = atan(c.y, c.x);
  float burst = 0.5 + 0.5*sin(ang*36.0 + tl.x*3.0);
  float rings = 0.5 + 0.5*sin(length(c)*70.0 - tl.y*6.0);
  film *= 0.9 + 0.07*burst*rings;
  float lines = 0.5 + 0.5*sin((uv.x + uv.y) * r.x * 0.9);
  film += 0.025 * lines;
  vec2 gp = floor(gl_FragCoord.xy / 2.5);
  float g = h(gp);
  float glit = step(0.955, g) * pow(max(0.0, sin(t*2.2 + g*60.0 + tl.x*9.0 - tl.y*7.0)), 24.0);
  film += glit * 1.1;
  float band = (uv.x - uv.y*0.6) - (tl.x*0.55 + 0.55);
  film += exp(-band*band*40.0) * 0.38;
  film *= 0.97 + 0.06*n(gl_FragCoord.xy*0.7);
  gl_FragColor = vec4(film, 1.0);
}`;
  const mk = (ty, src) => { const o = gl.createShader(ty); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
  const vs = mk(gl.VERTEX_SHADER, "attribute vec2 v;void main(){gl_Position=vec4(v,0.,1.);}"), fs = mk(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return null;
  const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "v"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uR = gl.getUniformLocation(pr, "r"), uT = gl.getUniformLocation(pr, "t"), uTl = gl.getUniformLocation(pr, "tl");
  return {
    size(w, h){ const k = Math.min(devicePixelRatio || 1, 1.5); cv.width = Math.max(2, Math.round(w * k)); cv.height = Math.max(2, Math.round(h * k)); gl.viewport(0, 0, cv.width, cv.height); },
    draw(t, x, y){ gl.uniform2f(uR, cv.width, cv.height); gl.uniform1f(uT, t); gl.uniform2f(uTl, x, y); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  };
}
var sfx;
sfx = window.sfx = (function(){
  /* Sound design: everything tonal lives in D major pentatonic so any overlap stays consonant.
     Chain: voices -> dry bus + reverb send -> soft high cut -> gentle compressor -> out. */
  let AC = null, out = null, verb = null, noise = null;
  let enabled = store.get("drop01-sound"); if (enabled === null) enabled = true;
  const btn = $("snd") || document.createElement("button");
  const paint = () => { btn.setAttribute("aria-pressed", String(enabled)); btn.setAttribute("aria-label", enabled ? "Sound on" : "Sound off"); };
  paint();
  btn.addEventListener("click", () => { enabled = !enabled; store.set("drop01-sound", enabled); paint(); if (enabled) { unlock(); arp([N.D6, N.A6], .07, .06); } });
  const N = { D4: 293.66, A4: 440, D5: 587.33, E5: 659.25, Fs5: 739.99, A5: 880, B5: 987.77, D6: 1174.66, E6: 1318.51, Fs6: 1479.98, A6: 1760, B6: 1975.53, D7: 2349.32, E7: 2637.02, Fs7: 2959.96 };
  function impulse(sec, decay){
    const len = Math.floor(AC.sampleRate * sec), buf = AC.createBuffer(2, len, AC.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len, damp = .55 + .4 * t;                 // darker as it fades, like a real room
        lp = lp * damp + (Math.random() * 2 - 1) * (1 - damp);
        d[i] = lp * Math.pow(1 - t, decay) * (i < AC.sampleRate * .012 ? i / (AC.sampleRate * .012) : 1);
      }
    }
    return buf;
  }
  function unlock(){
    try {
      if (!AC) {
        AC = new (window.AudioContext || window.webkitAudioContext)();
        const comp = AC.createDynamicsCompressor();
        comp.threshold.value = -20; comp.knee.value = 24; comp.ratio.value = 3; comp.attack.value = .004; comp.release.value = .22;
        const hcut = AC.createBiquadFilter(); hcut.type = "lowpass"; hcut.frequency.value = 9500; hcut.Q.value = .5;
        const warm = AC.createBiquadFilter(); warm.type = "lowshelf"; warm.frequency.value = 220; warm.gain.value = 2.5;
        out = AC.createGain(); out.gain.value = .8;
        out.connect(warm); warm.connect(hcut); hcut.connect(comp); comp.connect(AC.destination);
        const conv = AC.createConvolver(); conv.buffer = impulse(2.4, 2.6);
        verb = AC.createGain(); verb.gain.value = .9;
        const ret = AC.createGain(); ret.gain.value = .32;
        verb.connect(conv); conv.connect(ret); ret.connect(out);
        noise = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
        const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (AC.state === "suspended") AC.resume();
    } catch {}
    return AC;
  }
  const ok = () => enabled && AC && AC.state !== "closed";
  const now = d => AC.currentTime + (d || 0);
  // route a voice: dry to the output, a share to the reverb, optional stereo position
  function route(node, wet = .2, pan = 0){
    let n = node;
    if (pan && AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = pan; n.connect(p); n = p; }
    n.connect(out);
    if (wet > 0) { const s = AC.createGain(); s.gain.value = wet; n.connect(s); s.connect(verb); }
  }
  // smooth envelope: no clicks at either end
  function env(g, t, a, peak, dec){
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(0, t + a, dec / 4);
  }
  // glassy FM bell
  function bell(f, d = 0, vol = .08, dec = 1.6, wet = .35, pan = 0, ratio = 3.51){
    if (!ok()) return; const t = now(d);
    const c = AC.createOscillator(), m = AC.createOscillator(), mg = AC.createGain(), g = AC.createGain();
    c.type = "sine"; m.type = "sine"; c.frequency.value = f; m.frequency.value = f * ratio;
    mg.gain.setValueAtTime(f * 1.6, t); mg.gain.setTargetAtTime(0, t, .06);
    m.connect(mg); mg.connect(c.frequency);
    env(g, t, .004, vol, dec); c.connect(g); route(g, wet, pan);
    const h = AC.createOscillator(), hg = AC.createGain(); h.type = "sine"; h.frequency.value = f * 2.0;
    env(hg, t, .003, vol * .22, dec * .4); h.connect(hg); route(hg, wet, pan);
    [c, m, h].forEach(o => { o.start(t); o.stop(t + dec * 1.4 + .1); });
  }
  // soft tone with optional glide
  function tone(f0, f1, dur, vol, d = 0, type = "sine", wet = .15, pan = 0){
    if (!ok()) return; const t = now(d), o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, Math.min(.012, dur * .2), vol, dur); o.connect(g); route(g, wet, pan); o.start(t); o.stop(t + dur * 1.6 + .05);
  }
  // filtered noise, with an optional sweep
  function air(dur, vol, type, f0, f1, d = 0, q = .8, wet = .2, att = .005, pan = 0){
    if (!ok()) return; const t = now(d), src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
    src.buffer = noise; src.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.setTargetAtTime(0, t + att, dur / 3.5);
    src.connect(f); f.connect(g); route(g, wet, pan);
    src.start(t, Math.random()); src.stop(t + dur * 1.5 + .05);
  }
  function arp(notes, step = .07, vol = .08, wet = .4){ notes.forEach((f, i) => bell(f, i * step, vol, 1.8, wet, (i / Math.max(1, notes.length - 1) - .5) * .5)); }
  let tickAlt = false;
  return {
    unlock,
    // a soft, woody press
    tap(){ tone(1150, 720, .05, .2, 0, "sine", .05); air(.012, .12, "highpass", 3500, 0, 0, .7, 0); },
    // the countdown: a whisper of a clock
    tick(){ tickAlt = !tickAlt; air(.014, .5, "bandpass", tickAlt ? 2600 : 2200, 0, 0, 4, .05); },
    // stamp: a felt-covered thud with a little room
    thump(){ tone(120, 44, .38, .5, 0, "sine", .18); air(.09, .22, "lowpass", 520, 180, 0, .7, .15); tone(240, 90, .06, .08, 0, "triangle", 0); },
    // paper tearing: dozens of tiny fibre snaps over a soft body
    rip(){
      if (!ok()) return;
      air(.5, .14, "bandpass", 700, 1100, 0, 1.2, .1, .03);
      for (let i = 0; i < 22; i++) { const d = i * .021 + Math.random() * .012; air(.018 + Math.random() * .02, .22 + Math.random() * .28, "bandpass", 1800 + Math.random() * 2200, 0, d, 1.6, .08, .002, (Math.random() - .5) * .4); }
    },
    tear(){ air(.02 + Math.random() * .02, .5 + Math.random() * .4, "bandpass", 1900 + Math.random() * 2000, 0, 0, 1.6, .06, .002, (Math.random() - .5) * .3); },
    // printing: an airy shimmer that rises
    scan(){ air(1.1, .12, "bandpass", 900, 5500, 0, 5, .5, .15); tone(N.D5, N.A5, 1.1, .045, 0, "sine", .5); tone(N.A5 * 1.003, N.D6, 1.1, .028, 0, "sine", .5); },
    // tension before the box opens
    charge(){ air(.75, .13, "lowpass", 220, 4200, 0, 1.1, .2, .5); tone(N.D4, N.D5, .75, .035, 0, "triangle", .3); tone(N.A4, N.A5, .75, .025, 0, "triangle", .3); },
    // the box opens: impact, a warm chord blooming, a bell arpeggio on top
    pop(){
      if (!ok()) return;
      tone(110, 40, .5, .45, 0, "sine", .2); air(.35, .18, "highpass", 1200, 500, 0, .7, .35);
      [N.D5, N.Fs5, N.A5, N.D6].forEach((f, i) => { tone(f, 0, 2.4, .045, .02 + i * .01, "sine", .65, (i - 1.5) * .25); tone(f * 1.004, 0, 2.4, .02, .03 + i * .01, "triangle", .65); });
      arp([N.A5, N.D6, N.Fs6, N.A6, N.D7], .065, .07, .5);
    },
    // glints drifting left and right
    sparkle(){ const P = [N.A6, N.B6, N.D7, N.E7, N.Fs7]; for (let i = 0; i < 8; i++) bell(P[(Math.random() * P.length) | 0], i * .075 + Math.random() * .03, .025, 1.1, .6, (Math.random() - .5) * 1.4, 2.0); },
    scratch(){ air(.03, .45, "bandpass", 4500 + Math.random() * 1500, 0, 0, 2.5, .05, .003); },
    // the code is yours: an ascending chime
    reveal(){ arp([N.D6, N.Fs6, N.A6, N.D7], .075, .085, .45); },
    // a like: two bright glass notes going up
    like(){ bell(N.Fs6, 0, .1, 1.2, .3, -.15); bell(N.A6, .06, .1, 1.4, .35, .15); },
    // a pass: a soft, muted step down
    nope(){ tone(330, 247, .16, .2, 0, "sine", .1); air(.05, .14, "lowpass", 600, 0, 0, .7, .05); },
    // under the spin: air and two voices rising together, resolving on the landing
    riser(sec = 5){ air(sec, .1, "bandpass", 260, 3600, 0, 1.4, .35, sec * .92); tone(N.D4, N.A5, sec, .03, 0, "triangle", .4); tone(N.A4, N.D6, sec, .022, 0, "sine", .45, .2); },
    // the reel: a crisp detent click that brightens as it slows (u: 0 → 1)
    clack(u = 0){ air(.012, .32 + u * .25, "bandpass", 2600 + u * 1600, 0, 0, 3, .06, .002); tone(1500 + u * 900, 1100 + u * 700, .035, .03 + u * .03, 0, "triangle", .1); },
    // the intro opening: air rushing past and a low drop
    whoosh(){ air(1.1, .16, "bandpass", 2400, 260, 0, .9, .4, .12); tone(72, 34, 1.1, .22, 0, "sine", .25); },
  };
})();

/* ---------- the welcome gift: a case-opening reel rises from the big bang and lands on free delivery ---------- */
let prizeShown = false;
const tx = (k, def, v) => { const r = th(k, v); return r && r !== k ? r : def; };
const ICONS = {
  truck: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18M12 9v11M12 9c-2-4-6-4-6-1.5S10 9 12 9zm0 0c2-4 6-4 6-1.5S14 9 12 9z"/>',
  bolt: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
  star: '<path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  spark: '<path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3"/>',
};
const TILE_ARTS = ["linear-gradient(135deg,#FFB3D9,#FFE7A3 55%,#B8FFD9)", "linear-gradient(160deg,#A8DCFF,#D4B8FF 60%,#FFB3D9)", "linear-gradient(120deg,#B8FFD9,#A8DCFF 50%,#FFE7A3)",
  "linear-gradient(200deg,#FFE7A3,#FFB3D9 50%,#D4B8FF)", "linear-gradient(140deg,#D4B8FF,#B8FFD9 60%,#FFE7A3)", "linear-gradient(110deg,#FFB3D9,#A8DCFF)"];
const svg = k => `<svg viewBox="0 0 24 24">${ICONS[k]}</svg>`;
function showPrize(){
  const P = O.prize; if (!P || prizeShown) return; prizeShown = true;
  try { runPrize(P); } catch (e) { console.error(e); const n = $("prize"); if (n) n.remove(); try { P.claim(true); } catch {} }
}
function runPrize(P){
  const small = innerWidth < 360, TW = small ? 96 : 108, STEP = TW + 14, TH = small ? 150 : 166;
  const N = 60, WIN = 50, kinds = ["bag", "star", "bolt", "heart", "gift", "spark"];
  const ACC = ["#FFB3D9", "#FFE7A3", "#B8FFD9", "#A8DCFF", "#D4B8FF", "#F3F1EC"];
  // the drum: every tile sits on a cylinder; A is the angle between two tiles, R the radius that keeps them STEP apart in front
  const A = .38, RAD = STEP / A, SPAN = 4.3;
  let tiles = "";
  for (let i = 0; i < N; i++) {
    if (i === WIN) { tiles += `<div class="pz-tile prize" data-i="${i}"><div class="pz-face"><span>${svg("truck")}${tx("shop.prize.tile", "Free<br>delivery")}</span></div></div>`; continue; }
    const k = kinds[(i * 7 + (i >> 2)) % kinds.length], c = ACC[(i * 5) % 6];
    tiles += `<div class="pz-tile" data-i="${i}" style="--c:${c}"><div class="pz-face"><small>Nº ${String((i % 24) + 1).padStart(2, "0")}</small>${svg(k)}<i></i></div></div>`;
  }
  const title = tx("shop.prize.title", "Free delivery");
  const letters = esc(title).split("").map(c => c === " " ? '<span class="sp"></span>' : `<span class="ch">${c}</span>`).join("");
  const el = document.createElement("div"); el.id = "prize"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", title);
  el.innerHTML = `<div class="pz-veil"></div><div class="pz-rays"></div><canvas class="pz-dust"></canvas>
    <div class="pz-stage">
      <div class="pz-kick"><i></i><span id="pzKick">${tx("shop.prize.spinning", "Spinning your welcome gift")}</span></div>
      <div class="pz-machine" style="--tw:${TW}px;--th:${TH}px"><div class="pz-frame"></div>
        <div class="pz-win"><div class="pz-reel">${tiles}</div><canvas class="pz-streak"></canvas><div class="pz-fade l"></div><div class="pz-fade r"></div><div class="pz-glass"></div></div>
        <div class="pz-needle"><b></b><em class="pz-flap"></em></div></div>
      <div class="pz-res" aria-live="polite">
        <div class="pz-k">${tx("shop.prize.kicker", "✦ Unlocked for you")}</div>
        <h2 class="pz-t">${letters}</h2>
        <p class="pz-s">${tx("shop.prize.sub", "on your <b>first order</b>. Already in your bag, nothing to type.")}</p>
        <button class="pz-cta" type="button"><span>${tx("shop.prize.cta", "Claim it & start shopping →")}</span></button>
      </div>
    </div><div class="pz-flash"></div><canvas class="pz-fx"></canvas>`;
  document.body.appendChild(el);
  const veil = el.querySelector(".pz-veil"), rays = el.querySelector(".pz-rays"), kick = el.querySelector(".pz-kick"), mach = el.querySelector(".pz-machine");
  const win = el.querySelector(".pz-win"), reel = el.querySelector(".pz-reel"), needle = el.querySelector(".pz-flap"), flash = el.querySelector(".pz-flash");
  const res = el.querySelector(".pz-res"), cta = el.querySelector(".pz-cta"), T = [...reel.children], prizeTile = T[WIN];
  const cv = el.querySelector(".pz-fx"), kF = Math.min(devicePixelRatio || 1, 2), cx = cv.getContext("2d");
  const dcv = el.querySelector(".pz-dust"), dx = dcv.getContext("2d"), scv = el.querySelector(".pz-streak"), sx = scv.getContext("2d");
  const sizeF = () => { for (const c of [cv, dcv]) { c.width = Math.round(innerWidth * kF); c.height = Math.round(innerHeight * kF); }
    scv.width = Math.round(win.clientWidth * kF); scv.height = Math.round(win.clientHeight * kF); }; sizeF();
  const SPR = PCOLS.map(glowSprite), parts = [], dust = [];
  for (let i = 0; i < 70; i++) dust.push({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, z: .3 + Math.random() * .7, c: (Math.random() * 6) | 0 });
  // ---- it arrives ----
  veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out", fill: "forwards" });
  rays.animate([{ opacity: 0, transform: "scale(.4)" }, { opacity: .5, transform: "scale(1)" }], { duration: 1400, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
  kick.animate([{ opacity: 0, transform: "translateY(10px)", filter: "blur(6px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }], { duration: 600, delay: 250, easing: "ease-out", fill: "forwards" });
  mach.animate([
    { opacity: 0, transform: "perspective(900px) translateY(50px) rotateX(75deg) scale(.3)", filter: "blur(18px) brightness(3)" },
    { opacity: 1, transform: "perspective(900px) translateY(-8px) rotateX(-8deg) scale(1.05)", filter: "blur(0) brightness(1.4)", offset: .65 },
    { opacity: 1, transform: "perspective(900px) translateY(0) rotateX(0) scale(1)", filter: "none" }
  ], { duration: 1000, easing: "cubic-bezier(.2,.9,.25,1)", fill: "forwards" });
  sfx.charge();
  // ---- place the drum at a position (pos = which tile is under the needle, fractional) ----
  const shown = new Set();
  function place(pos){
    const lo = Math.max(0, Math.floor(pos - SPAN)), hi = Math.min(N - 1, Math.ceil(pos + SPAN));
    for (const i of shown) if (i < lo || i > hi) { T[i].style.visibility = "hidden"; shown.delete(i); }
    for (let i = lo; i <= hi; i++) {
      const d = i - pos, a = d * A, t = T[i];
      if (Math.abs(d) > SPAN) { if (shown.has(i)) { t.style.visibility = "hidden"; shown.delete(i); } continue; }
      if (!shown.has(i)) { t.style.visibility = "visible"; shown.add(i); }
      t.style.transform = `translate3d(${(Math.sin(a) * RAD).toFixed(1)}px,0,${((Math.cos(a) - 1) * RAD).toFixed(1)}px) rotateY(${(a * 57.3).toFixed(2)}deg)`;
      t.style.opacity = Math.max(0, 1 - Math.abs(d) * .2).toFixed(3);
      t.style.setProperty("--sh", (50 - d * 70).toFixed(1));          // the light band slides across each tile as it passes the front
    }
  }
  // ---- the spin: fast, then a long, slow crawl ----
  const SPIN = 5600, START = 1.4, OVER = .4, endPos = WIN + OVER;
  const ease = u => 1 - Math.pow(1 - u, 3.4);
  let t0 = 0, lastTile = Math.round(START), lastTick = 0, prevPos = START, prevNow = 0, landed = false, spd = 0;
  place(START);
  function streaks(v){
    const w = scv.width, h = scv.height; sx.clearRect(0, 0, w, h);
    const k = Math.min(1, v / 22); if (k < .08) return;
    sx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 18; i++) { const y = Math.random() * h, len = (40 + Math.random() * 160) * k * kF, x = Math.random() * w;
      const g = sx.createLinearGradient(x, 0, x + len, 0); const c = ACC[(Math.random() * 6) | 0];
      g.addColorStop(0, c + "00"); g.addColorStop(.5, c + "AA"); g.addColorStop(1, c + "00");
      sx.globalAlpha = .25 + .5 * k * Math.random(); sx.fillStyle = g; sx.fillRect(x, y, len, (.6 + Math.random() * 1.4) * kF); }
    sx.globalAlpha = 1; sx.globalCompositeOperation = "source-over";
  }
  function drawDust(){
    dx.setTransform(kF, 0, 0, kF, 0, 0); dx.clearRect(0, 0, innerWidth, innerHeight); dx.globalCompositeOperation = "lighter";
    for (const p of dust) { p.y -= (.25 + spd * 9) * p.z; p.x += Math.sin((p.y + p.z * 100) / 60) * .2; if (p.y < -10) { p.y = innerHeight + 10; p.x = Math.random() * innerWidth; }
      const z = (3 + p.z * 5) * (1 + spd * .6); dx.globalAlpha = .25 + p.z * .45; dx.drawImage(SPR[p.c], p.x - z / 2, p.y - z * (1 + spd * 3) / 2, z, z * (1 + spd * 3)); }
    dx.globalAlpha = 1; dx.globalCompositeOperation = "source-over";
  }
  function tick(now, v, u){
    const gap = now - lastTick; lastTick = now;
    sfx.clack(Math.min(1, u * 1.1));
    needle.getAnimations().forEach(a => a.cancel());
    needle.animate([{ transform: "rotate(0)" }, { transform: `rotate(${v > 14 ? 10 : 28}deg)` }, { transform: "rotate(0)" }], { duration: Math.min(280, Math.max(90, gap * .85)), easing: "cubic-bezier(.2,1.8,.4,1)" });
    if (gap > 110) { vib(6); const r = needle.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + 8, 5, .25, true); }
  }
  function frame(now){
    if (!el.isConnected) return;
    if (!t0) { t0 = now; prevNow = now; sfx.riser(SPIN / 1000 + .3); }
    const u = Math.min(1, (now - t0) / SPIN), pos = START + (endPos - START) * ease(u);
    const v = Math.abs(pos - prevPos) / Math.max(1, now - prevNow) * 1000; prevPos = pos; prevNow = now;      // tiles per second
    spd += (Math.min(1, v / 20) - spd) * .2;
    place(pos);
    reel.style.filter = v > 4 ? `blur(${Math.min(3.5, v * .13).toFixed(1)}px)` : "none";
    mach.style.setProperty("--spd", spd.toFixed(3));
    mach.style.setProperty("--zoom", (1 + Math.max(0, u - .55) * .16).toFixed(4));   // the camera leans in as it slows
    streaks(v);
    const ti = Math.round(pos);
    if (ti !== lastTile) { lastTile = ti; tick(now, v, u); }
    drawDust(); drawParts();
    if (u < 1) requestAnimationFrame(frame); else hold(now);
  }
  // ---- a breath: it hangs on the edge of the next tile... ----
  function hold(now){
    reel.style.filter = "none"; streaks(0); spd = 0;
    needle.animate([{ transform: "rotate(0)" }, { transform: "rotate(14deg)" }, { transform: "rotate(-6deg)" }, { transform: "rotate(9deg)" }, { transform: "rotate(0)" }], { duration: 380, easing: "linear" });
    const t1 = now; (function f(n){ if (!el.isConnected) return; drawDust(); drawParts(); if (n - t1 < 380) requestAnimationFrame(f); else settle(n); })(now);
  }
  // ---- ...and springs back onto the gift ----
  function settle(now){
    sfx.clack(1);
    const t1 = now;
    (function f(n){
      if (!el.isConnected) return;
      const t = n - t1, pos = WIN + OVER * Math.exp(-t / 120) * Math.cos(t / 70);
      place(pos); drawDust(); drawParts();
      if (t < 520) requestAnimationFrame(f); else { place(WIN); win$(); }
    })(now);
  }
  function win$(){
    if (landed || !el.isConnected) return; landed = true; place(WIN);
    el.classList.add("won"); reel.classList.add("done"); prizeTile.classList.add("win"); mach.style.setProperty("--spd", 1);
    el.querySelector("#pzKick").textContent = tx("shop.prize.won", "Your welcome gift");
    const r = prizeTile.getBoundingClientRect(), fx = r.left + r.width / 2, fy = r.top + r.height / 2;
    sfx.pop(); setTimeout(() => sfx.reveal(), 120); setTimeout(() => sfx.sparkle(), 380); vib([30, 40, 90]);
    flash.style.setProperty("--fx", fx + "px"); flash.style.setProperty("--fy", fy + "px");
    flash.animate([{ opacity: 0 }, { opacity: 1, offset: .1 }, { opacity: 0 }], { duration: 1000, easing: "ease-out" });
    for (let k = 0; k < 3; k++) { const w = document.createElement("div"); w.className = "pz-wave"; w.style.left = fx + "px"; w.style.top = fy + "px"; el.appendChild(w);
      w.animate([{ transform: "scale(.4)", opacity: 1 }, { transform: `scale(${9 + k * 4})`, opacity: 0 }], { duration: 1100 + k * 250, delay: k * 130, easing: "cubic-bezier(.1,.8,.2,1)", fill: "forwards" }).finished.then(() => w.remove()); }
    mach.animate([{ transform: "none" }, { transform: "translate(-6px,4px)" }, { transform: "translate(5px,-4px)" }, { transform: "translate(-3px,2px)" }, { transform: "none" }], { duration: 380, easing: "ease-out", composite: "add" });
    // the gift card flips over in gold and comes forward
    prizeTile.querySelector(".pz-face").animate([{ transform: "rotateY(0) scale(1)" }, { transform: "rotateY(200deg) scale(1.3)", offset: .55 }, { transform: "rotateY(360deg) scale(1.14)" }],
      { duration: 1000, easing: "cubic-bezier(.3,.7,.2,1)", fill: "forwards" });
    burst(fx, fy, 180, 1); setTimeout(() => rain(), 220);
    // the words, letter by letter
    const up = (n, d) => n.animate([{ opacity: 0, transform: "translateY(16px)", filter: "blur(8px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }], { duration: 600, delay: d, easing: "cubic-bezier(.2,.9,.2,1)", fill: "forwards" });
    up(res.querySelector(".pz-k"), 350);
    res.querySelectorAll(".pz-t .ch").forEach((c, i) => c.animate([{ opacity: 0, transform: "translateY(.5em) rotateX(-80deg) scale(.6)", filter: "blur(10px)" }, { opacity: 1, transform: "translateY(-.08em) rotateX(10deg) scale(1.08)", filter: "blur(0)", offset: .6 }, { opacity: 1, transform: "none", filter: "blur(0)" }],
      { duration: 700, delay: 480 + i * 45, easing: "cubic-bezier(.2,.9,.2,1)", fill: "forwards" }));
    up(res.querySelector(".pz-s"), 480 + title.length * 45 + 100);
    cta.animate([{ opacity: 0, transform: "translateY(18px) scale(.9)" }, { opacity: 1, transform: "translateY(-3px) scale(1.03)", offset: .7 }, { opacity: 1, transform: "none" }], { duration: 650, delay: 480 + title.length * 45 + 280, easing: "cubic-bezier(.2,.9,.2,1)", fill: "forwards" });
    loopParts();
  }
  // ---- confetti and glitter ----
  function burst(x, y, n, power, sparks){ for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, sp = (2 + Math.random() * 9) * power;
    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 3 * power, g: .16, l: 0, m: sparks ? 18 + Math.random() * 14 : 60 + Math.random() * 60, c: (Math.random() * 6) | 0, s: sparks ? 2 + Math.random() * 2 : 3 + Math.random() * 5, rect: !sparks && Math.random() < .55, r: Math.random() * 6, vr: (Math.random() - .5) * .4 }); } }
  function rain(){ for (let i = 0; i < 90; i++) parts.push({ x: Math.random() * innerWidth, y: -20 - Math.random() * 200, vx: (Math.random() - .5) * 1.5, vy: 2 + Math.random() * 3, g: .05, l: 0, m: 160 + Math.random() * 80, c: (Math.random() * 6) | 0, s: 3 + Math.random() * 4, rect: true, r: Math.random() * 6, vr: (Math.random() - .5) * .3 }); }
  let looping = false;
  function loopParts(){ if (looping) return; looping = true; (function f(now){ if (!el.isConnected) return; spd *= .96; drawDust(); drawParts(now); requestAnimationFrame(f); })(performance.now()); }
  function drawParts(){
    cx.setTransform(kF, 0, 0, kF, 0, 0); cx.clearRect(0, 0, innerWidth, innerHeight);
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.l++; p.vy += p.g; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      if (p.l > p.m || p.y > innerHeight + 30) { parts.splice(i, 1); continue; }
      const a = 1 - Math.max(0, (p.l - p.m * .7) / (p.m * .3));
      if (p.rect) { cx.save(); cx.globalAlpha = a; cx.translate(p.x, p.y); cx.rotate(p.r); cx.scale(1, Math.cos(p.r * 2.3)); cx.fillStyle = PCOLS[p.c]; cx.fillRect(-p.s, -p.s * .45, p.s * 2, p.s * .9); cx.restore(); }
      else { cx.globalAlpha = a; cx.globalCompositeOperation = "lighter"; const z = p.s * 3; cx.drawImage(SPR[p.c], p.x - z / 2, p.y - z / 2, z, z); cx.globalCompositeOperation = "source-over"; } }
    cx.globalAlpha = 1;
  }
  // ---- take it: the gift flies into the bag ----
  let taken = false;
  function take(){
    if (!landed || taken) return; taken = true;
    sfx.reveal(); vib([12, 30, 20]);
    const r = prizeTile.getBoundingClientRect(), tgt = P.target && P.target(), tr = tgt ? tgt.getBoundingClientRect() : { left: innerWidth - 50, top: 20, width: 36, height: 36 };
    const fly = prizeTile.cloneNode(true); fly.classList.add("pz-fly"); fly.style.setProperty("--th", TH + "px");
    Object.assign(fly.style, { position: "fixed", zIndex: 6, left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", transform: "none", margin: 0, visibility: "visible", opacity: 1 });
    fly.querySelector(".pz-face").style.transform = "none";
    el.appendChild(fly);
    const dx = tr.left + tr.width / 2 - (r.left + r.width / 2), dy = tr.top + tr.height / 2 - (r.top + r.height / 2), sc = 30 / r.width;
    el.querySelector(".pz-stage").animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.92) translateY(10px)" }], { duration: 380, easing: "ease-in", fill: "forwards" });
    rays.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: "forwards" });
    veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, delay: 250, easing: "ease-out", fill: "forwards" });
    fly.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${dx * .45}px,${dy * .3 - 90}px) scale(.8) rotate(-14deg)`, opacity: 1, offset: .5 },
      { transform: `translate(${dx}px,${dy}px) scale(${sc}) rotate(-28deg)`, opacity: .7 }], { duration: 820, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" })
      .finished.then(() => { fly.remove(); burst(tr.left + tr.width / 2, tr.top + tr.height / 2, 40, .45); loopParts(); try { P.claim(false); } catch (e) { console.error(e); } setTimeout(() => el.remove(), 1200); });
  }
  cta.addEventListener("click", take);
  el.querySelector(".pz-veil").addEventListener("click", take);
  addEventListener("keydown", function k(e){ if (e.key === "Escape" || e.key === "Enter") { if (landed) { take(); removeEventListener("keydown", k); } } });
  addEventListener("resize", sizeF);
  setTimeout(() => requestAnimationFrame(frame), 750);
  setTimeout(() => { if (!landed) win$(); }, 12000);        // safety net: it always lands
}
window.DropIntro = {
  /** Plays the intro over the page. Returns false (and calls done at once) when it can't or shouldn't run. */
  play(opts){
    O = opts || {}; STORE_NAME = O.store || ""; LOGO = O.logo || STORE_NAME;
    if (reduce) { introDone = true; O.done && O.done(); if (O.prize) try { O.prize.claim(true); } catch {} return false; }
    try { startIntro(); return true; } catch (e) { console.error(e); finishIntro(); return false; }
  },
  skip(){ finishIntro(); },
  /** Only the welcome-gift reel, without the pack (previews and returning visitors who skipped it). */
  prize(opts){ O = Object.assign({}, O, opts || {}); if (reduce) { if (O.prize) try { O.prize.claim(true); } catch {} return false; } const old = $("prize"); if (old) old.remove(); prizeShown = false; showPrize(); return true; }
};
})();
