
/* ================= PUIDEN HEILAHDUS ================= */
// Puun kuva piirretään paloina (rigRec): runko sekä jokainen oksa omana palanaan, jolla on liitoskohta (x, y) ja vanhempi (par; -1 = runko).
// Levossa piirretään yhtenäinen kuva (sama kuin palat päällekkäin). Kun kone osuu puuhun (treeHit), juuri pysyy paikallaan, taipuma etenee runkoa ylös
// (TSW.UP) ja jokainen oksa kääntyy liitoskohtansa ympäri omalla viiveellään ja taajuudellaan, lapsioksat vanhempansa mukana (drawTreeSway).
const TSW = { AMP: 25, UP: 0.32, OUT: 0.09, FT: 1.25, DT: 0.85, DB: 1.05, LAG: 0.17, FLAP: 0.14, LIFE: 6, FADE: 0.6, VMIN: 0.45 };
const rigSheet = document.createElement('canvas'); rigSheet.width = 512; rigSheet.height = 2048;
const rigCtx = rigSheet.getContext('2d');
function rigRec(w, h, yr, yt) {                             // yr = juuren y, yt = latvan y
  const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const c = mk(), cg = c.getContext('2d'), s = mk(), g = s.getContext('2d'), pcs = [];
  let bx = null, X = 0, Y = 0, rh = 0;
  const see = (x0, y0, x1, y1) => { if (!bx) bx = [x0, y0, x1, y1]; else { bx[0] = Math.min(bx[0], x0); bx[1] = Math.min(bx[1], y0); bx[2] = Math.max(bx[2], x1); bx[3] = Math.max(bx[3], y1); } };
  for (const [n, f] of [['moveTo', (x, y) => see(x - 6, y - 6, x + 6, y + 6)], ['lineTo', (x, y) => see(x - 6, y - 6, x + 6, y + 6)], ['fillRect', (x, y, a, b) => see(x - 1, y - 1, x + a + 1, y + b + 1)], ['ellipse', (x, y, a, b) => see(x - a - 1, y - b - 1, x + a + 1, y + b + 1)]]) { const o = g[n]; g[n] = function (...a) { f(...a); return o.apply(g, a); }; }
  rigCtx.clearRect(0, 0, 512, 2048);
  // cut: kaikki edellisen cutin jälkeen piirretty on yksi pala; o = { par, x, y (liitoskohta), side (-1…1, oksan suunta), flex }
  const cut = o => {
    if (!bx) return -1;
    const x0 = Math.max(0, Math.floor(bx[0])), y0 = Math.max(0, Math.floor(bx[1])), W = Math.min(w, Math.ceil(bx[2])) - x0, H = Math.min(h, Math.ceil(bx[3])) - y0; bx = null;
    if (W < 1 || H < 1) return -1;
    if (X + W + 1 > 512) { X = 0; Y += rh + 1; rh = 0; }
    rigCtx.drawImage(s, x0, y0, W, H, X, Y, W, H); cg.drawImage(s, x0, y0, W, H, x0, y0, W, H); g.clearRect(0, 0, w, h);
    const i = pcs.length; pcs.push(Object.assign({ par: -1, side: 0, flex: 1, lvl: 0, ph: ((i * 0.618) % 1) }, o, { u: X, v: Y, x0, y0, w: W, h: H }));
    if (pcs[i].par >= 0) pcs[i].lvl = pcs[pcs[i].par].lvl + 1;
    X += W + 1; rh = Math.max(rh, H); return i;
  };
  const done = () => { const t = document.createElement('canvas'); t.width = 512; t.height = Math.min(2048, Y + rh + 1); t.getContext('2d').drawImage(rigSheet, 0, 0); c.rig = { sheet: t, pcs, yr, yt, m: new Float32Array(pcs.length * 3) }; return c; };
  return { g, cut, done };
}

/* ----- osuma ----- */
function treeKick(t, dx, dy, sp) {                          // (dx, dy) = työnnön suunta maailmassa
  const L = t.hits || (t.hits = []), near = time - (t.touch ?? -9) < 0.25; t.touch = time;
  if (near || sp < TSW.VMIN || L.length > 3) return;        // puuhun nojaava kone ei heiluta sitä uudelleen
  const d = Math.hypot(dx, dy) || 1, lx = (dy - dx) / d / 1.415, a = 0.3 + 0.7 * Math.min(1, sp / 4);
  treeShed(t, a); tikat.hit(t);
  L.push({ t: time, a, lat: Math.sign(lx || 1) * Math.max(0.4, Math.abs(lx)) });      // ruudulla poispäin ajettaessakin pieni sivuheilahdus
}
function treeTouch(body, dx, dy, sp) { for (const t of TREES) if (t.ob && Math.hypot(t.x - body.x, t.y - body.y) < 6 && hits(body, t.ob)) treeKick(t, dx, dy, sp); }
function treeHit(m, sm) {                             // kone (tai sen peräkärry) yritti ajaa puuhun
  const v = m.speed, dx = Math.cos(m.h) * v, dy = Math.sin(m.h) * v, sp = Math.abs(v);
  treeTouch({ x: m.x, y: m.y, h: m.h, steer: m.steer, art: m.art, rect: sm }, dx, dy, sp);
  const R = TL.trailer; if (R.own === m) treeTouch({ x: R.x, y: R.y, h: R.h, rect: [-1.45, 1.4, 1.15] }, dx, dy, sp);
}
function treeSways(t) {
  const L = t.hits; if (!L || !L.length) return false;
  for (let i = L.length - 1; i >= 0; i--) if (time - L[i].t > TSW.LIFE || L[i].t > time + 0.01) L.splice(i, 1);
  return L.length > 0;
}

/* ----- osumasta varisee: talvella lunta oksilta, kesällä vihreää silppua (lehtiä tai neulasia) ----- */
const TBIT = [], TBC = { MAX: 600, SNOW: 170, BARE: 80, LEAF: 150, NEEDLE: 140, REST: 5 };
const TBCOL = { p: ['#8cc05a', '#e84a1e', '#3a7430', '#6aa04a'], s: ['#ffffff', '#f3f1ea', '#dfe7f2'], b: ['#a6e06a', '#c4ee8a', '#3f7a2c', '#7cc04a'], n: ['#5fae62', '#1d4a2e', '#8ccc74', '#2f6e40'] };
const treeSpr = t => summer ? summerTree(t) : t.t === 'b' ? BARE_L : t.t === 'p' ? ROWAN_W : spruceFor(t);
function treeShed(t, a) {                                   // palat lähtevät oksilta sitä mukaa kun heilahdus ehtii niihin; osa lumesta jää oksille, ja heti uudelleen osuttaessa varisee vähemmän
  const spr = treeSpr(t), r = spr.rig, ps = r.pcs.filter(p => !p.trunk), sc = t.s * (leafy(t) ? 1 : 1.05), birch = leafy(t);
  const left = Math.min(1, (t.left ?? 1) + (time - (t.shedT ?? time)) / 40); t.shedT = time; t.left = Math.max(0.35, left * 0.6);
  const n = Math.round((summer ? birch ? TBC.LEAF : TBC.NEEDLE : birch ? TBC.BARE : TBC.SNOW) * a * Math.max(0.35, left)), kind = summer ? birch ? t.t : 'n' : 's';
  for (let i = 0; i < n && TBIT.length < TBC.MAX; i++) {
    const p = ps[(Math.random() * ps.length) | 0], Y = p.y0 + p.h * (0.25 + Math.random() * 0.5), d = (p.x0 + p.w * (0.2 + Math.random() * 0.6) - spr.width / 2) * sc / TW, f = (Math.random() - 0.5) * 1.6;   // d = sivusiirtymä ruudulla, f = syvyyssuunta
    TBIT.push({ x: t.x - d + f, y: t.y + d + f, z: (r.yr - Y) * sc / ZH, vx: 0, vy: 0, vz: 0, w: Math.max(0, (r.yr - Y) / (r.yr - r.yt)) * TSW.UP + p.lvl * TSW.OUT + Math.random() * (summer ? 0.7 : 0.45), kind, c: (Math.random() * 4) | 0, sz: kind === 's' ? 2 + ((Math.random() * Math.random() * 4) | 0) : 1 + (Math.random() < 0.6), tk: t.x + t.y + 0.5, ph: Math.random() * 6.28, rest: 0 });
  }
}
function treeFadeStep(dt) {                                 // ajettavan koneen edessä oleva puu häivytetään, jotta kone näkyy aina
  const m = active, q = P([m.x, m.y, 0.8]);
  for (const t of TREES) {
    let cov = false;
    if (t.x + t.y > m.x + m.y && Math.abs(t.x - m.x) + Math.abs(t.y - m.y) < 30) {
      const b = P([t.x, t.y, 0]), H = 200 * t.s, up = (b[1] - q[1]) / H, half = leafy(t) ? (up > 0.3 ? 46 : 8) : 48 * (1 - up);      // kuusi kapenee ylöspäin, koivulla latvus on rungon päällä
      cov = up > 0.05 && up < 1 && Math.abs(b[0] - q[0]) < half * t.s + 12;
    }
    t.fa = approach(t.fa || 0, cov ? 1 : 0, 4 * dt);
  }
}
const isBerry = b => b.kind === 'p' && b.c === 1;          // pihlajanmarja: putoaa suoraan, ei leijaile eikä pyöri (Esko 28.12.)
function treeBitsStep(dt) {
  treeFadeStep(dt);
  for (let i = TBIT.length - 1; i >= 0; i--) {
    const b = TBIT[i]; if (b.w > 0) { b.w -= dt; continue; }
    if (b.rest > 0) { b.rest -= dt; if (b.rest <= 0) { TBIT[i] = TBIT[TBIT.length - 1]; TBIT.pop(); } continue; }
    const snow = b.kind === 's', berry = isBerry(b), vt = berry ? 20 : snow ? 3 + b.sz : b.kind === 'n' ? 3 : 1.9;                      // lumi putoaa raskaasti, lehdet leijuvat
    b.vz = Math.max(-vt, b.vz - 9 * dt); b.z += b.vz * dt; b.ph += dt * 5;
    if (!snow && !berry) { const k = Math.sin(b.ph) * (b.kind === 'n' ? 0.35 : 0.9) * dt; b.x -= k; b.y += k; }
    if (snow && b.sz > 1 && Math.random() < 1.6 * dt) puff(b.x, b.y, b.z, 0, 0, -0.8, 2.5, 0.8, 0.5, 1);         // hieno lumipöly jää leijumaan
    if (b.z > 0) continue;
    if (snow) { snowAdd(b.x, b.y, 14 * b.sz); TBIT[i] = TBIT[TBIT.length - 1]; TBIT.pop(); }              // pudonnut lumi jää maahan
    else { b.z = 0; b.rest = TBC.REST + Math.random() * 3; }                                       // silppu jää hetkeksi nurmelle
  }
}
function treeBitParts(parts) { for (const b of TBIT) if (b.w <= 0) parts.push({ k: b.z > 0 ? Math.max(b.tk, b.x + b.y + 0.4) : b.x + b.y, tbit: b }); }
function drawTreeBit(b) {
  const q = P([b.x, b.y, b.z]); if (q[0] < -4 || q[1] < -4 || q[0] > IW || q[1] > IH) return;
  const c = TBCOL[b.kind], z = b.sz;
  if (b.kind === 's') { ctx.fillStyle = '#a9bedd'; ctx.fillRect(q[0], q[1] + 1, z, z); ctx.fillStyle = c[b.c % 3]; ctx.fillRect(q[0], q[1], z, z > 2 ? z - 1 : z); return; }      // paakku: varjopuoli alla, erottuu hangestakin
  if (b.rest > 0 && b.rest < 1.5) ctx.globalAlpha = b.rest / 1.5;
  if (isBerry(b)) { ctx.fillStyle = TBCOL.p[1]; ctx.fillRect(q[0], q[1], 2, 2); ctx.globalAlpha = 1; return; }
  const turn = b.z > 0 && Math.sin(b.ph * 1.7) > 0; ctx.fillStyle = c[b.c]; ctx.fillRect(q[0], q[1], turn ? z : z + 1, turn ? z + 1 : z);      // lehti pyörii pudotessaan
  ctx.globalAlpha = 1;
}

/* ----- piirto ----- */
function treeBend(t, s) {                                   // rungon siirtymä korkeudella s (0 juuri, 1 latva): aalto lähtee juuresta
  let d = 0; for (const k of t.hits) { const u = time - k.t - s * TSW.UP; if (u > 0) d += k.a * k.lat * Math.exp(-u / TSW.DT) * Math.sin(u * 6.283 * TSW.FT); }
  return d * TSW.AMP * s * s;
}
function drawTreeSway(t, spr, x, y, sc) {
  const { sheet, pcs, yr, yt, m } = spr.rig, H = yr - yt, sOf = Y => Math.max(0, (yr - Y) / H), slope = s => Math.atan((treeBend(t, s + 0.02) - treeBend(t, Math.max(0, s - 0.02))) / ((s < 0.02 ? s + 0.02 : 0.04) * H));
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); if (t.fa) ctx.globalAlpha = 1 - Math.pow(TSW.FADE * t.fa, 0.45);      // palat ovat osin päällekkäin: yksi pala on läpinäkyvämpi kuin koko puu
  for (let i = 0; i < pcs.length; i++) {
    const p = pcs[i];
    if (p.trunk) {                                          // runko: ohuet vaakaviipaleet, joten taipuma on jatkuva ja juuri paikallaan
      for (let r = 0; r < p.h; r += 2) { const h = Math.min(2, p.h - r); ctx.drawImage(sheet, p.u, p.v + r, p.w, h, p.x0 + treeBend(t, sOf(p.y0 + r + 1)), p.y0 + r, p.w, h); }
      continue;
    }
    const s = sOf(p.y), sl = slope(s); let a, px, py;
    if (p.par < 0) { a = sl; px = p.x + treeBend(t, s); py = p.y; }
    else { const q = p.par * 3, c = Math.cos(m[q]), n = Math.sin(m[q]); a = m[q] + sl - slope(sOf(pcs[p.par].y)); px = c * p.x - n * p.y + m[q + 1]; py = n * p.x + c * p.y + m[q + 2]; }
    for (const k of t.hits) {                               // oksan oma heilunta alkaa, kun aalto ehtii liitoskohtaan: ensin se jää jälkeen, sitten huojuu omaan tahtiinsa
      const u = time - k.t - s * TSW.UP - p.lvl * TSW.OUT; if (u > 0) a += k.a * p.flex * Math.exp(-u / TSW.DB) * Math.sin(u * 6.283 * (1.45 + 0.55 * p.ph)) * (p.side * TSW.FLAP - k.lat * TSW.LAG);
    }
    const c = Math.cos(a), n = Math.sin(a), tx = px - (c * p.x - n * p.y), ty = py - (n * p.x + c * p.y);
    m[i * 3] = a; m[i * 3 + 1] = tx; m[i * 3 + 2] = ty;
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(a); ctx.drawImage(sheet, p.u, p.v, p.w, p.h, p.x0, p.y0, p.w, p.h); ctx.restore();
  }
  ctx.restore();
}
