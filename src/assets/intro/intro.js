/* The opening intro (a holographic pack you swipe open, a dive through the foil, a big bang that reveals the page).
   Taken from the waitlist so the shop can open with it. Usage: DropIntro.play({ logo, store, th, track, done, prize }).
   prize (optional): { target() → element the won gift flies into (the bag), claim(quiet, gift) → called once the visitor takes it,
   arrived(gift)? → if given, claim runs as soon as "Claim" is tapped (the shop is still covered) and arrived when the card lands in the bag }.
   When given, a case-opening reel rises out of the big bang and lands on the welcome gift (free delivery on the first order). */
(function(){
"use strict";
let O = {};
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
/* Smoothness on any phone: full-screen shaders render at a fraction of the screen's pixels (QUAL). Older/smaller devices start lower,
   and a governor lowers it further, step by step, whenever frames start arriving late. Nothing else changes, so it never looks broken. */
const LOWEND = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
let QUAL = LOWEND ? .72 : 1;
function governor(){ let ema = 16.7, n = 0, steps = 0;
  return (dt, shrink) => { if (dt > 70) return; ema += (dt - ema) * .08; if (++n < 24) return; n = 0;
    if (ema > 20.5 && steps < 3 && QUAL > QMIN) { steps++; QUAL = Math.max(QMIN, QUAL * .82); ema = 16.7; shrink(); } }; }
const QMIN = .55;                                   // below this the smoke turns into visible blocks: never go lower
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
  col += (h(gl_FragCoord.xy + t) - 0.5) * 0.018;    // a whisper of grain (stronger, it shows as blocks on a scaled-down canvas)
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
      <div class="pk-glint" id="pk-glint"><i></i></div>
      <div class="pk-sb"><canvas class="pk-cb"></canvas><div class="pk-crinkle"></div><div class="pk-shade"></div><div class="pk-strip-print"><span>${th("shop.intro.tear")}</span><span>${esc(STORE_NAME)}</span></div></div>
      <div class="pk-sa"><canvas class="pk-ca"></canvas><div class="pk-crinkle"></div><div class="pk-shade"></div><div class="pk-strip-print"><span>${th("shop.intro.tear")}</span><span>${esc(STORE_NAME)}</span></div></div>
    </div></div>
    <small class="intro-sub intro-chrome" id="intro-sub">${th("shop.intro.sub", { store: STORE_NAME })}</small>
    <div class="tear-hint" id="tear-hint"><div class="gx"><span class="gx-t" data-t="${esc(th("shop.intro.swipe") || "Swipe to open")}">${th("shop.intro.swipe") || "Swipe to open"}</span><span class="gx-l"><i></i></span></div></div>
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
    { const g = pk.querySelector("#pk-glint"); g.style.top = SH + "px"; }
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

  // pack flies in from the depth of the smoke — once the first heavy frames (shaders, fonts) are behind us, so the flight is smooth
  let flown = false, calm = 0; pk.style.visibility = "hidden";
  const flyIn = () => { if (flown) return; flown = true; pk.style.visibility = "";
  pk.animate([
    { transform: "translate3d(0,40px,-900px) rotateY(-150deg) rotateX(24deg) scale(.6)", filter: "blur(16px) brightness(.4)", opacity: 0 },
    { transform: "translate3d(0,-10px,40px) rotateY(16deg) rotateX(-4deg) scale(1.04)", filter: "blur(0) brightness(1.2)", opacity: 1, offset: .72 },
    { transform: "translate3d(0,0,0) rotateY(0) rotateX(0) scale(1)", filter: "none", opacity: 1 }
  ], { duration: seen ? 800 : 1350, delay: 40, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" }).finished.then(() => {
    pk.classList.add("landed"); if (state === "enter") goReady(performance.now());
    // landing: a soft bounce, the smoke is pushed away, a ring of light
    pk.animate([{ transform: "scale(1,1)" }, { transform: "scale(1.04,.96)" }, { transform: "scale(.99,1.01)" }, { transform: "scale(1,1)" }], { duration: 520, easing: "ease-out", composite: "add" });
    mu = [0, 0]; mStr = 1.4;
    const r = pk.getBoundingClientRect();
    for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, sp = (2 + Math.random() * 6) * kP;
      sparks.push({ x: (r.left + r.width / 2 + Math.cos(a) * r.width * .5) * kP, y: (r.top + r.height / 2 + Math.sin(a) * r.height * .5) * kP, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: 0, m: 34 + Math.random() * 26, c: (Math.random() * PCOLS.length) | 0, s: (1.2 + Math.random() * 2) * kP, g: .04 }); }
  }).catch(() => {}); };

  function goReady(now){ state = "ready"; tReady = now; el.classList.add("ready"); prepPrizeSoon(); }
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
    pk.style.transformOrigin = `50% ${SH}px`; pk.classList.add("diving");      // the print, shadow and beams go: only the light inside stays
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
      // each word rushes past; it is gone before it fills the screen (a screen-sized white word would hide the star)
      w.animate([{ transform: C + "scale(.06)", opacity: 0 }, { transform: C + "scale(.5)", opacity: 1, offset: .35 }, { transform: C + (last ? "scale(1.05)" : "scale(1.4)"), opacity: 1, offset: last ? .62 : .7 }, { transform: C + (last ? "scale(2.6)" : "scale(3.2)"), opacity: 0, offset: .9 }, { transform: C + (last ? "scale(3.2)" : "scale(4)"), opacity: 0 }],
        { duration: last ? 600 : 440, easing: "cubic-bezier(.3,.1,.85,.4)", fill: "forwards" });
      setTimeout(() => { sfx.thump(); vib(last ? [10, 20, 30] : 12); }, last ? 280 : 190);
      tun.next++;
    }
  }
  // ...and the point explodes into a new universe, with the site born inside the shockwave
  function bigBang(now){
    showPrize();                                        // the gift scene is already behind the shockwave: the shop stays hidden until "Claim"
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
    showPrize();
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
  const size = () => { if (!gl) return; const k = Math.min(devicePixelRatio || 1, 2) * (innerWidth < 700 ? .44 : .55) * QUAL;
    intro.cv.width = Math.ceil(innerWidth * k); intro.cv.height = Math.ceil(innerHeight * k);
    gl.viewport(0, 0, intro.cv.width, intro.cv.height); sizeP(); };
  size(); addEventListener("resize", size);
  if (!gl) el.classList.add("nogl");
  TP = makeTunnel(); BP = TP && makeBang();
  let lastNow = t0, frames = 0; const gov = governor();
  const specEl = pk.querySelector(".pk-spec"); let lastPct = -1, tick = 0, pkRect = null;
  (function frame(now){
    if (introDone) return;
    requestAnimationFrame(frame);
    try { step(now); } catch (err) { console.error(err); if (state === "open") finishIntro(); }
  })(t0);
  let teased = false;
  function step(now){
    tick++;
    const dt = Math.min(64, now - lastNow); lastNow = now;
    const el_ms = now - t0;
    if (!flown) { calm = dt < 24 ? calm + 1 : 0; if (calm >= 3 || el_ms > 1200) flyIn(); }
    if (gl && ++frames > 6) gov(dt, size);
    if (state === "ready" && !dragging) {
      // a tease every few seconds: the strip starts to tear at the corner and lifts a little, a glint runs along the perforation,
      // then it settles back. It shows what to do, on the pack itself.
      const since = now - tReady - 900, per = 3600, ph = since > 0 ? (since % per) / 900 : 2;
      const gl = pk.querySelector("#pk-glint");
      if (ph < 1) {
        const e = Math.pow(Math.sin(Math.PI * ph), 2) * .075;
        clipFor(e); teased = true;
        sa.style.transformOrigin = `${(e * W).toFixed(1)}px ${SH}px`;
        sa.style.transform = `rotate(${(-e * 70).toFixed(2)}deg) translateY(${(-e * 34).toFixed(1)}px)`;
        if (ph < .5 && pkRect && Math.random() < .55) { const r = pkRect, hx = (r.left + e * r.width) * kP, hy = (r.top + jagY(e * W) * (r.height / H)) * kP;
          sparks.push({ x: hx, y: hy, vx: (Math.random() * 3 - .5) * kP, vy: (Math.random() - .8) * 4 * kP, l: 0, m: 18 + Math.random() * 14, c: (Math.random() * PCOLS.length) | 0, s: (1.2 + Math.random() * 1.6) * kP }); }
        if (gl) { gl.style.opacity = Math.min(1, ph * 4, (1 - ph) * 3).toFixed(2); gl.firstChild.style.left = `${(ph * 108 - 18).toFixed(1)}%`; }
        if (ph < .02 || !pkRect) pkRect = pk.getBoundingClientRect();
      } else if (teased) { teased = false; clipFor(0); sa.style.transform = ""; if (gl) gl.style.opacity = 0; }
    }
    if (state === "tearing") {
      if (teased) { teased = false; const gl = pk.querySelector("#pk-glint"); if (gl) gl.style.opacity = 0; }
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
      if (HOLO && !diving) { HOLO.draw(tt, ry / 12 + Math.sin(tt * .5) * .4, rx / 10); if (state !== "open" && tick % (state === "tearing" ? 2 : 8) === 0) paintStrips(); }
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
  setTimeout(() => { if (!$("prize")) liftCurtain(); }, 1500);     // never leave the shop covered if the gift scene isn't there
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
    draw(t, x, y){ gl.uniform2f(uR, cv.width, cv.height); gl.uniform1f(uT, t); gl.uniform2f(uTl, x, y); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
    free(){ try { const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } catch {} }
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
  // the reverb's room, written a slice per frame (one pass in a single go costs a phone a few dropped frames)
  function impulse(sec, decay, done){
    const len = Math.floor(AC.sampleRate * sec), buf = AC.createBuffer(2, len, AC.sampleRate), D = [buf.getChannelData(0), buf.getChannelData(1)], lp = [0, 0], SL = 12000;
    let i = 0; const att = AC.sampleRate * .012;
    (function slice(){
      const e = Math.min(len, i + SL);
      for (let ch = 0; ch < 2; ch++) { const d = D[ch]; let l = lp[ch];
        for (let k = i; k < e; k++) { const t = k / len, damp = .55 + .4 * t;          // darker as it fades, like a real room
          l = l * damp + (Math.random() * 2 - 1) * (1 - damp); d[k] = l * Math.pow(1 - t, decay) * (k < att ? k / att : 1); }
        lp[ch] = l; }
      i = e; if (i < len) requestAnimationFrame(() => setTimeout(slice, 0)); else done(buf);
    })();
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
        const conv = AC.createConvolver(); setTimeout(() => { try { impulse(2.4, 2.6, b => { try { conv.buffer = b; } catch {} }); } catch {} }, 60);   // built after the touch, not under the finger
        verb = AC.createGain(); verb.gain.value = .9;
        const ret = AC.createGain(); ret.gain.value = .32;
        verb.connect(conv); conv.connect(ret); ret.connect(out);
        noise = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);           // one looping second of noise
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
    src.start(t, Math.random() * .9); src.stop(t + dur * 1.5 + .05);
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
/* A plain dark curtain under everything while a gift is on offer: whatever happens (a slow phone, an error), the shop never shows
   before the visitor taps "Claim". It goes when the gift is taken, or — if the gift scene can't run — once the intro is over. */
let curtain = null;
function dropCurtain(){ if (curtain || !document.body) return; curtain = document.createElement("div"); curtain.id = "pzCurtain";
  curtain.style.cssText = "position:fixed;inset:0;z-index:58;background:#09090B;pointer-events:none"; document.body.appendChild(curtain); }
function liftCurtain(delay){ const c = curtain; if (!c) return; curtain = null;
  c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, delay: delay || 0, easing: "ease-out", fill: "forwards" }).finished.then(() => c.remove(), () => c.remove()); }
let PZ = null;                                            // the gift scene, built ahead of time: { start }
let PZB = null, PZX = false;                             // the build in progress (a generator); PZX: it failed, don't retry
function pzStep(all){                                     // one step (or, when the scene is needed now, all that is left)
  if (PZ || PZX || !O.prize) return PZ;
  try { if (!PZB) PZB = runPrize(O.prize); let r; do r = PZB.next(); while (all && !r.done); if (r.done) { PZ = r.value; PZB = null; } }
  catch (e) { console.error(e); PZ = null; PZB = null; PZX = true; const n = $("prize"); if (n) n.remove(); return null; }
  return PZ;
}
function prepPrize(){ return pzStep(true); }
/* built a piece at a time while the pack waits for the swipe: one step per frame, each well under a frame's budget */
function prepPrizeSoon(){ if (!O.prize || PZ || PZB) return;
  const go = () => { if (PZ || !O.prize || prizeShown) return; pzStep(false); if (PZB) requestAnimationFrame(() => setTimeout(go, 0)); };
  setTimeout(go, 350); }
function showPrize(){
  const P = O.prize; if (!P || prizeShown) return; prizeShown = true;
  const z = prepPrize(); if (z) { try { z.start(); return; } catch (e) { console.error(e); } }
  const n = $("prize"); if (n) n.remove(); liftCurtain(); try { P.claim(true, GIFTS[0]); } catch {}
}
/* the gifts on the drum: universal, each one real (the shop applies whichever comes up). w = how often it comes up. */
const GIFTS = [
  { id: "ship", type: "ship", value: 0, big: "Free<br>delivery", title: "Free delivery", w: 50 },
  { id: "pct10", type: "pct", value: 10, big: "10%<br>off", title: "10% off", w: 30 },
  { id: "eur5", type: "eur", value: 5, big: "€5<br>off", title: "€5 off", w: 15 },
  { id: "pct15", type: "pct", value: 15, big: "15%<br>off", title: "15% off", w: 5 },
];
/* each gift has its own foil, so they tell apart at a glance while the reel turns: a colour the holo is dipped in, the ink, and a big
   embossed sign (a van, %, €). Gifts the shop adds itself take the looks in turn. */
const LOOKS = {
  ship:  { tint: "#2FC7A4", deep: "#0E5A4C", ink: "#04261F", mark: "van" },
  pct10: { tint: "#F06BAA", deep: "#7A1E4E", ink: "#3A0722", mark: "%" },
  eur5:  { tint: "#5C8FF2", deep: "#1C3A8C", ink: "#061536", mark: "€" },
  pct15: { tint: "#9B6BFF", deep: "#1A1030", ink: "#F3EAFF", mark: "%", dark: true },
};
const LOOK_LIST = Object.values(LOOKS);
const lookOf = (g, i) => LOOKS[g.id] || (g.type === "ship" ? LOOKS.ship : g.type === "eur" ? LOOKS.eur5 : LOOK_LIST[i % LOOK_LIST.length]);
const VAN = '<svg viewBox="0 0 64 40" fill="currentColor"><path d="M2 6a4 4 0 0 1 4-4h30a4 4 0 0 1 4 4v4h9.5a4 4 0 0 1 3.3 1.7l6.5 9.4a4 4 0 0 1 .7 2.3V30a4 4 0 0 1-4 4h-2.2a7 7 0 0 0-13.6 0H23.8a7 7 0 0 0-13.6 0H6a4 4 0 0 1-4-4zm40 9v8h14l-5.4-8zM17 32a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm30 0a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z"/></svg>';
const pickGift = list => { const sum = list.reduce((s, g) => s + g.w, 0); let r = Math.random() * sum; for (const g of list) { r -= g.w; if (r < 0) return g; } return list[0]; };
function* runPrize(P){                                // a generator: it is built in small steps between frames, so nothing stutters
  const G = (P.gifts && P.gifts.length ? P.gifts : GIFTS).map(g => ({ ...g, big: tx("shop.prize.g." + g.id, g.big), title: tx("shop.prize.t." + g.id, g.title) }));
  // ---- sizes ----
  const CW = Math.round(Math.min(innerWidth * .4, 172, innerHeight * .23)), CH = Math.round(CW * 1.42);
  const N = 72, A = .44, STEPPX = CW * 1.12, RAD = STEPPX / A, SPAN = 3.4;
  // a pattern where two neighbours never show the same gift
  const kindOf = []; for (let i = 0; i < N; i++) { let k, tries = 0;   // with one or two gifts the rule is relaxed, so this always ends
    do { k = (Math.random() * G.length) | 0; } while (++tries < 30 && (G.length > 1 && i && k === kindOf[i - 1] || G.length > 2 && i > 1 && k === kindOf[i - 2])); kindOf.push(k); }
  // ---- the foil, painted ONCE: a few holographic variants and a gold one, used as plain images (nothing is redrawn while it spins) ----
  const hc = document.createElement("canvas"), H = makeHolo(hc), kH = Math.min(devicePixelRatio || 1, 2);
  const bake = (j, gold, tint) => {
    const c = document.createElement("canvas"); c.width = Math.round(CW * kH); c.height = Math.round(CH * kH); const x = c.getContext("2d");
    if (H) { H.draw(2 + j * 1.7, -1 + j * .45, Math.sin(j) * .4); x.drawImage(hc, 0, 0, c.width, c.height); } else { const g = x.createLinearGradient(0, 0, c.width, c.height); ["#FFB3D9", "#FFE7A3", "#B8FFD9", "#A8DCFF", "#D4B8FF"].forEach((k, i) => g.addColorStop(i / 4, k)); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); }
    if (tint) {                                                    // the holo keeps its shimmer, in this gift's colour
      x.globalCompositeOperation = "color"; x.globalAlpha = tint.dark ? .9 : .72; x.fillStyle = tint.tint; x.fillRect(0, 0, c.width, c.height);
      x.globalAlpha = 1; x.globalCompositeOperation = "multiply";
      const g = x.createLinearGradient(0, 0, c.width * .8, c.height); g.addColorStop(0, "#FFFFFF"); g.addColorStop(.55, tint.dark ? tint.deep : "#EDEDED"); g.addColorStop(1, tint.deep);
      x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
      if (tint.dark) { x.fillStyle = tint.deep; x.globalAlpha = .55; x.fillRect(0, 0, c.width, c.height); x.globalAlpha = 1;
        x.globalCompositeOperation = "lighter"; for (let i = 0; i < c.width * c.height / 300; i++) { const r = Math.random() * 1.2 * kH; x.fillStyle = i % 3 ? "rgba(200,170,255,.45)" : "rgba(255,255,255,.6)"; x.fillRect(Math.random() * c.width, Math.random() * c.height, r, r); } }
      x.globalCompositeOperation = "source-over";
    }
    if (gold) {
      x.globalCompositeOperation = "saturation"; x.fillStyle = "#808080"; x.fillRect(0, 0, c.width, c.height);      // grey foil...
      x.globalCompositeOperation = "multiply"; const g = x.createLinearGradient(0, 0, c.width, c.height);            // ...dipped in gold
      g.addColorStop(0, "#F7D58C"); g.addColorStop(.38, "#C99436"); g.addColorStop(.62, "#EBC26E"); g.addColorStop(1, "#A8742A"); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
      x.globalCompositeOperation = "source-over";
    }
    return c.toDataURL("image/jpeg", .9);
  };
  if (H) H.size(CW, CH);
  yield;
  const looks = [...new Set(G.map(lookOf))], IMG = {};               // two foil variants per look, each painted in its own step
  for (let li = 0; li < looks.length; li++) for (let v = 0; v < 2; v++) { IMG[`--pzf${li}${v}`] = bake(v ? 3 : li ? 2 : 0, false, looks[li]); yield; }
  // real gold, painted from scratch: metal bands, a brushed grain, glitter, a bright corner and darker edges
  const GOLD = (() => {
    const c = document.createElement("canvas"), w = c.width = Math.round(CW * kH), h = c.height = Math.round(CH * kH), x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, w * .9, h);
    [[0, "#9A6A1C"], [.14, "#F3CF77"], [.26, "#FFF4CF"], [.38, "#E2AE46"], [.52, "#B37A22"], [.64, "#F6D888"], [.76, "#FFEBB3"], [.88, "#D39A34"], [1, "#8E5F18"]].forEach(([o, k]) => g.addColorStop(o, k));
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < h * 1.6; i++) {                                     // brushed metal
      const y = Math.random() * h * 1.4 - h * .2, a = Math.random() * .09;
      x.strokeStyle = Math.random() < .5 ? `rgba(255,250,230,${a})` : `rgba(90,55,10,${a * .8})`; x.lineWidth = .5 + Math.random() * kH;
      x.beginPath(); x.moveTo(0, y); x.lineTo(w, y + w * .18); x.stroke();
    }
    x.globalCompositeOperation = "lighter";                                 // glitter
    for (let i = 0; i < w * h / 260; i++) { const r = Math.random() * 1.1 * kH; x.fillStyle = ["rgba(255,255,255,.55)", "rgba(255,226,170,.5)", "rgba(255,190,230,.35)", "rgba(170,230,255,.35)"][i % 4]; x.fillRect(Math.random() * w, Math.random() * h, r, r); }
    const hl = x.createRadialGradient(w * .28, h * .18, 0, w * .28, h * .18, w * .9); hl.addColorStop(0, "rgba(255,248,225,.55)"); hl.addColorStop(.45, "rgba(255,236,190,.12)"); hl.addColorStop(1, "rgba(255,236,190,0)");
    x.fillStyle = hl; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = "source-over";
    const v = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.max(w, h) * .75); v.addColorStop(0, "rgba(60,35,5,0)"); v.addColorStop(1, "rgba(60,35,5,.38)");
    x.fillStyle = v; x.fillRect(0, 0, w, h);
    return c.toDataURL("image/jpeg", .92);
  })();
  IMG["--pzgold"] = GOLD;
  if (H) H.free();
  yield;                                    // the foil is baked: give the graphics context back (phones allow only a few)
  const store = esc(STORE_NAME);
  const face = (g, i, gold) => { const L = lookOf(g, G.indexOf(g)), li = looks.indexOf(L);
    return `<div class="pz-side ${gold ? "pz-front" : "pz-back" + (L.dark ? " pz-dark" : "")}" style="background-image:var(${gold ? "--pzgold" : `--pzf${li}${i % 2}`});--ink:${gold ? "#3A2405" : L.ink}"><div class="pz-pillow"></div><div class="pz-perf"></div>
      <i class="pz-mark${L.mark === "van" ? " pz-van" : ""}">${L.mark === "van" ? VAN : L.mark}</i>
      <div class="pz-print"><small class="pz-top">${tx("shop.prize.card_k", "Welcome gift")}</small><b class="pz-logo">${g.big}</b><span class="pz-rule"></span><small>${tx("shop.prize.card_f", "First order")}</small><small class="pz-no">${gold ? store : "Nº " + String(i + 1).padStart(3, "0")}</small></div>
      <div class="pz-sheen"><i></i></div>${gold ? "" : '<div class="pz-dim"></div>'}</div>`; };
  let cards = "";
  for (let i = 0; i < N; i++) cards += `<div class="pz-card"><div class="pz-in">${face(G[kindOf[i]], i)}</div></div>`;
  const el = document.createElement("div"); el.id = "prize"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", tx("shop.prize.won", "Your welcome gift"));
  el.style.setProperty("--cw", CW + "px"); el.style.setProperty("--ch", CH + "px");
  for (const k in IMG) el.style.setProperty(k, `url(${IMG[k]})`);
  const decoded = Object.values(IMG).map(u => { const im = new Image(); im.src = u; if (im.decode) im.decode().catch(() => {}); return im; });   // unpacked now, not on the first frame it shows
  el.innerHTML = `<canvas class="pz-smoke"></canvas><div class="pz-vig"></div>
    <div class="pz-stage">
      <div class="pz-kick" id="pzKick">${tx("shop.prize.spinning", "Choosing your welcome gift")}</div>
      <div class="pz-drum"><div class="pz-spot"></div><div class="pz-floor"></div><div class="pz-reel">${cards}</div>
        <div class="pz-hint"><div class="gx gx-l2r"><span class="gx-t" data-t="${tx("shop.prize.swipe", "Swipe to spin")}">${tx("shop.prize.swipe", "Swipe to spin")}</span><span class="gx-l"><i></i></span></div></div></div>
      <div class="pz-res" aria-live="polite">
        <div class="pz-k">${tx("shop.prize.kicker", "Unlocked for you")}</div>
        <h2 class="pz-t"></h2>
        <p class="pz-s">${tx("shop.prize.sub", "on your <b>first order</b>. Already in your bag, nothing to type.")}</p>
        <button class="pz-cta" type="button">${tx("shop.prize.cta", "Claim & start shopping")}</button>
      </div>
    </div><div class="pz-flash"></div><canvas class="pz-fx"></canvas>`;
  el.style.visibility = "hidden"; document.body.appendChild(el);
  yield;
  const q = c => el.querySelector(c);
  const spot = q(".pz-spot"); let spotO = -1;
  const kick = q("#pzKick"), drum = q(".pz-drum"), reel = q(".pz-reel"), res = q(".pz-res"), cta = q(".pz-cta"), flash = q(".pz-flash"), hint = q(".pz-hint");
  const C = [...reel.children].map(c => ({ el: c, sheen: c.querySelector(".pz-sheen i"), dim: c.querySelector(".pz-dim") }));
  let WIN = -1, WC = null, WIN_IN = null, WB = null, WF = null, gift = null, flipAt = 0, frontOn = false, swayAt = 0, gloss = null, pop = 0, burstDone = false, cx = 0, cy = 0;
  const CHG = 700, FLIP = 1100;                                   // the card gathers light, then turns over
  const decide = i => { WIN = i; WC = C[i].el; WIN_IN = WC.querySelector(".pz-in"); WB = WC.querySelector(".pz-back");
    const fh = document.createElement("div"); fh.innerHTML = face(gift, i, true); WF = fh.firstElementChild; WF.style.visibility = "hidden"; WIN_IN.appendChild(WF); gloss = WF.querySelector(".pz-sheen i"); };
  yield;
  // ---- the smoke: the same shader as behind the pack ----
  const sm = q(".pz-smoke"), S = makeGL(sm), sgl = S && S.gl;
  const kS0 = Math.min(devicePixelRatio || 1, 2) * (innerWidth < 700 ? .4 : .5); const gov = governor();
  const sizeS = () => { if (!sgl) return; const kS = kS0 * QUAL; sm.width = Math.ceil(innerWidth * kS); sm.height = Math.ceil(innerHeight * kS); sgl.viewport(0, 0, sm.width, sm.height); };
  sizeS();
  let smokeA = 0, mu = [0, .05], mStr = 0;
  const drawSmoke = now => { if (!sgl) return;
    sgl.uniform2f(S.ur, sm.width, sm.height); sgl.uniform2f(S.um, mu[0], mu[1]); sgl.uniform1f(S.ums, mStr);
    sgl.uniform1f(S.ut, now / 1000 + 3); sgl.uniform1f(S.ua, smokeA);
    sgl.uniform1f(S.utl, -9999); sgl.uniform1f(S.uamp, 0); sgl.uniform1f(S.utx, 0); sgl.uniform1f(S.usep, 0); sgl.uniform1f(S.upf, 0); sgl.uniform1f(S.uk, 1);
    sgl.drawArrays(sgl.TRIANGLE_STRIP, 0, 4); };
  yield;
  // ---- glow sparks, like the intro's ----
  const fx = q(".pz-fx"), kF = Math.min(devicePixelRatio || 1, 2), fxx = fx.getContext("2d"), SPR = PCOLS.map(glowSprite), sparks = [], motes = [];
  const sizeF = () => { fx.width = Math.round(innerWidth * kF); fx.height = Math.round(innerHeight * kF); }; sizeF();
  for (let i = 0; i < 18; i++) motes.push({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, z: .3 + Math.random() * .7, c: (Math.random() * 6) | 0, p: Math.random() * 6 });
  let spd = 0;
  const drawFx = now => {
    fxx.setTransform(kF, 0, 0, kF, 0, 0); fxx.clearRect(0, 0, innerWidth, innerHeight); fxx.globalCompositeOperation = "lighter";
    for (const m of motes) { m.y -= .18 * m.z + spd * 2.2 * m.z; m.x += Math.sin(now / 1400 + m.p) * .15; if (m.y < -10) { m.y = innerHeight + 10; m.x = Math.random() * innerWidth; }
      const z = 2 + m.z * 4; fxx.globalAlpha = (.18 + .3 * m.z) * (.6 + .4 * Math.sin(now / 700 + m.p)); fxx.drawImage(SPR[m.c], m.x - z, m.y - z, z * 2, z * 2); }
    for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.vy += p.g; p.vx *= .975; p.vy *= .985; p.x += p.vx; p.y += p.vy; p.l++;
      if (p.l > p.m) { sparks.splice(i, 1); continue; } fxx.globalAlpha = 1 - p.l / p.m; const z = p.s * 4; fxx.drawImage(SPR[p.c], p.x - z / 2, p.y - z / 2, z, z); }
    fxx.globalAlpha = 1; fxx.globalCompositeOperation = "source-over"; };
  const spray = (x, y, n, sp, up) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (1 + Math.random() * sp);
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (up || 0), g: .035, l: 0, m: 50 + Math.random() * 50, c: (Math.random() * 6) | 0, s: 1.2 + Math.random() * 2.2 }); } };
  // ---- place the drum: only transforms and opacity change per frame (the phone's compositor does the rest) ----
  const shown = new Set(); let lift = 0, spread = 0, landed = false;
  function place(pos, now){
    const lo = Math.max(0, Math.floor(pos - SPAN)), hi = Math.min(N - 1, Math.ceil(pos + SPAN)), t = now / 1000;
    for (const i of shown) if (i < lo || i > hi) { C[i].el.style.visibility = "hidden"; shown.delete(i); }
    for (let i = lo; i <= hi; i++) {
      const d = i - pos, a = d * A, c = C[i], ad = Math.abs(d);
      if (ad > SPAN) continue;
      if (!shown.has(i)) { c.el.style.visibility = "visible"; shown.add(i); }
      const zl = i === WIN ? lift : 0, sp = i === WIN ? 0 : Math.sign(d) * spread;
      c.el.style.transform = `translate3d(${(Math.sin(a) * RAD + sp * CW * .55).toFixed(2)}px,${(Math.sin(t * 1.3 + i) * 3 * (1 - spd)).toFixed(2)}px,${((Math.cos(a) - 1) * RAD + zl * 90 - Math.abs(sp) * 140).toFixed(2)}px) rotateY(${(a * 57.2958).toFixed(3)}deg) scale(${(1 + zl * .16 + (i === WIN ? pop : 0)).toFixed(4)})`;
      c.sheen.style.transform = `translate3d(${(-d * 70).toFixed(1)}%,0,0)`;
      if (c.dim) c.dim.style.opacity = Math.min(.84, ad * .34 + (landed && i !== WIN ? .7 : 0)).toFixed(3);
    }
  }
  // ---- arrival (when started) ----
  function arrive(){
  kick.animate([{ opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0)" }], { duration: 900, delay: 700, easing: "ease-out", fill: "forwards" });
  drum.animate([{ opacity: 0, transform: "translateY(30px) scale(.86)" }, { opacity: 1, transform: "none" }], { duration: 1300, delay: 250, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
  }
  // ---- motion: a real flywheel. Your flick sets the speed; friction brings it down along one smooth curve to the chosen card ----
  const START = 30.3, OVER = .34, AUTO = 6600, K = 2.6;   // AUTO: spins by itself if no swipe comes (time to read the hint and watch the ghost flick)
  let pos = START, phase = "wait", lastTile = Math.round(START), lastSnd = 0, tBorn = performance.now();
  let p0 = 0, D = 0, T = 1, t0 = 0, dir = 1, end = 0, tHold = 0, tSet = 0, prevPos = START, prevNow = tBorn, drag = null, vel = 0;
  function launch(v){
    if (phase !== "wait" && phase !== "drag") return;
    dir = v < 0 ? -1 : 1; const sp = Math.min(26, Math.max(10, Math.abs(v)));
    gift = pickGift(G);                                            // the prize is drawn honestly by weight...
    const want = pos + dir * Math.max(12, sp * 1.3);              // ...and the drum stops on the nearest card that shows it
    let best = -1; for (let i = 5; i < N - 5; i++) if (G[kindOf[i]] === gift && (best < 0 || Math.abs(i - want) < Math.abs(best - want)) && (i - pos) * dir > 9) best = i;
    if (best < 0) { best = Math.max(5, Math.min(N - 6, Math.round(want))); kindOf[best] = G.indexOf(gift);
      const c = C[best]; c.el.querySelector(".pz-in").innerHTML = face(gift, best); c.sheen = c.el.querySelector(".pz-sheen i"); c.dim = c.el.querySelector(".pz-dim"); }
    decide(best);
    end = WIN + dir * OVER; p0 = pos; D = end - p0;
    T = Math.min(6800, Math.max(4200, Math.abs(D) * K / sp * 1000)); t0 = performance.now();
    phase = "spin"; sfx.riser(T / 1000 + .4); vib(8);
    hint.animate([{ opacity: getComputedStyle(hint).opacity }, { opacity: 0 }], { duration: 300, fill: "forwards" });
  }
  function tickSound(now, v){
    const ti = Math.round(pos); if (ti === lastTile) return; lastTile = ti;
    if (now - lastSnd < 42) return;                               // never machine-gun the audio: it would stutter on a phone
    const gap = now - lastSnd; lastSnd = now; const slow = 1 - Math.min(1, v / 22);
    sfx.clack(.15 + slow * .75); if (gap > 140) vib(slow > .7 ? 6 : 3);
  }
  function frame(now){
    if (!el.isConnected) return;
    requestAnimationFrame(frame);
    gov(now - prevNow, sizeS);
    smokeA = Math.min(1, (now - tBorn) / 900); mStr *= .95;
    if (phase === "wait") {
      pos += Math.min(50, now - prevNow) / 1000 * .22;
      { const since = now - tBorn - 1700, ph = since > 0 ? (since % 3200) / 3200 : 1;   // a nudge: a quick little push forward, then the slow drift again
        if (ph < .3) pos += Math.min(50, now - prevNow) / 1000 * 1.9 * Math.sin(Math.PI * ph / .3); }
      if (now - tBorn > AUTO + 900) launch(16);
    } else if (phase === "drag") {
      // the finger leads; the drum follows a hair behind, so it never jitters
      pos += (drag.target - pos) * .45;
    } else if (phase === "spin") {
      const u = Math.min(1, (now - t0) / T); pos = p0 + D * (1 - Math.pow(1 - u, K));
      if (u >= 1) { phase = "hold"; tHold = now; }
    } else if (phase === "hold") {
      pos = end;
      if (now - tHold > 380) { phase = "settle"; tSet = now; sfx.clack(.95); vib(10); }
    } else if (phase === "settle") {
      const t = now - tSet; pos = WIN + (end - WIN) * Math.exp(-t / 120) * Math.cos(t / 70);
      if (t > 600) { phase = "won"; pos = WIN; reveal(now); }
    } else pos = WIN;
    const dt = Math.max(1, now - prevNow), v = Math.abs(pos - prevPos) / dt * 1000; prevPos = pos; prevNow = now;
    vel += (v - vel) * .25; spd += (Math.min(1, vel / 18) - spd) * .12;
    if (phase === "spin" || phase === "drag" || phase === "settle") tickSound(now, vel);
    // the spotlight brightens as the drum slows: its own opacity only (a variable on the drum would restyle all 72 cards every frame)
    const so = Math.min(1, phase === "hold" ? 1 : .5 + (1 - spd) * .45); if (Math.abs(so - spotO) > .004) { spotO = so; spot.style.opacity = so.toFixed(3); }
    place(pos, now);
    if (flipAt) {
      const tt = now - flipAt;
      if (tt < 0) {
        // the charge: the card trembles harder and harder while light is drawn into it
        const k = 1 + tt / CHG, j = k * k;
        WIN_IN.style.transform = `rotateZ(${(Math.sin(now / 21) * 1.8 * j).toFixed(2)}deg) translate3d(${(Math.sin(now / 15) * 1.6 * j).toFixed(2)}px,${(Math.cos(now / 19) * j).toFixed(2)}px,0)`;
        const n = Math.random() < .4 + j ? 1 + (j * 2 | 0) : 0;
        for (let m = 0; m < n; m++) { const a = Math.random() * 6.283, R = 110 + Math.random() * 110, v = R / 19;
          sparks.push({ x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, vx: -Math.cos(a) * v, vy: -Math.sin(a) * v, g: 0, l: 0, m: 24, c: (Math.random() * 6) | 0, s: 1 + Math.random() * 1.6 }); }
      } else {
        // one quick turn with a little overshoot; the light bursts out the moment the gold side faces you
        const t = Math.min(1, tt / FLIP), io = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
        const ang = t < .55 ? 196 * io(t / .55) : 196 - 16 * io((t - .55) / .45);
        WIN_IN.style.transform = `rotateY(${ang.toFixed(2)}deg)`;
        const f = ang > 90; if (f !== frontOn) { frontOn = f; WB.style.visibility = f ? "hidden" : "visible"; WF.style.visibility = f ? "visible" : "hidden"; }
        if (f && !burstDone) { burstDone = true; burst(); }
        if (t >= 1) { flipAt = 0; swayAt = now; }
      }
    }
    if (pop > .001) pop *= .9; else pop = 0;
    if (swayAt) { const k = Math.min(1, (now - swayAt) / 900), a = Math.sin((now - swayAt) / 1300) * 9 * k, b = Math.sin((now - swayAt) / 1700 + 1) * 4 * k;
      WIN_IN.style.transform = `rotateY(${(180 + a).toFixed(2)}deg) rotateX(${b.toFixed(2)}deg)`;
      if (gloss) gloss.style.transform = `translate3d(${(a * 9).toFixed(1)}%,0,0)`; }
    drawSmoke(now); drawFx(now);
  }
  // ---- the reveal ----
  function reveal(){
    if (landed || !el.isConnected) return; landed = true; el.classList.add("won");
    kick.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: "forwards" }).finished.then(() => { kick.textContent = tx("shop.prize.won", "Your welcome gift"); kick.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, fill: "forwards" }); });
    const t1 = performance.now();
    (function up(n){ let k = Math.min(1, (n - t1) / 750); k = 1 - Math.pow(1 - k, 3); lift = k; spread = k; if (k < 1 && el.isConnected) requestAnimationFrame(up); })(t1);
    const dr = drum.getBoundingClientRect(); cx = dr.left + dr.width / 2; cy = dr.top + dr.height / 2;
    WC.classList.add("flipping"); sfx.charge(); vib(6); flipAt = performance.now() + CHG;
    q(".pz-t").innerHTML = esc(gift.title).split("").map(c => c === " " ? '<span class="sp"></span>' : `<span class="ch">${c}</span>`).join("");
  }
  function burst(){
    if (!el.isConnected) return;
    WC.classList.remove("flipping"); WC.classList.add("lit"); pop = .1;
    const r = WC.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    sfx.pop(); setTimeout(() => sfx.reveal(), 140); setTimeout(() => sfx.sparkle(), 420); vib([24, 40, 70]);
    flash.style.setProperty("--fx", x + "px"); flash.style.setProperty("--fy", y + "px");
    flash.animate([{ opacity: 0 }, { opacity: 1, offset: .1 }, { opacity: 0 }], { duration: 1100, easing: "ease-out" });
    for (const [d, sc] of [[0, 90], [140, 60]]) { const ring = document.createElement("div"); ring.className = "pz-ring"; ring.style.left = x + "px"; ring.style.top = y + "px"; el.appendChild(ring);
      ring.animate([{ transform: "scale(.5)", opacity: 1 }, { transform: `scale(${Math.hypot(innerWidth, innerHeight) / sc})`, opacity: 0 }], { duration: 1300, delay: d, easing: "cubic-bezier(.1,.7,.3,1)", fill: "backwards" }).finished.then(() => ring.remove()); }
    spray(x, y, 110, 7, 1.5); for (let k = 0; k < 40; k++) spray(r.left + Math.random() * r.width, Math.random() < .5 ? r.top : r.bottom, 1, 2, 1);
    el.animate([{ transform: "none" }, { transform: "translate(-4px,3px)" }, { transform: "translate(3px,-3px)" }, { transform: "none" }], { duration: 260, easing: "ease-out" });
    mu = [0, .05]; mStr = 1.6;
    words();
  }
  function words(){
    const up = (n, d) => n.animate([{ opacity: 0, transform: "translateY(14px)", filter: "blur(8px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }], { duration: 800, delay: d, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
    const n = gift.title.length;
    up(res.querySelector(".pz-k"), 300);
    res.querySelectorAll(".pz-t .ch").forEach((c, i) => c.animate([{ opacity: 0, transform: "translateY(.6em)", filter: "blur(10px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }],
      { duration: 900, delay: 420 + i * 38, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" }));
    up(res.querySelector(".pz-s"), 420 + n * 38 + 160);
    cta.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 800, delay: 420 + n * 38 + 380, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
  }
  // ---- take it: the gold card goes into the bag, the smoke lifts off the shop ----
  let taken = false;
  function take(){
    if (!landed || taken) return; taken = true;
    sfx.reveal(); vib([12, 30, 20]);
    // the gift is written into the shop now, while it is still covered (its page moves, a bar appears: invisible under the scene);
    // the bag's bump and the note come when the card lands (P.arrived)
    const two = typeof P.arrived === "function"; if (two) { try { P.claim(false, gift); } catch (e) { console.error(e); } }
    const r = WC.getBoundingClientRect(), tgt = P.target && P.target(), tr = tgt ? tgt.getBoundingClientRect() : { left: innerWidth - 50, top: 20, width: 36, height: 36 };
    const fly = WF.cloneNode(true); fly.classList.add("pz-fly");
    // the copy keeps the card's own layout size and is scaled up the same way the card is, so its print doesn't reflow (no jump in the text)
    // it also lives outside the card, so it takes along what the card's print inherits from it (centring, type), or the lines would jump left
    { const ic = getComputedStyle(WF); for (const k of ["textAlign", "fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "color", "textTransform"]) fly.style[k] = ic[k]; }
    // its real scale comes from the card's transform (the box on screen is wider than the card: the card sways in 3D), and it starts
    // with the same sway tilt, which then eases out, so the hand-over from the card to its copy is invisible
    const lw = WF.offsetWidth || r.width, lh = WF.offsetHeight || r.height;
    let K = r.width / lw, TY = 0;
    try { const m = new DOMMatrix(getComputedStyle(WC).transform); K = Math.hypot(m.a, m.b) || K;
      const mi = new DOMMatrix(getComputedStyle(WIN_IN).transform); TY = Math.asin(Math.max(-1, Math.min(1, mi.m13))) * 180 / Math.PI; } catch {}
    Object.assign(fly.style, { position: "fixed", inset: "auto", left: (r.left + (r.width - lw) / 2) + "px", top: (r.top + (r.height - lh) / 2) + "px", width: lw + "px", height: lh + "px", transform: `perspective(900px) rotateY(${TY}deg) scale(${K})`, margin: 0, zIndex: 6, visibility: "visible", boxShadow: "0 0 34px rgba(255,231,163,.45),0 18px 40px rgba(0,0,0,.5)" });
    el.appendChild(fly); WC.style.opacity = 0;
    const sc = 26 / r.width;
    q(".pz-stage").animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, easing: "ease-in", fill: "forwards" });
    el.style.background = "transparent";
    for (const n of [sm, q(".pz-vig"), fx]) n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 800, delay: 250, easing: "ease-out", fill: "forwards" });
    liftCurtain(150);
    // ---- the card turns to gold dust and the bag breathes it in ----
    // 1. charge: the card lifts a touch and a bright seam runs along its perforation.
    // 2. dissolve: a front sweeps across the card corner to corner; behind it the card comes apart into thousands of foil grains
    //    (cut from the card's own gold and print, so the dust is the card), which drift up, curl and then stream in a spiral into the bag.
    // 3. inhale: the bag glows brighter with every grain that lands; when the last lands it lets out one clean pulse.
    const CHG = 280, SWEEP = 620, x1 = tr.left + tr.width / 2, y1 = tr.top + tr.height / 2, W = lw * K, Hh = lh * K, RL = r.left + (r.width - W) / 2, RT = r.top + (r.height - Hh) / 2;
    const dpr = Math.min(2, devicePixelRatio || 1), tc = document.createElement("canvas"), tg = tc.getContext("2d");
    tc.width = innerWidth * dpr; tc.height = innerHeight * dpr;
    Object.assign(tc.style, { position: "fixed", inset: 0, width: "100%", height: "100%", zIndex: 2147483000, pointerEvents: "none" });
    document.body.appendChild(tc);
    // the card as pixels: its gold foil and its big print, so every grain carries a real piece of it
    const src = document.createElement("canvas"); src.width = Math.ceil(W); src.height = Math.ceil(Hh); const sg = src.getContext("2d");
    const gim = decoded.find(im => im.src === IMG["--pzgold"]);
    if (gim && gim.complete && gim.naturalWidth) { const k = Math.max(W / gim.naturalWidth, Hh / gim.naturalHeight);
      sg.drawImage(gim, (W - gim.naturalWidth * k) / 2, (Hh - gim.naturalHeight * k) / 2, gim.naturalWidth * k, gim.naturalHeight * k); }
    else { const g = sg.createLinearGradient(0, 0, W, Hh); g.addColorStop(0, "#FFE7A3"); g.addColorStop(.5, "#C9962E"); g.addColorStop(1, "#FFF1C8"); sg.fillStyle = g; sg.fillRect(0, 0, W, Hh); }
    // the print, letter by letter, exactly where the card shows it (same font, size, colour and position), so nothing shifts when it breaks up
    const tf0 = fly.style.transform; fly.style.transform = `scale(${K})`;   // measured flat, then the tilt goes back on
    const fr = fly.getBoundingClientRect(), kx2 = W / fr.width, ky2 = Hh / fr.height;
    const walk = document.createTreeWalker(fly, NodeFilter.SHOW_TEXT), rg = document.createRange();
    for (let nd; (nd = walk.nextNode());) { const pe = nd.parentElement, cs = getComputedStyle(pe), txt = nd.textContent;
      if (!txt.trim() || cs.visibility === "hidden" || +cs.opacity === 0) continue;
      sg.fillStyle = cs.color; sg.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * K}px ${cs.fontFamily}`; sg.textAlign = "center"; sg.textBaseline = "middle";
      const up = cs.textTransform === "uppercase";
      for (let k = 0; k < txt.length; k++) { const ch = up ? txt[k].toUpperCase() : txt[k]; if (!ch.trim()) continue;
        rg.setStart(nd, k); rg.setEnd(nd, k + 1); const q = rg.getBoundingClientRect(); if (!q.width) continue;
        // canvas can't set the condensed width axis the card uses, so each glyph is squeezed to the width it really has on the card
        const mw = sg.measureText(ch).width, ls = (parseFloat(cs.letterSpacing) || 0) * K, sx = mw ? Math.min(1, Math.max(.4, (q.width - ls) / mw)) : 1;
        sg.save(); sg.translate((q.left + q.width / 2 - ls / 2 - fr.left) * kx2, (q.top + q.height / 2 - fr.top) * ky2); sg.scale(sx * kx2, ky2); sg.fillText(ch, 0, 0); sg.restore(); } }
    fly.style.transform = tf0;
    // grains
    const TS = W > 240 ? 5 : 4, cols = Math.ceil(W / TS), rows = Math.ceil(Hh / TS), grains = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const gx = RL + i * TS + TS / 2, gy = RT + j * TS + TS / 2, dg = (i / cols + j / rows) / 2;
      const up = 30 + Math.random() * 90, side = (Math.random() - .5) * 120;
      grains.push({ sx: i * TS, sy: j * TS, x0: gx, y0: gy, at: CHG + (dg + (Math.random() - .5) * .07) * SWEEP,
        cx: gx + side - W * .35, cy: Math.min(gy, y1) - up, dur: 620 + Math.random() * 520, sw: (Math.random() - .5) * 2, ph: Math.random() * 6.28, done: false });
    }
    // each grain gets its tile's colour, quantised to a few shades, so a frame is a handful of fillStyle changes and plain rects
    const px = sg.getImageData(0, 0, src.width, src.height).data, BK = 18, shade = [], sum = [];
    for (let k = 0; k < BK; k++) sum.push([0, 0, 0, 0]);
    for (const g of grains) { const cx2 = Math.min(src.width - 1, g.sx + (TS >> 1)), cy2 = Math.min(src.height - 1, g.sy + (TS >> 1)), o = (cy2 * src.width + cx2) * 4;
      const R = px[o], G2 = px[o + 1], B = px[o + 2], lum = (R * .3 + G2 * .59 + B * .11) / 255; g.b = Math.min(BK - 1, lum * BK | 0);
      const q3 = sum[g.b]; q3[0] += R; q3[1] += G2; q3[2] += B; q3[3]++; }
    for (const q3 of sum) shade.push(q3[3] ? `rgb(${q3[0] / q3[3] | 0},${q3[1] / q3[3] | 0},${q3[2] / q3[3] | 0})` : "#000");
    const byB = Array.from({ length: BK }, () => []); grains.forEach(g => byB[g.b].push(g));
    const gold = glowSprite("#FFE7A3"), white = glowSprite("#FFFFFF"), N = grains.length;
    let got = 0, glow = 0, last = 0, fin = 0;
    fly.style.transition = "none"; fly.style.willChange = "transform, -webkit-mask-image, mask-image";
    const seam = document.createElement("i");
    Object.assign(seam.style, { position: "absolute", left: "6%", right: "6%", top: "13%", height: "2px", borderRadius: "2px", background: "#FFF8E6",
      boxShadow: "0 0 12px 3px rgba(255,231,163,.9)", transform: "scaleX(0)", transformOrigin: "0 50%", zIndex: 9 });
    fly.appendChild(seam);
    seam.animate([{ transform: "scaleX(0)", opacity: 1 }, { transform: "scaleX(1)", opacity: 1, offset: .7 }, { transform: "scaleX(1)", opacity: 0 }], { duration: CHG + 220, easing: "cubic-bezier(.6,0,.2,1)", fill: "forwards" });
    try { sfx.riser && sfx.riser(1.5); } catch {}
    const T0 = performance.now();
    const step = now => {
      const t = now - T0, dt = Math.min(40, now - (last || now)); last = now;
      if (!fin && t > 3200) { for (const g of grains) g.done = true; got = N; }   // safety net: it always lands
      // the card itself: a small lift while charging, then it is eaten by the dissolve front
      if (t < CHG) { const e = 1 - Math.pow(1 - t / CHG, 3); fly.style.transform = `perspective(900px) translate3d(0,${-10 * e}px,0) rotateY(${TY * (1 - e)}deg) scale(${K * (1 + .04 * e)})`; }
      const f = Math.max(0, (t - CHG) / SWEEP) * 1.12 - .04;               // the front, 0 → 1 across the diagonal
      if (f > 0) { const m = `linear-gradient(135deg, transparent ${(f * 100 - 3).toFixed(1)}%, #000 ${(f * 100 + 3).toFixed(1)}%)`;
        fly.style.webkitMaskImage = m; fly.style.maskImage = m; }
      tg.setTransform(dpr, 0, 0, dpr, 0, 0); tg.clearRect(0, 0, innerWidth, innerHeight);
      // the burning edge: a soft line of light riding the front
      if (f > 0 && f < 1.05) { tg.globalCompositeOperation = "lighter";
        for (let k = 0; k < 14; k++) { const v = Math.random(), d = f * (W + Hh);       // a point on the front line x+y = d (in card space)
          let px = Math.min(W, d) - v * Math.min(W, d, Hh, W + Hh - d), py = d - px;
          if (py < 0 || py > Hh) continue; tg.globalAlpha = .6; const z = 10 + Math.random() * 16; tg.drawImage(k % 3 ? gold : white, RL + px - z / 2, RT + py - z / 2, z, z); } }
      // grains
      tg.globalCompositeOperation = "source-over";
      const glints = [];
      for (let bk = 0; bk < BK; bk++) { const L = byB[bk]; if (!L.length) continue; tg.fillStyle = shade[bk]; let a0 = -1;
        for (let k = 0; k < L.length; k++) { const g = L[k]; if (g.done || t < g.at) continue;
          const u = Math.min(1, (t - g.at) / g.dur), e = u * u * (3 - 2 * u) * .35 + Math.pow(u, 2.4) * .65, m = 1 - e;
          const sw = Math.sin(u * 7 + g.ph) * 26 * (1 - u) * g.sw;          // a curl that settles as it nears the bag
          const x = m * m * g.x0 + 2 * m * e * g.cx + e * e * x1 + sw, y = m * m * g.y0 + 2 * m * e * g.cy + e * e * y1 + sw * .5;
          if (u >= 1) { g.done = true; got++; glow = Math.min(1, glow + 40 / N); continue; }
          const z = TS * (1 - .75 * u), a = (1 - u * .3 + .05) * 10 | 0; if (a !== a0) { tg.globalAlpha = a / 10; a0 = a; }
          tg.fillRect(x - z / 2, y - z / 2, z, z);
          if ((g.sx + g.sy) % 9 === 0) glints.push(x, y, u); } }
      tg.globalCompositeOperation = "lighter";
      for (let k = 0; k < glints.length; k += 3) { const u = glints[k + 2]; tg.globalAlpha = .45 * (1 - u * .5); const q2 = 6 + 6 * u; tg.drawImage(gold, glints[k] - q2, glints[k + 1] - q2, q2 * 2, q2 * 2); }
      // the bag breathing in: a glow that grows with every grain landed, and a last pulse
      tg.globalCompositeOperation = "lighter";
      if (glow > .01) { tg.globalAlpha = Math.min(1, glow); const z = 46 + 70 * glow; tg.drawImage(gold, x1 - z / 2, y1 - z / 2, z, z); }
      if (!fin && got >= N * .97) {
        fin = t; for (const g of grains) if (!g.done) { g.done = true; got++; }
        fly.style.opacity = 0; try { sfx.sparkle(); } catch {} vib([10, 20, 30]);
        if (tgt && tgt.animate) tgt.animate([{ transform: "scale(1)" }, { transform: "scale(.86)", offset: .15 },
          { transform: "scale(1.2)", boxShadow: "0 0 34px 4px rgba(255,231,163,.75)", offset: .42 }, { transform: "scale(.97)", offset: .7 }, { transform: "scale(1)" }], { duration: 700, easing: "cubic-bezier(.3,.7,.3,1)" });
        el.style.visibility = "hidden"; try { two ? P.arrived(gift) : P.claim(false, gift); } catch (e) { console.error(e); }
        // the scene is taken down a moment later, in pieces, so the shop's first frames stay smooth
        setTimeout(() => { try { const x = sgl && sgl.getExtension("WEBGL_lose_context"); x && x.loseContext(); } catch {} reel.textContent = ""; setTimeout(() => el.remove(), 250); }, 700);
      }
      if (fin) { const u = Math.min(1, (t - fin) / 560), o = 1 - u; glow = Math.max(0, glow - dt / 380);
        if (u < 1) { tg.globalAlpha = o * .9; tg.strokeStyle = "#FFF4D6"; tg.lineWidth = 1.5 * o + .5; tg.beginPath(); tg.arc(x1, y1, 14 + 60 * (1 - Math.pow(1 - u, 4)), 0, 6.283); tg.stroke();
          tg.globalAlpha = o; tg.drawImage(white, x1 - 20, y1 - 20, 40, 40); } }
      tg.globalAlpha = 1;
      if (!fin || t - fin < 600 || glow > 0) requestAnimationFrame(step); else tc.remove();
    };
    requestAnimationFrame(step);
  }
  cta.addEventListener("click", take);
  // ---- the finger ----
  el.style.touchAction = "none";
  el.addEventListener("pointerdown", e => { sfx.unlock && sfx.unlock(); if (phase !== "wait") return;
    phase = "drag"; drag = { x0: e.clientX, p: pos, target: pos, s: [[performance.now(), pos]] }; try { el.setPointerCapture(e.pointerId); } catch {}
    hint.animate([{ opacity: getComputedStyle(hint).opacity }, { opacity: 0 }], { duration: 250, fill: "forwards" }); });
  el.addEventListener("pointermove", e => { if (phase !== "drag" || !drag) return;
    drag.target = drag.p - (e.clientX - drag.x0) / STEPPX; const n = performance.now(); drag.s.push([n, drag.target]); while (drag.s.length > 2 && n - drag.s[0][0] > 110) drag.s.shift(); });
  const letGo = () => { if (phase !== "drag" || !drag) return;
    const s0 = drag.s[0], s1 = drag.s[drag.s.length - 1], dt = Math.max(16, s1[0] - s0[0]); let v = (s1[1] - s0[1]) / dt * 1000;
    if (Math.abs(v) < 2) v = (v < 0 ? -1 : 1) * 15;
    drag = null; launch(v); };
  el.addEventListener("pointerup", letGo); el.addEventListener("pointercancel", letGo);
  addEventListener("keydown", function k(e){ if ((e.key === "Escape" || e.key === "Enter") && landed) { take(); removeEventListener("keydown", k); } });
  addEventListener("resize", () => { sizeS(); sizeF(); });
  return { start(){
    el.style.visibility = "visible"; tBorn = prevNow = performance.now(); hint.style.animation = "none"; void hint.offsetWidth; hint.style.animation = ""; arrive(); requestAnimationFrame(frame);
    setTimeout(() => { if (!landed && el.isConnected) { if (!gift) gift = pickGift(G); if (WIN < 0) decide(Math.round(pos)); phase = "won"; pos = WIN; reveal(); } }, 20000);   // safety net: it always lands
  } };
}
window.DropIntro = {
  /** Plays the intro over the page. Returns false (and calls done at once) when it can't or shouldn't run. */
  play(opts){
    O = opts || {}; STORE_NAME = O.store || ""; LOGO = O.logo || STORE_NAME;
    if (reduce) { introDone = true; O.done && O.done(); if (O.prize) try { O.prize.claim(true, pickGift(O.prize.gifts && O.prize.gifts.length ? O.prize.gifts : GIFTS)); } catch {} return false; }
    if (O.prize) dropCurtain();
    try { startIntro(); return true; } catch (e) { console.error(e); finishIntro(); return false; }
  },
  skip(){ finishIntro(); },
  /** The intro's looks for the page behind it: the same smoke, holographic foil and glow sparks. */
  fx: {
    reduce,
    /** Live smoke in a canvas. draw(now, brightness 0–1, stirX, stirY, stirStrength); the caller sizes the canvas. */
    smoke(cv){ const S = makeGL(cv); if (!S) return null; const gl = S.gl;
      return { draw(now, a, mx, my, ms){ gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(S.ur, cv.width, cv.height); gl.uniform2f(S.um, mx || 0, my || 0); gl.uniform1f(S.ums, ms || 0);
          gl.uniform1f(S.ut, now / 1000 + 3); gl.uniform1f(S.ua, a); gl.uniform1f(S.utl, -9999); gl.uniform1f(S.uamp, 0); gl.uniform1f(S.utx, 0); gl.uniform1f(S.usep, 0); gl.uniform1f(S.upf, 0); gl.uniform1f(S.uk, 1);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
        free(){ try { const x = gl.getExtension("WEBGL_lose_context"); x && x.loseContext(); } catch {} } }; },
    /** Bakes holographic foil into images (one WebGL context, freed with free()). tint: { tint, deep, dark } dips the holo in a colour. */
    foil(){ const hc = document.createElement("canvas"), H = makeHolo(hc), kk = Math.min(devicePixelRatio || 1, 1.5);
      return { bake(w, h, j, tint){
          const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d");
          if (H) { H.size(w / kk, h / kk); H.draw(2 + j * 1.7, -1 + j * .45, Math.sin(j) * .4); x.drawImage(hc, 0, 0, w, h); }
          else { const g = x.createLinearGradient(0, 0, w, h); ["#FFB3D9", "#FFE7A3", "#B8FFD9", "#A8DCFF", "#D4B8FF"].forEach((k, i) => g.addColorStop(i / 4, k)); x.fillStyle = g; x.fillRect(0, 0, w, h); }
          if (tint) {
            x.globalCompositeOperation = "color"; x.globalAlpha = tint.dark ? .9 : .66; x.fillStyle = tint.tint; x.fillRect(0, 0, w, h);
            x.globalAlpha = 1; x.globalCompositeOperation = "multiply";
            const g = x.createLinearGradient(0, 0, w * .8, h); g.addColorStop(0, "#FFFFFF"); g.addColorStop(.55, tint.dark ? tint.deep : "#EDEDED"); g.addColorStop(1, tint.deep);
            x.fillStyle = g; x.fillRect(0, 0, w, h);
            if (tint.dark) { x.fillStyle = tint.deep; x.globalAlpha = .55; x.fillRect(0, 0, w, h); x.globalAlpha = 1;
              x.globalCompositeOperation = "lighter"; for (let i = 0; i < w * h / 300; i++) { const r = Math.random() * 2; x.fillStyle = i % 3 ? "rgba(200,170,255,.45)" : "rgba(255,255,255,.6)"; x.fillRect(Math.random() * w, Math.random() * h, r, r); } }
            x.globalCompositeOperation = "source-over";
          }
          return c.toDataURL("image/jpeg", .88); },
        free(){ H && H.free(); } }; },
    sprite: glowSprite, colors: PCOLS
  },
  /** Only the welcome-gift reel, without the pack (previews and returning visitors who skipped it). */
  prize(opts){ O = Object.assign({}, O, opts || {}); if (reduce) { if (O.prize) try { O.prize.claim(true, pickGift(O.prize.gifts && O.prize.gifts.length ? O.prize.gifts : GIFTS)); } catch {} return false; } const old = $("prize"); if (old) old.remove(); prizeShown = false; PZ = null; PZB = null; PZX = false; showPrize(); return true; }
};
})();
