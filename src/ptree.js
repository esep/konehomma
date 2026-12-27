
/* ================= PUIDEN HEILAHDUS ================= */
// Puun kuva piirretään paloina (rigRec): runko sekä jokainen oksa omana palanaan, jolla on liitoskohta (x, y) ja vanhempi (par; -1 = runko).
// Levossa piirretään yhtenäinen kuva (sama kuin palat päällekkäin). Kun kone osuu puuhun (treeHit), juuri pysyy paikallaan, taipuma etenee runkoa ylös
// (TSW.UP) ja jokainen oksa kääntyy liitoskohtansa ympäri omalla viiveellään ja taajuudellaan, lapsioksat vanhempansa mukana (drawTreeSway).
const TSW = { AMP: 25, UP: 0.32, OUT: 0.09, FT: 1.25, DT: 0.85, DB: 1.05, LAG: 0.17, FLAP: 0.14, LIFE: 6, VMIN: 0.45 };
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

/* ----- piirto ----- */
function treeBend(t, s) {                                   // rungon siirtymä korkeudella s (0 juuri, 1 latva): aalto lähtee juuresta
  let d = 0; for (const k of t.hits) { const u = time - k.t - s * TSW.UP; if (u > 0) d += k.a * k.lat * Math.exp(-u / TSW.DT) * Math.sin(u * 6.283 * TSW.FT); }
  return d * TSW.AMP * s * s;
}
function drawTreeSway(t, spr, x, y, sc) {
  const { sheet, pcs, yr, yt, m } = spr.rig, H = yr - yt, sOf = Y => Math.max(0, (yr - Y) / H), slope = s => Math.atan((treeBend(t, s + 0.02) - treeBend(t, Math.max(0, s - 0.02))) / ((s < 0.02 ? s + 0.02 : 0.04) * H));
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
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
