
/* ================= MIKKOLA: map, buildings, road ================= */
// the map picture is turned so the buildings line up with the world axes: x runs east-south-east, y runs south-south-west
// (wx, wy) are map pixels in the turned frame: wx runs east-south-east, wy south-south-west. In the game x runs south-south-west (down-left on screen)
// and y runs east-south-east (down-right), so the map comes out with north up
const MK = 0.184;
const gX = wy => (wy + 215) * MK + 6, gY = wx => (wx - 441) * MK + 28;
const mwx = Y => (Y - 28) / MK + 441, mwy = X => (X - 6) / MK - 215;
const RIVER = gX(335), PX0 = 7, PX1 = RIVER - 2.8, PY0 = 7, PY1 = 146;      // PY1 = itäraja: kuusirivi (y ~144) on sen sisäpuolella, joten siihenkin voi törmätä
const FLAG = { x: gX(197), y: gY(603) };                   // K1: the flag pole stands here
const START_S = { x: gX(-65), y: gY(720) - 4.6, h: Math.PI / 2 };   // the tractor starts inside the Halli, nose towards the open door (east)

const ROADG = (() => { const bin = atob(ROAD.d), g = new Uint8Array(ROAD.w * ROAD.h); for (let i = 0; i < g.length; i++) g[i] = (bin.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1; return g; })();
// Tie jatkuu itään: kartan tiekuva loppuu koillisnurkkaan, joten ROADE:n itäpuolella keskilinja x = roadE(y) kaartuu pellon poikki itäreunalle
const ROADE = 95, RE = { x0: 28.9, k0: -1.28, y1: 113, x1: 18, HW: 3.45 };
function roadE(y) {
  if (y >= RE.y1) return RE.x1 + 1.6 * Math.sin((y - RE.y1) * 0.13) ** 2;
  const L = RE.y1 - ROADE, t = (y - ROADE) / L, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * RE.x0 + (t3 - 2 * t2 + t) * L * RE.k0 + (3 * t2 - 2 * t3) * RE.x1;
}
function mikRoad(wx, wy) {
  { const y = gY(wx); if (y > ROADE) { const x = gX(wy), k = (roadE(y + 0.5) - roadE(y - 0.5)); return Math.max(0, Math.min(1, 0.5 + RE.HW * Math.sqrt(1 + k * k) - Math.abs(x - roadE(y)) + 0.12 * Math.sin(y * 2.3) + 0.1 * Math.sin(y * 5.1 + x))); } }
  const fx = Math.max(0, Math.min(ROAD.w - 1.001, (wx - ROAD.x0) / ROAD.st)), fy = Math.max(0, Math.min(ROAD.h - 1.001, (wy - ROAD.y0) / ROAD.st));
  const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, o = iy * ROAD.w + ix;
  return (ROADG[o] * (1 - tx) + ROADG[o + 1] * tx) * (1 - ty) + (ROADG[o + ROAD.w] * (1 - tx) + ROADG[o + ROAD.w + 1] * tx) * ty;
}
const inPoly = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const SAND = [[742, -171], [776, -181], [820, -123], [773, -66], [719, -12], [700, 9], [686, 21], [657, 39], [667, 18], [680, -8], [693, -42], [688, -84], [680, -89], [738, -119]];   // the sand between the Halli and the road
const YARD_N = [[464, 51], [508, -90], [597, -95], [616, -209], [749, -220], [840, -100], [840, 60], [464, 60]];
const YARD_S = [[402, 70], [466, 77], [720, 16], [833, 19], [818, 326], [561, 359], [552, 453], [394, 423]];      // länsireuna kahden koivun takana (Esko 27.12.)

const MC = { RED: [190, 48, 40], YEL: [222, 166, 44], WHT: [240, 236, 226], PLINTH: [112, 104, 96], CONC: [178, 176, 170], METAL: [150, 152, 150], WOOD: [112, 80, 54], BROWN: [104, 66, 44], GLASS: [112, 150, 176], GLASSW: [255, 222, 140],
  RF_HALL: [168, 182, 178], RF_KUIV: [186, 190, 194], RF_LATO: [108, 114, 122], RF_NAV: [138, 144, 152], RF_TILE: [78, 82, 92], RF_BLK: [46, 46, 52], BRICK: [150, 62, 44] };
const snowMix = (c, k) => c.map((v, i) => v + ([232, 238, 248][i] - v) * k);
const FACE = { E: 0.94, S: 0.76 };
const sh = (c, k) => `rgb(${Math.min(255, c[0] * k) | 0},${Math.min(255, c[1] * k) | 0},${Math.min(255, c[2] * k) | 0})`;
const pw = (pts, col, sc) => ({ w: pts, col, sc });      // sc = väri kesällä (jos eri)
const only = (on, p) => { p.on = on; return p; };        // on: 'w' = vain talvella, 's' = vain kesällä (monikulmio, osa, hehku tai varjo)
const MPARTS = [], MINT = [], footU = [], HB = [], SHAD = [], GLH = [], WGLOW = [], WMASK = [];   // WGLOW: ikkunoiden ja lamppujen pehmeät hehkut (piirretään p7.js:ssä valon tapaan kaiken päälle)
const GHOUSE = {};        // kasvihuoneen mitat taimille (psummer.js)
const XXMARK = 0;     // GLH: lasiseinät (kasvihuone): lumi pysähtyy niihin mutta ei tartu
const TRAILER_START = { x: 0, y: 0, h: 0 }, BUCKET_START = { x: 0, y: 0, h: 0 };   // peräkärry ja kauha (ptool.js)

function wbox(x0, y0, z0, x1, y1, z1, col, key, rad = 1, on) {
  MPARTS.push({ on, k: key, wp: true, c: [(x0 + x1) / 2, (y0 + y1) / 2, z1], rad, polys: [
    pw([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], sh(col, 1.04)),
    pw([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], sh(col, FACE.E)),
    pw([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], sh(col, FACE.S))] });
}

const HOUSES = [
  { r: [612, -97, 720, -44], eave: 4.3, ridge: 5.7, ax: 'x', wall: MC.RED, roof: MC.RF_HALL, enter: true,                          // 1 Halli
    open: [{ w: 'E', a: [-85, -44], h: 3.5 }],
    win: [{ w: 'S', c: 686, u: 1.1, z: [2.0, 3.1] }, { w: 'S', c: 704, u: 1.1, z: [2.0, 3.1] }].concat([0, 1, 2, 3, 4].map(i => ({ w: 'N', c: 612 + 108 * (i + 0.5) / 5, u: 1.4, z: [2.0, 3.2] }))) },   // pohjoisseinällä (näkyy sisältä) 5 ikkunaa tasavälein
  { r: [629, -44, 670, -7], eave: 3.0, ridge: 4.2, ax: 'y', wall: MC.RED, roof: MC.RF_HALL,
    door: [{ w: 'S', a: [635, 653], h: 2.4, col: [78, 82, 88], vert: true }], win: [{ w: 'E', c: -34.75, u: 0.9, z: [1.3, 2.2] }, { w: 'E', c: -16.25, u: 0.9, z: [1.3, 2.2] }] },   // peräkärryn takana: 2 ikkunaa tasavälein
  { r: [522, -21, 558, 28], eave: 3.6, ridge: 4.8, ax: 'x', wall: MC.RED, roof: MC.RF_KUIV, enter: true,                          // 6 Kuivaaja
    open: [{ w: 'E', a: [-15, 20], h: 3.3 }],
    door: [{ w: 'S', a: [524, 534], h: 2.3, diag: 2 }, { w: 'S', a: [546, 556], h: 2.3, diag: 2 }] },
  { r: [688, 77, 786, 124], eave: 4.4, ridge: 6.0, ax: 'y', wall: MC.YEL, roof: MC.RF_LATO, enter: true, frame: true,                           // 2 Lato
    open: [{ w: 'N', a: [700, 740], h: 3.4 }, { w: 'S', a: [695, 745], h: 3.4, nohole: true }] },
  { r: [695, 124, 745, 261], eave: 3.4, ridge: 4.5, ax: 'y', wall: MC.YEL, roof: MC.RF_NAV, enter: true, nowallN: true,                // 3 Navetta
    open: [{ w: 'S', a: [700, 740], h: 3.3 }],
    win: [140, 158, 176, 238, 252].map(c => ({ w: 'E', c, u: 1.4, z: [1.7, 2.6], col: [58, 72, 88] })) },
  { r: [680, 196, 695, 224], eave: 2.7, ridge: 3.6, ax: 'x', wall: MC.YEL, roof: MC.RF_NAV,                                       // maitohuone, on the west side of the Navetta
    door: [{ w: 'S', a: [684, 692], h: 2.2, col: MC.WHT }] },
  { r: [572, 101, 624, 134], eave: 4.1, ridge: 5.4, ax: 'x', wall: MC.RED, roof: MC.RF_TILE,                                       // 4 Puoji
    door: [{ w: 'S', a: [578, 583], h: 2.2, diag: 1 }, { w: 'S', a: [591.5, 601.5], h: 2.2, diag: 2 }, { w: 'S', a: [610, 615], h: 2.2, diag: 1 }],
    deco: [{ w: 'S', c: 575.4, hw: 0.3, z: 2.2, t: 'lamp' },
      { w: 'S', c: 596.5, hw: 0.3, z: 3.0, t: 'lamp' },
      { w: 'S', c: 618.2, hw: 0.3, z: 2.2, t: 'lamp' },
      { w: 'S', c: 605.75, hw: 0.55, z: 1.0, t: 'dart' },
      { w: 'S', c: 577.511, hw: 0.09, z: 0, z1: 2.4, t: 'board' },
      { w: 'S', c: 583.489, hw: 0.09, z: 0, z1: 2.4, t: 'board' },
      { w: 'S', c: 580.5, hw: 0.640, z: 2.2, z1: 2.4, t: 'board' },
      { w: 'S', c: 591.011, hw: 0.09, z: 0, z1: 2.4, t: 'board' },
      { w: 'S', c: 601.989, hw: 0.09, z: 0, z1: 2.4, t: 'board' },
      { w: 'S', c: 596.5, hw: 1.100, z: 2.2, z1: 2.4, t: 'board' },
      { w: 'S', c: 609.511, hw: 0.09, z: 0, z1: 2.4, t: 'board' },
      { w: 'S', c: 615.489, hw: 0.09, z: 0, z1: 2.4, t: 'board' },
      { w: 'S', c: 612.5, hw: 0.640, z: 2.2, z1: 2.4, t: 'board' },
      { w: 'S', c: 587.25, hw: 0.1, z: 0.22, z1: 'top', t: 'board' },
      { w: 'S', c: 603.4, hw: 0.1, z: 0.22, z1: 'top', t: 'board' },
      { w: 'S', c: 608.1, hw: 0.1, z: 0.22, z1: 'top', t: 'board' }],
    win: [580.5, 596.5, 612.5].map(c => ({ w: 'S', c, u: 0.85, z: [3.4, 4.3] })), gline: true },
  { r: [578, 77, 606, 95], eave: 0.9, ridge: 1.7, ax: 'x', wall: MC.RED, roof: MC.RF_BLK, snow: 0.2 },                           // kellari
  { id: 'taloM', r: [459, 147, 494, 236], eave: 2.9, ridge: 4.5, ax: 'y', wall: MC.RED, roof: MC.RF_BLK, snow: 0.05, trim: true, glE: true, noroof: true, chim: [476.5, 174], skip: { E: [145, 202] },     // 5 Talo: main wing, ridge north-south
    win: [{ w: 'S', c: 476.5, u: 0.85, z: [4.5, 5.4] }, { w: 'S', c: 468, u: 0.9, z: [1.3, 2.5], col: MC.GLASSW }, { w: 'S', c: 488, u: 0.9, z: [1.3, 2.5], col: MC.GLASSW },
      { w: 'E', c: 219, u: 1.0, z: [1.3, 2.5], col: MC.GLASSW }] },
  { id: 'taloC', r: [494, 147, 510, 201], eave: 2.9, ridge: 4.5, ax: 'x', wall: MC.RED, roof: MC.RF_BLK, snow: 0.05, trim: true, noroof: true, gline: true,     // 5 Talo: cross wing, ridge east-west, gable end towards the terrace
    door: [{ w: 'E', a: [164, 172], h: 2.72, col: MC.WHT, panel: 0.5 }],
    deco: [{ w: 'E', c: 162.95, hw: 0.15, z: 2.0, t: 'lantern' }, { w: 'E', c: 173.05, hw: 0.15, z: 2.0, t: 'lantern' }],      // lyhdyt etuoven molemmin puolin
    win: [{ w: 'E', c: 153, u: 1.1, z: [1.3, 2.5], col: MC.GLASSW }, { w: 'E', c: 179.8, u: 1.5, z: [1.1, 2.6], col: MC.GLASSW }, { w: 'E', c: 188.6, u: 0.85, z: [1.4, 2.5] }, { w: 'E', c: 195.7, u: 0.85, z: [1.4, 2.5] }] }
];

/* ---- Ladon sisäseinä: betoni renkaan korkeuteen, sen yllä pellitys + ruskeat pystypuut + vinolaudat + vaakapalkit; viipaleittain, ruudukko on seinällä yhtenäinen ---- */
const FR = { ZC: 1.3, PS: 1.9, PW: 0.3, B: [2.9, 4.4] };
function interiorFrame(pt, top, p, q, zlo, k, polys, upWithA) {   // upWithA: lauta nousee seinän a-koordinaatin kasvaessa (ruudulla aina oikealta alhaalta vasemmalle ylös)
  const zc = Math.max(zlo, FR.ZC), tp = top(p), tq = top(q), kk = k * 1.35;
  if (Math.max(tp, tq) <= zc + 0.01) return;
  polys.push(pw([pt(p, zc), pt(q, zc), pt(q, tq), pt(p, tp)], sh(MC.METAL, kk)));
  if (zlo <= FR.ZC) polys.push(pw([pt(p, FR.ZC - 0.1), pt(q, FR.ZC - 0.1), pt(q, FR.ZC + 0.08), pt(p, FR.ZC + 0.08)], sh([70, 58, 48], kk)));   // betonin yläreunan listä
  const wood = sh(MC.WOOD, kk), woodD = sh(MC.WOOD, kk * 0.82), lv = [FR.ZC, FR.B[0], FR.B[1], 99], i0 = Math.floor(p / FR.PS), i1 = Math.ceil(q / FR.PS);
  for (let i = i0; i < i1; i++) {                                        // vinolaudat pystypuiden väleissä, suunta vuorottelee
    const ba = i * FR.PS + FR.PW / 2, bb = (i + 1) * FR.PS - FR.PW / 2, a0 = Math.max(p, ba), a1 = Math.min(q, bb);
    if (a1 - a0 < 0.01) continue;
    for (let b = 0; b < 3; b++) {
      const zs = lv[b] + 0.15, ze = b < 2 ? lv[b + 1] - 0.15 : Math.min(top(ba), top(bb)) - 0.3;
      if (zs < zlo || ze - zs < 0.4) continue;
      const up = upWithA, z = a => up ? zs + (ze - zs) * (a - ba) / (bb - ba) : ze - (ze - zs) * (a - ba) / (bb - ba), t = 0.32;
      polys.push(pw([pt(a0, z(a0) - t / 2), pt(a1, z(a1) - t / 2), pt(a1, z(a1) + t / 2), pt(a0, z(a0) + t / 2)], woodD));
    }
  }
  for (const zb of FR.B) if (zb - 0.15 > zlo && zb + 0.15 < Math.min(tp, tq)) polys.push(pw([pt(p, zb - 0.15), pt(q, zb - 0.15), pt(q, zb + 0.15), pt(p, zb + 0.15)], wood));   // vaakapalkit
  for (let i = i0; i <= i1; i++) {                                       // pystypuut ylös asti
    const c = i * FR.PS, a0 = Math.max(p, c - FR.PW / 2), a1 = Math.min(q, c + FR.PW / 2);
    if (a1 - a0 < 0.01) continue;
    polys.push(pw([pt(a0, zc), pt(a1, zc), pt(a1, top(a1)), pt(a0, top(a0))], wood));
  }
}

const CHIM = { x: 0, y: 0, z: 0, a: 1 };                   // Talon savupiippu: a = näkyvyys, 0 kun kone on sen takana
function chimStep(dt) {
  const hid = snowMachines.some(m => m.x + m.y < CHIM.x + CHIM.y && Math.abs((m.y - m.x) - (CHIM.y - CHIM.x)) * TW / 2 < 80 && Math.abs((m.x + m.y - CHIM.x - CHIM.y) * TH / 2 + (CHIM.z - 0.9) * ZH) < 68);
  CHIM.a = approach(CHIM.a, hid ? 0 : 1, 5 * dt);
}
const WALLMAP = { S: 'E', E: 'S', N: 'W', W: 'N' };       // map-frame wall names -> game-frame names
function buildHouse(h0) {
  const h = Object.assign({}, h0);
  h.ax = h0.ax === 'x' ? 'y' : 'x';
  h.open = (h0.open || []).map(o => Object.assign({}, o, { w: WALLMAP[o.w] }));
  h.door = (h0.door || []).map(o => Object.assign({}, o, { w: WALLMAP[o.w] }));
  h.win = (h0.win || []).map(o => Object.assign({}, o, { w: WALLMAP[o.w] }));
  h.nowall = h0.nowallN ? 'W' : null;
  h.deco = (h0.deco || []).map(o => Object.assign({}, o, { w: WALLMAP[o.w] }));
  h.skip = null; if (h0.skip) { h.skip = {}; for (const w in h0.skip) h.skip[WALLMAP[w]] = h0.skip[w].map(v => (WALLMAP[w] === 'S' || WALLMAP[w] === 'N') ? gX(v) : gY(v)).sort((a, b) => a - b); }
  const x0 = gX(h0.r[1]), x1 = gX(h0.r[3]), y0 = gY(h0.r[0]), y1 = gY(h0.r[2]), E = h.eave, Rg = h.ridge, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
  h.u = [x0, y0, x1, y1];
  footU.push(h.u); HB.push({ x0, y0, x1, y1, e: E, r: Rg, ax: h.ax, enter: !!h.enter, a: 0 }); const bi = HB.length - 1, tag = h.enter ? (vis => ({ bi, vis })) : (vis => vis === 'roof' ? { rb: bi } : {}); SHAD.push({ u: h.u, h: E + 0.4 * (Rg - E) });
  const topS = a => h.ax === 'y' ? E + (Rg - E) * (1 - Math.abs(a - xm) / ((x1 - x0) / 2)) : E;
  const topE = a => h.ax === 'x' ? E + (Rg - E) * (1 - Math.abs(a - ym) / ((y1 - y0) / 2)) : E;
  const cv = (w, v) => w === 'S' || w === 'N' ? gX(v) : gY(v);
  const F = [];
  for (const o of h.open || []) F.push({ w: o.w, k: 'open', a0: cv(o.w, o.a[0]), a1: cv(o.w, o.a[1]), z1: o.h, nohole: o.nohole });
  for (const d of h.door || []) F.push({ w: d.w, k: 'door', a0: cv(d.w, d.a[0]), a1: cv(d.w, d.a[1]), z0: 0, z1: d.h, col: d.col || MC.BROWN, big: d.big, diag: d.diag, panel: d.panel, vert: d.vert });
  for (const n of h.win || []) { const c = cv(n.w, n.c); F.push({ w: n.w, k: 'win', a0: c - n.u / 2, a1: c + n.u / 2, z0: n.z[0], z1: n.z[1], col: n.col || MC.GLASS }); }
  h.F = F;
  for (const f of F) if ((f.w === 'S' || f.w === 'E') && (f.k !== 'door' || f.panel)) { const d = f.k === 'win' ? 0.22 : 0.05; WMASK.push({ f: f.w === 'E' ? 'x1' : 'y1', pl: f.w === 'E' ? x1 : y1, a0: f.a0 - d, a1: f.a1 + d, z0: (f.z0 || 0) - d, z1: f.z1 + d }); }      // lumi ei tartu ikkunoihin eikä aukkoihin (psnow.js)
  for (const o of h.deco) if ((o.t === 'lamp' || o.t === 'lantern') && (o.w === 'S' || o.w === 'E')) { const c = cv(o.w, o.c); WMASK.push({ f: o.w === 'E' ? 'x1' : 'y1', pl: o.w === 'E' ? x1 : y1, a0: c - 0.2, a1: c + 0.2, z0: o.z - 0.2, z1: o.z + 0.5 }); }
  // ---- walls (only the two that face the viewer), cut into slices so painter's order works along them ----
  const WL = [['S', 'full'], ['E', 'full']]; if (h.enter) WL.push(['S', 'low'], ['E', 'low'], ['N', 'far'], ['W', 'far']);
  for (const [wall, mode] of WL) {
    if (mode === 'far' && wall === h.nowall) continue;
    const alongX = wall === 'S' || wall === 'N', far = mode === 'far', low = mode === 'low', det = mode === 'full';
    const A0 = alongX ? x0 : y0, A1 = alongX ? x1 : y1, plane = wall === 'S' ? y1 : wall === 'E' ? x1 : wall === 'N' ? y0 : x0, k = (alongX ? FACE.S : FACE.E) * (far ? 0.62 : 1);
    const pt = (a, z) => alongX ? [a, plane, z] : [plane, a, z];
    const top = a => Math.min(alongX ? topS(a) : topE(a), low ? 1.05 : 99);
    const fl = F.filter(f => f.w === wall), cuts = new Set([A0, A1]), sk = h.skip && h.skip[wall];
    if (sk) { cuts.add(sk[0]); cuts.add(sk[1]); }
    const dl = h.deco.filter(o => o.w === wall).map(o => Object.assign({}, o, { c: cv(wall, o.c) }));
    for (const o of dl) { cuts.add(o.c - o.hw); cuts.add(o.c + o.hw); }
    for (const f of fl) { cuts.add(Math.max(A0, f.a0)); cuts.add(Math.min(A1, f.a1)); }
    const cs = [...cuts].sort((a, b) => a - b), iv = [];
    for (let i = 0; i < cs.length - 1; i++) { const p = cs[i], q = cs[i + 1]; if (q - p < 0.02) continue; const n = Math.ceil((q - p) / 1.0); for (let j = 0; j < n; j++) iv.push([p + (q - p) * j / n, p + (q - p) * (j + 1) / n]); }
    const wc = sh(h.wall, k), wt = sh(MC.WHT, k);
    for (const [p, q] of iv) {
      const m = (p + q) / 2, f = fl.find(f => m >= f.a0 && m <= f.a1), polys = [];
      if (sk && m > sk[0] && m < sk[1]) continue;
      const drawWin = f => {
        const lit = f.col === MC.GLASSW, d = lit ? 0.22 : h.trim ? 0.17 : 0.08, c0 = (f.a0 + f.a1) / 2, zc = (f.z0 + f.z1) / 2, Q = (a0, z0, a1, z1, col) => polys.push(pw([pt(a0, z0), pt(a1, z0), pt(a1, z1), pt(a0, z1)], col));
        Q(f.a0 - d, f.z0 - d, f.a1 + d, f.z1 + d, wt);
        if (lit) {                                         // old-style casing: side boards, top board with a small pediment, projecting sill, star light and a bit of curtain
          const zt = f.z1 + d;
          Q(f.a0 - d - 0.08, f.z0 - d - 0.12, f.a1 + d + 0.08, f.z0 - d + 0.04, wt);
          Q(f.a0 - d, zt, f.a1 + d, zt + 0.14, wt);
          polys.push(pw([pt(f.a0 - d - 0.05, zt + 0.14), pt(f.a1 + d + 0.05, zt + 0.14), pt(c0, zt + 0.14 + 0.38)], wt));
          polys.push(pw([pt(f.a0 - d + 0.1, zt + 0.14), pt(f.a1 + d - 0.1, zt + 0.14), pt(c0, zt + 0.14 + 0.28)], sh(h.wall, k * 0.8)));
          Q(f.a0, f.z0, f.a1, f.z1, 'rgb(42,30,28)'); polys[polys.length - 1].sc = sh([128, 168, 190], k + 0.1);
          Q(f.a0, f.z1 - 0.3, f.a1, f.z1, 'rgb(232,150,110)');                       // curtain, top
          Q(f.a0, f.z1 - 0.35, f.a1, f.z1 - 0.3, wt);
          Q(f.a0, f.z0, f.a1, f.z0 + 0.22, 'rgb(226,168,150)');                      // curtain, bottom
          for (let i = 0; i < 4; i++) { const x = f.a0 + (i + 0.5) / 4 * (f.a1 - f.a0); Q(x - 0.05, f.z0, x + 0.05, f.z0 + 0.22, 'rgb(246,208,190)'); Q(x - 0.05, f.z1 - 0.3, x + 0.05, f.z1, 'rgb(250,196,150)'); }
          const zs = zc - 0.05, rs = Math.min(0.42, (f.a1 - f.a0) * 0.36), star = [], core = [];
          if (c0 >= p && c0 < q) WGLOW.push(only('w', { p: pt(c0, zs), r: rs * 1.3, a: 1 }));                   // pehmeä hehku (ei kovareunaista halo-monikulmiota)
          for (let i = 0; i < 10; i++) { const an = Math.PI / 2 + i / 10 * 6.283, r = i % 2 ? rs * 0.45 : rs; star.push(pt(c0 + Math.cos(an) * r, zs + Math.sin(an) * r)); }
          polys.push(only('w', pw(star, 'rgb(255,208,72)')));      // joulutähti vain talvella
          for (let i = 0; i < 10; i++) { const an = Math.PI / 2 + i / 10 * 6.283, r = i % 2 ? rs * 0.2 : rs * 0.5; core.push(pt(c0 + Math.cos(an) * r, zs + Math.sin(an) * r)); }
          polys.push(only('w', pw(core, 'rgb(255,244,170)')));
          for (const [a0, z0, a1, z1] of [[c0 - 0.03, f.z0, c0 + 0.03, f.z1], [f.a0, zc - 0.03, f.a1, zc + 0.03]]) { Q(a0, z0, a1, z1, wt); polys[polys.length - 1].on = 's'; }   // kesällä tavallinen ristikkoikkuna
          return;
        }
        if (h.trim) { Q(f.a0 - d, f.z1 + d, f.a1 + d, f.z1 + d + 0.15, wt); Q(f.a0 - d, f.z1 + d + 0.15, f.a1 + d, f.z1 + d + 0.19, sh([196, 198, 200], k)); }
        Q(f.a0, f.z0, f.a1, f.z1, sh(f.col, k + 0.1));
        Q(c0 - 0.03, f.z0, c0 + 0.03, f.z1, wt);
        Q(f.a0, zc - 0.03, f.a1, zc + 0.03, wt);
      };
      const boards = zb => {                                // punainen pystylaudoitus: lauta kerrallaan, sävy vaihtelee, tumma sauma laudan reunassa (ruudukko on seinällä yhtenäinen); zb = laudoituksen alareuna
        const BW = 0.34, SW = 0.045, i0 = Math.floor(p / BW + 1e-6), i1 = Math.ceil(q / BW - 1e-6), tp = a => Math.max(top(a), zb);
        for (let i = i0; i < i1; i++) {                    // lauta: sävy vaihtelee
          const a0 = Math.max(p, i * BW), a1 = Math.min(q, (i + 1) * BW);
          if (a1 - a0 < 0.002) continue;
          const hs = Math.sin(i * 12.9898 + (wall === 'S' ? 1.7 : 4.3)) * 43758.5453, v = (hs - Math.floor(hs) - 0.5) * 0.14;
          polys.push(pw([pt(a0, zb), pt(a1, zb), pt(a1, tp(a1)), pt(a0, tp(a0))], sh(h.wall, k * (1 + v))));
        }
        for (let i = Math.floor((p - SW) / BW); i < i1; i++) {   // sauma laudan alussa: piirretään aina, vaikka laudan pätkä viipaleessa olisi lyhyt tai sauma jatkuisi viereiseen viipaleeseen
          const sa = Math.max(i * BW, p), sb = Math.min(i * BW + SW, q);
          if (sb - sa > 1e-4) polys.push(pw([pt(sa, zb), pt(sb, zb), pt(sb, tp(sb)), pt(sa, tp(sa))], sh(h.wall, k * 0.72)));
        }
      };
      const boarded = (h.wall === MC.RED || h.wall === MC.YEL) && !far;
      if (f && f.k === 'open' && !low) {
        if (top(p) > f.z1 + 0.01 || top(q) > f.z1 + 0.01) if (far && h.frame) { polys.push(pw([pt(p, f.z1), pt(q, f.z1), pt(q, top(q)), pt(p, top(p))], sh(MC.CONC, k * 1.35))); interiorFrame(pt, top, p, q, f.z1, k, polys, alongX); }
          else polys.push(pw([pt(p, f.z1), pt(q, f.z1), pt(q, top(q)), pt(p, top(p))], far ? sh(MC.CONC, k * 1.35) : wc));
        if (boarded && (top(p) > f.z1 + 0.01 || top(q) > f.z1 + 0.01)) boards(f.z1);   // pystylaudat myös oviaukon (Halli, Kuivaaja) ja päätykolmion yläpuolella
        polys.push(pw([pt(p, f.z1 - 0.14), pt(q, f.z1 - 0.14), pt(q, f.z1), pt(p, f.z1)], wt));
        if (det && h.enter) {                             // the door frame stays visible even when the near walls give way (tractor inside)
          const fp = [pw([pt(p, f.z1 - 0.16), pt(q, f.z1 - 0.16), pt(q, f.z1 + 0.06), pt(p, f.z1 + 0.06)], wt)];
          if (p <= f.a0 + 1e-6 || p <= A0 + 1e-6) fp.push(pw([pt(Math.max(p, f.a0), 0), pt(Math.max(p, f.a0) + 0.2, 0), pt(Math.max(p, f.a0) + 0.2, f.z1), pt(Math.max(p, f.a0), f.z1)], wt));
          if (q >= f.a1 - 1e-6 || q >= A1 - 1e-6) fp.push(pw([pt(Math.min(q, f.a1) - 0.2, 0), pt(Math.min(q, f.a1), 0), pt(Math.min(q, f.a1), f.z1), pt(Math.min(q, f.a1) - 0.2, f.z1)], wt));
          MPARTS.push({ k: plane + m + 0.02, wp: true, c: [...pt(m, 1.2)], rad: 1.6, polys: fp });
        }
        if (!f.nohole && det) MINT.push({ ...tag('full'), k: -300, wp: true, c: [...pt(m, 1), 0], rad: 1.5, polys: [pw([pt(p, 0), pt(q, 0), pt(q, f.z1 - 0.14), pt(p, f.z1 - 0.14)], 'rgb(36,31,29)')] });
      } else {
        polys.push(pw([pt(p, 0), pt(q, 0), pt(q, top(q)), pt(p, top(p))], far ? sh(MC.CONC, k * 1.35) : wc));   // sisäpuoli (kaukaiset seinät): tasainen betoni
        if (far && h.frame) interiorFrame(pt, top, p, q, 0, k, polys, alongX);
        if (boarded) boards(0.22);
        if (!far) polys.push(pw([pt(p, 0), pt(q, 0), pt(q, 0.22), pt(p, 0.22)], sh(MC.PLINTH, k)));
        if ((h.gline && wall === 'S') || (h.glE && wall === 'E')) polys.push(pw([pt(p, E - 0.07), pt(q, E - 0.07), pt(q, E + 0.05), pt(p, E + 0.05)], wt));
        if (f && f.k === 'door' && det) {
          const d = 0.07;
          if (!f.panel) polys.push(pw([pt(f.a0 - d, 0), pt(f.a1 + d, 0), pt(f.a1 + d, f.z1 + d), pt(f.a0 - d, f.z1 + d)].map((v, i) => i < 4 ? v : v), sh(MC.WHT, k)));
          polys.push(pw([pt(f.a0, 0), pt(f.a1, 0), pt(f.a1, f.z1), pt(f.a0, f.z1)], sh(f.col, k)));
          if (f.diag) diagDoor(pt, f, k, polys); else if (f.panel) { panelDoor(pt, f, k, polys); if (p <= f.a0 + 1e-6) MPARTS.push({ k: plane + f.a1 + 1, wp: true, c: [...pt((f.a0 + f.a1) / 2, f.z1)], rad: 1.6, polys: doorGable(pt, f, wt, sh(h.wall, k * 0.8)) }); } else if (f.vert) vertDoor(pt, f, k, polys);
          else polys.push(pw([pt(m - 0.015, 0), pt(m + 0.015, 0), pt(m + 0.015, f.z1), pt(m - 0.015, f.z1)], 'rgba(30,20,14,0.55)'));
          const g2 = fl.find(g => g.k === 'win' && m >= g.a0 && m <= g.a1); if (g2) drawWin(g2);
        } else if (f && f.k === 'win' && (det || far)) {
          drawWin(f);
        }
      }
      if (det) for (const o of dl) if (m > o.c - o.hw && m < o.c + o.hw) {
        const c = o.c;
        if (o.t === 'lamp') {
          WGLOW.push({ p: pt(c, o.z), r: 0.34, a: 0.9 });                                       // pehmeä hehku (korvaa kovareunaiset suorakulmiot)
          polys.push(pw([pt(c - 0.13, o.z - 0.17), pt(c + 0.13, o.z - 0.17), pt(c + 0.13, o.z + 0.2), pt(c - 0.13, o.z + 0.2)], 'rgb(60,50,40)'));
          polys.push(pw([pt(c - 0.09, o.z - 0.13), pt(c + 0.09, o.z - 0.13), pt(c + 0.09, o.z + 0.16), pt(c - 0.09, o.z + 0.16)], 'rgb(255,232,120)'));
        } else if (o.t === 'lantern') {                    // valkoinen seinälyhty: hehkuu talvella, kesällä sammuksissa
          const L = (v, col, sc) => polys.push(pw(v.map(([a, z]) => pt(c + a, o.z + z)), col, sc));
          WGLOW.push(only('w', { p: pt(c, o.z + 0.22), r: 0.3, a: 0.4 }));
          L([[-0.04, -0.06], [0.04, -0.06], [0.04, 0.06], [-0.04, 0.06]], wt); L([[-0.08, 0.04], [0.08, 0.04], [0.14, 0.38], [-0.14, 0.38]], sh(MC.WHT, k * 1.15));
          L([[-0.045, 0.1], [0.045, 0.1], [0.085, 0.34], [-0.085, 0.34]], 'rgb(255,206,84)', sh([92, 98, 104], k)); L([[-0.15, 0.38], [0.15, 0.38], [0.03, 0.54], [-0.03, 0.54]], sh(MC.WHT, k * 1.15));
        } else if (o.t === 'board') {
          polys.push(pw([pt(c - o.hw, o.z), pt(c + o.hw, o.z), pt(c + o.hw, o.z1 === 'top' ? top(m) : o.z1), pt(c - o.hw, o.z1 === 'top' ? top(m) : o.z1)], sh(MC.WHT, k)));
        } else {
          const z0 = o.z, zs = z0 + 0.9, zt = z0 + 1.35, zc = z0 + 0.5, ring = (r, col) => { const q = []; for (let i = 0; i < 16; i++) { const an = i / 16 * 6.283; q.push(pt(c + Math.cos(an) * r, zc + Math.sin(an) * r)); } polys.push(pw(q, col)); };
          polys.push(pw([pt(c - 0.5, z0), pt(c + 0.5, z0), pt(c + 0.5, zs), pt(c, zt), pt(c - 0.5, zs)], sh(MC.WHT, k)));
          polys.push(pw([pt(c - 0.42, z0 + 0.08), pt(c + 0.42, z0 + 0.08), pt(c + 0.42, zs - 0.02), pt(c, zt - 0.13), pt(c - 0.42, zs - 0.02)], 'rgb(44,66,52)'));
          ring(0.34, 'rgb(214,40,48)'); ring(0.24, 'rgb(240,236,226)'); ring(0.14, 'rgb(214,40,48)'); ring(0.05, 'rgb(240,236,226)');
        }
      }
      if (p <= A0 + 1e-6) polys.push(pw([pt(p, 0), pt(p + 0.13, 0), pt(p + 0.13, top(p + 0.13)), pt(p, top(p))], wt));
      if (q >= A1 - 1e-6) polys.push(pw([pt(q - 0.13, 0), pt(q, 0), pt(q, top(q)), pt(q - 0.13, top(q - 0.13))], wt));
      if (f && f.k === 'open' && low) continue;
      MPARTS.push({ ...tag(mode), side: far ? wall : undefined, k: (far ? -0.6 : 0) + plane + m, wp: true, c: [...pt(m, 1.2)], rad: 1.6, polys });
    }
  }
  if (!h.noroof) {
  // ---- roof: gable roof in 1-unit slices, far slope first ----
  const B = Math.max(h.enter ? 6 : 0, (h.ax === 'y' ? x1 - x0 : y1 - y0) / 2 + 0.8), ov = 0.28, og = 0.18, rc = snowMix(h.roof, h.snow ?? 0.5), rs = h.roof;
  const fas = [226, 228, 232];
  if (h.ax === 'y') {
    const hw = (x1 - x0) / 2, sl = (Rg - E) / hw, ze = E - ov * sl, ya = y0 - og, yb = y1 + og, n = Math.max(1, Math.ceil((yb - ya) / 1.0));
    for (let i = 0; i < n; i++) {
      const s = ya + (yb - ya) * i / n, t = ya + (yb - ya) * (i + 1) / n, ym2 = (s + t) / 2;
      MPARTS.push({ ...tag('roof'), k: (x0 + xm) / 2 + ym2 + B, wp: true, c: [(x0 + xm) / 2, ym2, E], rad: hw + 1, polys: [pw([[x0 - ov, s, ze], [xm, s, Rg], [xm, t, Rg], [x0 - ov, t, ze]], sh(rc, 0.8), sh(rs, 0.8))] });
      MPARTS.push({ ...tag('roof'), k: (xm + x1) / 2 + ym2 + B, wp: true, c: [(xm + x1) / 2, ym2, E], rad: hw + 1, polys: [
        pw([[xm, s, Rg], [x1 + ov, s, ze], [x1 + ov, t, ze], [xm, t, Rg]], sh(rc, 1.04), sh(rs, 1.04)),
        pw([[x1 + ov, s, ze], [x1 + ov, t, ze], [x1 + ov, t, ze - 0.16], [x1 + ov, s, ze - 0.16]], sh(fas, FACE.E))] });
    }
  } else {
    const hw = (y1 - y0) / 2, sl = (Rg - E) / hw, ze = E - ov * sl, xa = x0 - og, xb = x1 + og, n = Math.max(1, Math.ceil((xb - xa) / 1.0));
    for (let i = 0; i < n; i++) {
      const s = xa + (xb - xa) * i / n, t = xa + (xb - xa) * (i + 1) / n, xm2 = (s + t) / 2;
      MPARTS.push({ ...tag('roof'), k: xm2 + (y0 + ym) / 2 + B, wp: true, c: [xm2, (y0 + ym) / 2, E], rad: hw + 1, polys: [pw([[s, y0 - ov, ze], [s, ym, Rg], [t, ym, Rg], [t, y0 - ov, ze]], sh(rc, 0.78), sh(rs, 0.78))] });
      MPARTS.push({ ...tag('roof'), k: xm2 + (ym + y1) / 2 + B, wp: true, c: [xm2, (ym + y1) / 2, E], rad: hw + 1, polys: [
        pw([[s, ym, Rg], [s, y1 + ov, ze], [t, y1 + ov, ze], [t, ym, Rg]], sh(rc, 0.97), sh(rs, 0.97)),
        pw([[s, y1 + ov, ze], [t, y1 + ov, ze], [t, y1 + ov, ze - 0.16], [s, y1 + ov, ze - 0.16]], sh(fas, FACE.S))] });
    }
  }
  }
  if (h.chim) { const cx = gX(h.chim[1]), cy = gY(h.chim[0]), BR2 = [184, 66, 46], i0 = MPARTS.length; Object.assign(CHIM, { x: cx, y: cy, z: Rg + 0.5 }); wbox(cx - 0.3, cy - 0.3, Rg - 0.5, cx + 0.3, cy + 0.3, Rg + 1.4, BR2, cx + cy + 8.2, 0.7); wbox(cx - 0.38, cy - 0.38, Rg + 1.4, cx + 0.38, cy + 0.38, Rg + 1.55, [226, 232, 242], cx + cy + 8.3, 0.7, 'w'); wbox(cx - 0.38, cy - 0.38, Rg + 1.4, cx + 0.38, cy + 0.38, Rg + 1.55, [92, 92, 98], cx + cy + 8.3, 0.7, 's'); for (let i = i0; i < MPARTS.length; i++) MPARTS[i].chim = true; }
  if (h.gablet) {                                           // a small pitched roof over the front door
    const yw = y1, xd = (cv('S', h.gablet[0]) + cv('S', h.gablet[1])) / 2, hw = Math.abs(cv('S', h.gablet[1]) - cv('S', h.gablet[0])) / 2 + 0.5, zh = (h.door[0].h) + 0.2, dp = 0.55, ph = 0.8, RB = sh([40, 40, 46], 1);
    MPARTS.push({ k: xd + yw + 0.5, wp: true, c: [xd, yw, zh], rad: 3, polys: [
      pw([[xd - hw, yw, zh], [xd - hw, yw + dp, zh], [xd, yw + dp, zh + ph], [xd, yw, zh + ph]], sh([30, 30, 34], 0.8)),
      pw([[xd + hw, yw, zh], [xd + hw, yw + dp, zh], [xd, yw + dp, zh + ph], [xd, yw, zh + ph]], sh([46, 46, 52], 1.0)),
      pw([[xd + hw, yw + dp, zh - 0.1], [xd - hw, yw + dp, zh - 0.1], [xd, yw + dp, zh + ph - 0.1]], sh(MC.WHT, FACE.S)),
      pw([[xd + hw - 0.14, yw + dp + 0.001, zh - 0.02], [xd - hw + 0.14, yw + dp + 0.001, zh - 0.02], [xd, yw + dp + 0.001, zh + ph - 0.32]], sh(MC.RED, 0.9))] });
  }
  // ---- collisions ----
  const T = 0.2, ins = 0.18;
  if (!h.enter) SNOW_OBST.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, h: 0, tall: true, rect: [-(x1 - x0) / 2, (x1 - x0) / 2, (y1 - y0) / 2] });
  else for (const wall of ['N', 'S', 'W', 'E']) {
    if (wall === h.nowall) continue;
    const horiz = wall === 'N' || wall === 'S', A0 = horiz ? x0 : y0, A1 = horiz ? x1 : y1, plane = wall === 'N' ? y0 + ins : wall === 'S' ? y1 - ins : wall === 'W' ? x0 + ins : x1 - ins;
    const gaps = (h.open || []).filter(o => o.w === wall).map(o => [cv(wall, o.a[0]), cv(wall, o.a[1]), o.h]).sort((a, b) => a[0] - b[0]);
    let cur = A0; const segs = [];
    for (const g of gaps) { if (g[0] > cur) segs.push([cur, g[0]]); cur = Math.max(cur, g[1]); }
    if (cur < A1) segs.push([cur, A1]);
    for (const [a, b] of segs) { if (b - a < 0.05) continue; const mid = (a + b) / 2, len = (b - a) / 2;
      SNOW_OBST.push(horiz ? { x: mid, y: plane, h: 0, tall: true, rect: [-len, len, T] } : { x: plane, y: mid, h: 0, tall: true, rect: [-len, len, T], rot: 1 }); }
    for (const g of gaps) DOORS.push({ horiz, plane, a0: g[0], a1: g[1], z1: g[2] });
  }
}
for (const h of HOUSES) if (h.eave > 1) { const e = h.eave; h.eave = e * 1.25; h.ridge = h.eave + (h.ridge - e) * 1.8; }   // the world is twice as wide: taller walls and a roof pitch that still looks right
// Vinolaudoitettu ovi: laudat 45 asteessa seinän tasossa (a, z), joten pt() kääntää ne isometriaan. diag 1 = yksi ovi, 2 = pariovi, jonka laudat nousevat molemmilta puolilta kohti keskisaumaa
function diagDoor(pt, f, k, polys) {
  const W = 0.36, SW = 0.07, n = f.diag, mid = (f.a0 + f.a1) / 2;
  const clip = (P, d, sg) => { const o = []; for (let i = 0; i < P.length; i++) { const A = P[i], B = P[(i + 1) % P.length], da = sg * (A[2] - d), db = sg * (B[2] - d); if (da >= 0) o.push(A); if (da * db < 0) { const t = da / (da - db); o.push(A.map((v, j) => v + (B[j] - v) * t)); } } return o; };
  for (let l = 0; l < n; l++) {
    const a0 = n === 2 && l ? mid : f.a0, a1 = n === 2 && !l ? mid : f.a1, up = n === 2 && !l ? -1 : 1, q = (a, z) => [a, z, up * (a - mid) + z];      // kolmas luku = etäisyys lautojen poikki
    const R = [q(a0, 0), q(a1, 0), q(a1, f.z1), q(a0, f.z1)], ds = R.map(v => v[2]), i0 = Math.floor(Math.min(...ds) / W), i1 = Math.ceil(Math.max(...ds) / W);
    for (let i = i0; i < i1; i++) for (const [u, v, b] of [[i * W, (i + 1) * W, 1 + [0.1, -0.05, 0.03, -0.09, 0.06][(i + 50 + l * 2) % 5]], [i * W, i * W + SW, 0.62]]) {
      const P = clip(clip(R, u, 1), v, -1); if (P.length > 2) polys.push(pw(P.map(c => pt(c[0], c[1])), sh(f.col, k * b)));
    }
  }
  if (n === 2) polys.push(pw([pt(mid - 0.035, 0), pt(mid + 0.035, 0), pt(mid + 0.035, f.z1), pt(mid - 0.035, f.z1)], sh(f.col, k * 0.45)));
}
// Hallin iso tummanharmaa ovi: pystylaudat, tumma sauma laudan reunassa ja keskellä puoliskojen rako
function vertDoor(pt, f, k, polys) {
  const n = 2 * Math.round((f.a1 - f.a0) / 0.68), w = (f.a1 - f.a0) / n, Q = (a0, a1, b) => polys.push(pw([pt(a0, 0), pt(a1, 0), pt(a1, f.z1), pt(a0, f.z1)], sh(f.col, k * b)));
  for (let i = 0; i < n; i++) { const a = f.a0 + i * w; Q(a, a + w, 1 + [0.06, -0.05, 0.02, -0.07, 0.09][i % 5]); if (i) Q(a - 0.035, a + 0.035, i === n / 2 ? 0.4 : 0.62); }
}
// Talon valkoinen etuovi: panel = kynnyksen korkeus (terassin kansi). Karmi, tumma rako ja sileä ovilevy, jossa kolme pientä ikkunaa päällekkäin keskellä; kahva ruudulla vasemmassa laidassa (suuri a). Mallina oikean talon ovi
function panelDoor(pt, f, k, polys) {
  const Q = (a0, z0, a1, z1, b) => polys.push(pw([pt(a0, z0), pt(a1, z0), pt(a1, z1), pt(a0, z1)], sh(f.col, k * b))), FR = 0.1, GAP = 0.04;
  Q(f.a0, 0, f.a1, f.z1, 1); Q(f.a0 + FR, f.panel, f.a1 - FR, f.z1 - FR, 0.6);
  const a0 = f.a0 + FR + GAP, a1 = f.a1 - FR - GAP, z0 = f.panel + GAP, z1 = f.z1 - FR - GAP, mid = (a0 + a1) / 2, H = z1 - z0;
  Q(a0, z0, a1, z1, 1.22);
  for (const c of [0.22, 0.5, 0.78]) { const z = z0 + c * H, q = (dw, dz, col) => polys.push(pw([pt(mid - dw, z - dz), pt(mid + dw, z - dz), pt(mid + dw, z + dz), pt(mid - dw, z + dz)], col)); q(0.15, 0.21, sh(f.col, k * 0.8)); q(0.11, 0.17, sh([96, 106, 118], k)); }
  polys.push(pw([pt(a1 - 0.2, z0 + 0.93), pt(a1 - 0.08, z0 + 0.93), pt(a1 - 0.08, z0 + 1.07), pt(a1 - 0.2, z0 + 1.07)], 'rgb(74,70,68)'));      // kahva
}
// etuoven kolmiopääty: otsalauta ja valkoinen kolmio, jonka sisällä näkyy seinää (sama tyyli kuin ikkunoissa)
function doorGable(pt, f, wt, red) {
  const z = f.z1, m = (f.a0 + f.a1) / 2, T = (o, z0, h, col) => pw([pt(f.a0 - o, z0), pt(f.a1 + o, z0), pt(m, z0 + h)], col);
  return [pw([pt(f.a0 - 0.08, z - 0.02), pt(f.a1 + 0.08, z - 0.02), pt(f.a1 + 0.08, z + 0.12), pt(f.a0 - 0.08, z + 0.12)], wt), T(0.15, z + 0.12, 0.44, wt), T(-0.2, z + 0.13, 0.22, red)];
}
for (const h of HOUSES) buildHouse(h);

/* ---- the Talo roof: a long north-south gable with a cross gable towards the terrace; valleys where the two meet ---- */
function buildTaloRoof() {
  const M0 = HOUSES.find(h => h.id === 'taloM'), C0 = HOUSES.find(h => h.id === 'taloC'), E = M0.eave, Rg = M0.ridge;
  const Xn = gX(M0.r[1]), Xs = gX(M0.r[3]), Yw = gY(M0.r[0]), Ye = gY(M0.r[2]), Ym = (Yw + Ye) / 2, Yg = gY(C0.r[2]);
  const Xcn = gX(C0.r[1]), Xcs = gX(C0.r[3]), Xc = (Xcn + Xcs) / 2, ov = 0.3, og = 0.22, B = 5.5;
  const sm = (Rg - E) / (Ye - Ym), sc = (Rg - E) / (Xcs - Xc), rc = snowMix(MC.RF_BLK, 0.05);
  const hE = Y => Rg - sm * (Y - Ym), hW = Y => Rg - sm * (Ym - Y), hS = X => Rg - sc * (X - Xc), hN = X => Rg - sc * (Xc - X);
  const strips = (a, b, extra = []) => { const cs = new Set([a, b, ...extra.filter(v => v > a && v < b)]), c = [...cs].sort((p, q) => p - q), out = []; for (let i = 0; i < c.length - 1; i++) { const n = Math.max(1, Math.ceil((c[i + 1] - c[i]) / 1.0)); for (let j = 0; j < n; j++) out.push([c[i] + (c[i + 1] - c[i]) * j / n, c[i] + (c[i + 1] - c[i]) * (j + 1) / n]); } return out; };
  const RBI = HOUSES.indexOf(M0), put = (poly, col, cx, cy) => MPARTS.push({ rb: RBI, k: cx + cy + B, wp: true, c: [cx, cy, E], rad: 2.4, polys: [pw(poly, col)] });
  // west slope of the long roof
  for (const [a, b] of strips(Xn - og, Xs + og)) put([[a, Ym, Rg], [b, Ym, Rg], [b, Yw - ov, hW(Yw - ov)], [a, Yw - ov, hW(Yw - ov)]], sh(rc, 0.8), (a + b) / 2, (Ym + Yw) / 2);
  // east slope of the long roof: bounded by the valleys where the cross gable stands
  const Yv = X => X >= Xs ? null : X <= Xcn ? null : X >= Xc ? Ym + (X - Xc) / (Xcs - Xc) * (Ye - Ym) : Ym + (Xc - X) / (Xc - Xcn) * (Ye - Ym);
  const edgeE = X => { const v = (X > Xcn && X < Xcs) ? Yv(X) : null; return v === null ? Ye + ov : v; };
  for (const [a, b] of strips(Xn - og, Xs + og, [Xcn, Xc, Xcs])) {
    const ya = (a > Xcn - 1e-6 && a < Xcs + 1e-6) ? edgeE(a + 1e-6) : Ye + ov, yb = (b > Xcn - 1e-6 && b < Xcs + 1e-6) ? edgeE(b - 1e-6) : Ye + ov;
    put([[a, Ym, Rg], [b, Ym, Rg], [b, yb, hE(yb)], [a, ya, hE(ya)]], sh(rc, 1.04), (a + b) / 2, (Ym + Math.max(ya, yb)) / 2);
  }
  // cross gable, south slope and north slope, from the valleys out to the gable end
  const Yvs = Y => Y >= Ye ? Xc : Xc + (Y - Ym) / (Ye - Ym) * (Xcs - Xc), Yvn = Y => Y >= Ye ? Xc : Xc - (Y - Ym) / (Ye - Ym) * (Xc - Xcn);
  const eps = 1e-6, hiS = Y => Y >= Ye - eps ? Xcs + ov : Yvs(Y), loN = Y => Y >= Ye - eps ? Xcn - ov : Yvn(Y);
  for (const [a, b] of strips(Ym, Yg + og, [Ye])) {
    const ma = (a + b) / 2, Ya = ma > Ye ? a : a, ea = ma > Ye ? Xcs + ov : Yvs(a), eb = ma > Ye ? Xcs + ov : Yvs(b);
    put([[Xc, a, hS(Xc)], [Xc, b, hS(Xc)], [eb, b, hS(eb)], [ea, a, hS(ea)]], sh(rc, 0.97), (Xc + (ea + eb) / 2) / 2 + 0.4, ma);
    const na = ma > Ye ? Xcn - ov : Yvn(a), nb = ma > Ye ? Xcn - ov : Yvn(b);
    put([[na, a, hN(na)], [nb, b, hN(nb)], [Xc, b, hN(Xc)], [Xc, a, hN(Xc)]], sh(rc, 0.78), (Xc + (na + nb) / 2) / 2, ma);
  }
  // white barge boards along the gable end
  const bg = (X0, X1, h0, h1) => MPARTS.push({ rb: RBI, k: (X0 + X1) / 2 + Yg + og + B + 0.2, wp: true, c: [(X0 + X1) / 2, Yg, E], rad: 6, polys: [pw([[X0, Yg + og, h0], [X1, Yg + og, h1], [X1, Yg + og, h1 - 0.2], [X0, Yg + og, h0 - 0.2]], sh([240, 238, 232], FACE.S))] });
  bg(Xcs + ov, Xc, hS(Xcs + ov), Rg); bg(Xc, Xcn - ov, Rg, hN(Xcn - ov));
}
buildTaloRoof();
// vertical walls are stored along u; turn the ones that run along y by a quarter turn
for (const o of SNOW_OBST) if (o.rot) { o.h = Math.PI / 2; delete o.rot; }

/* ---- by the Halli: a stack of boards drying (1) and the start poses of the trailer and the bucket (2) ---- */
{
  const Cx = gX(-44), Cy = gY(670);
  // (1) stack of boards: layers of planks separated by sticks, snow on top
  {
    const x0 = Cx + 0.8, x1 = Cx + 2.7, y0 = Cy + 1.7, y1 = Cy + 5.7, kb = x1 + (y0 + y1) / 2 - 0.3, W1 = [218, 180, 124], W2 = [202, 162, 106], DK = [96, 70, 46];
    wbox(x0 + 0.06, y0 + 0.06, 0, x1 - 0.06, y1 - 0.06, 1.95, DK, kb - 0.05, 3);            // dark core shows in the gaps between layers
    for (let i = 0; i < 7; i++) {
      const z0 = 0.22 + i * 0.255, z1 = z0 + 0.2, c = i % 2 ? W2 : W1;
      wbox(x0, y0, z0, x1, y1, z1, c, kb + i * 0.002, 3);
    }
    wbox(x0, y0, 0, x1, y0 + 0.28, 0.22, DK, kb - 0.04, 3); wbox(x0, y1 - 0.28, 0, x1, y1, 0.22, DK, kb - 0.04, 3);   // bearers
    for (const yy of [y0 + 0.5, (y0 + y1) / 2, y1 - 0.5]) wbox(x0 - 0.05, yy - 0.06, 1.96, x1 + 0.05, yy + 0.06, 2.04, DK, kb + 0.02, 3);   // top sticks
    wbox(x0 + 0.05, y0 + 0.05, 2.04, x1 - 0.05, y1 - 0.05, 2.18, [240, 244, 250], kb + 0.03, 3, 'w');   // snow cap
    footU.push([x0, y0, x1, y1]); SHAD.push({ u: [x0, y0, x1, y1], h: 2.4 }, { u: [x0, y0, x1, y1], h: 2.4, ao: false });   // varjo kaksinkertaisena: näkyy lumella yhtä selvästi kuin kärryn varjo
    SNOW_OBST.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, h: 0, rect: [-(x1 - x0) / 2, (x1 - x0) / 2, (y1 - y0) / 2] });
  }
  // (2) the orange two-wheel trailer is a movable machine now (ptool.js): start pose here, drawbar towards +y
  TRAILER_START.x = Cx + 4.95; TRAILER_START.y = Cy + 2.6; TRAILER_START.h = Math.PI / 2;
  BUCKET_START.x = Cx + 7.2; BUCKET_START.y = Cy + 1.9; BUCKET_START.h = 0;
}

/* ---- yard furniture: flag pole, garden swing, trees ---- */
{
  const fx = FLAG.x, fy = FLAG.y;
  wbox(fx - 0.1, fy - 0.1, 0, fx + 0.1, fy + 0.1, 8.4, MC.WHT, fx + fy + 0.3, 0.5);
  MPARTS.push({ k: fx + fy + 0.5, wp: true, c: [fx, fy + 0.8, 7.8], rad: 1.4, polys: [
    only('w', pw([[fx, fy, 8.35], [fx, fy + 1.86, 8.35], [fx, fy + 1.86, 6.95], [fx, fy, 6.95]], 'rgb(134,154,190)')),      // lipun reuna erottuu vaaleasta hangesta
    pw([[fx, fy, 8.3], [fx, fy + 1.8, 8.3], [fx, fy + 1.8, 7.0], [fx, fy, 7.0]], sh(MC.WHT, FACE.E)),
    pw([[fx, fy + 0.5, 8.3], [fx, fy + 0.76, 8.3], [fx, fy + 0.76, 7.0], [fx, fy + 0.5, 7.0]], sh([44, 84, 170], FACE.E)),
    pw([[fx, fy, 7.78], [fx, fy + 1.8, 7.78], [fx, fy + 1.8, 7.52], [fx, fy, 7.52]], sh([44, 84, 170], FACE.E))] });
  SNOW_OBST.push({ x: fx, y: fy, h: 0, thin: true, rect: [-0.2, 0.2, 0.2] });
  SHAD.push({ u: [fx - 0.17, fy - 0.17, fx + 0.17, fy + 0.17], h: 8.4, ao: false });                       // lipputangon varjo: sama valon suunta kuin rakennuksilla (dx -0.16·z, dy 0.45·z)
  SHAD.push({ poly: [[fx, fy, 8.3], [fx, fy + 1.8, 8.3], [fx, fy + 1.8, 7.0], [fx, fy, 7.0]] });       // ja lipun varjo
  // wooden terrace on the east side of the Talo
  {
    const xa = gX(145), xb = gX(203), ya = gY(510) + 0.05, yb = gY(527), zt = 0.5, WD = [158, 114, 72], n = Math.ceil(xb - xa), dx = (xb - xa) / n;
    const np = Math.round((yb - ya) / 0.34), dy = (yb - ya) / np;
    for (let i = 0; i < n; i++) {
      const x0 = xa + i * dx, x1 = x0 + dx, polys = [pw([[x0, ya, zt], [x1, ya, zt], [x1, yb, zt], [x0, yb, zt]], sh([84, 58, 38], 1))];
      for (let j = 0; j < np; j++) {
        const y0 = ya + j * dy + 0.02, y1 = ya + (j + 1) * dy - 0.02, v = 0.9 + 0.2 * hh(j * 7 + 3, 11), tz = zt + 0.004;
        polys.push(pw([[x0, y0, tz], [x1, y0, tz], [x1, y1, tz], [x0, y1, tz]], sh(WD, v * 1.04)));
        if (hh(i * 13 + j, 5) > 0.55) { const a = x0 + dx * (0.2 + 0.5 * hh(i, j)), tz2 = zt + 0.008; polys.push(pw([[a, y0 + 0.04, tz2], [a + 0.05, y0 + 0.04, tz2], [a + 0.05, y1 - 0.04, tz2], [a, y1 - 0.04, tz2]], sh(WD, v * 0.8))); }
      }
      polys.push(pw([[x1, ya, 0], [x1, yb, 0], [x1, yb, zt], [x1, ya, zt]], sh(WD, FACE.E * 0.85)));
      polys.push(pw([[x0, yb, 0], [x1, yb, 0], [x1, yb, zt], [x0, yb, zt]], sh(WD, FACE.S * 0.85)));
      MPARTS.push({ k: (x0 + x1) / 2 + yb - 0.2, wp: true, c: [(x0 + x1) / 2, (ya + yb) / 2, zt], rad: dx + 1.6, polys });
    }
    SNOW_OBST.push({ x: (xa + xb) / 2, y: (ya + yb) / 2, h: 0, rect: [-(xb - xa) / 2, (xb - xa) / 2, (yb - ya) / 2] });
    // steps down to the yard, in front of the deck near the north end
    const sa = gX(160), sb = gX(176), WS = [150, 108, 68];
    // varjot maahan: terassi, portaat, kaiteet (rimojen välistä pääsee valoa, siksi haaleampi) ja kesän kukkalaatikot
    SHAD.push({ u: [xa, ya, xb, yb], h: 0.9 }, { u: [sa, yb, sb, yb + 1.5], h: 0.35 });
    for (const [a, b] of [[xa, sa], [sb, xb]]) SHAD.push({ poly: [[a, yb, 0.5], [b, yb, 0.5], [b, yb, 1.6], [a, yb, 1.6]], al: 0.55 }, { u: [a + 0.2, yb + 0.32, b - 0.2, yb + 0.78], h: 0.36, on: 's' });
    SHAD.push({ poly: [[xa, ya, 0.5], [xa, yb, 0.5], [xa, yb, 1.6], [xa, ya, 1.6]], al: 0.55 });
    for (let k = 0; k < 3; k++) wbox(sa, yb + 0.5 * k, 0, sb, yb + 0.5 * (k + 1), zt - 0.17 * (k + 1), WS, (sa + sb) / 2 + yb + 0.5 * k + 0.3, 2);
    SNOW_OBST.push({ x: (sa + sb) / 2, y: yb + 0.75, h: 0, rect: [-(sb - sa) / 2, (sb - sa) / 2, 0.75] });
    // white fence with vertical pickets: south end, front (with a gap for the steps) and north end
    const FW = [244, 242, 236], fk = (x, y) => x + yb + 0.45 + (y - yb) * 0.001, FH = 1.0, pw2 = 0.07;
    const post = (x, y) => wbox(x - 0.09, y - 0.09, zt, x + 0.09, y + 0.09, zt + FH + 0.1, FW, fk(x, y), 0.6);
    const run = (x0, y0, x1, y1) => {          // a straight fence run from (x0,y0) to (x1,y1) along one axis
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / 0.32)), alongX = Math.abs(x1 - x0) > 1e-6;
      const h = (a, b, c0, c1, za, zb) => alongX ? wbox(a, y0 - 0.04, za, b, y0 + 0.04, zb, FW, fk((a + b) / 2, y0), 1) : wbox(x0 - 0.04, a, za, x0 + 0.04, b, zb, FW, fk(x0, (a + b) / 2), 1);
      const lo = alongX ? Math.min(x0, x1) : Math.min(y0, y1), hi = alongX ? Math.max(x0, x1) : Math.max(y0, y1);
      h(lo, hi, 0, 0, zt + FH - 0.06, zt + FH + 0.06); h(lo, hi, 0, 0, zt + 0.18, zt + 0.26);          // top rail and bottom rail
      for (let i = 1; i < n; i++) { const c = lo + (hi - lo) * i / n; if (alongX) wbox(c - pw2 / 2, y0 - pw2 / 2, zt + 0.26, c + pw2 / 2, y0 + pw2 / 2, zt + FH - 0.06, FW, fk(c, y0), 0.5); else wbox(x0 - pw2 / 2, c - pw2 / 2, zt + 0.26, x0 + pw2 / 2, c + pw2 / 2, zt + FH - 0.06, FW, fk(x0, c), 0.5); }
    };
    const yf = yb - 0.1, xs = xb - 0.1, xn = xa + 0.1;
    run(xs, ya, xs, yf);                      // south end (runs along y)
    run(xn, ya, xn, yf);                      // north end
    run(xs, yf, sb, yf);                      // front, south part
    run(sa, yf, xn, yf);                      // front, north part
    for (const [x, y] of [[xs, ya + 0.1], [xs, yf], [sb, yf], [sa, yf], [xn, yf], [xn, ya + 0.1]]) post(x, y);
  }
}
/* ---- small glass greenhouse south of the Talo ---- */
{
  const gx0 = gX(268), gx1 = gX(290), gy0 = gY(468), gy1 = gY(503), E = 1.7, Rg = 2.7, ym = (gy0 + gy1) / 2;
  const GL = 'rgba(176,222,238,0.34)', GL2 = 'rgba(196,232,244,0.42)', GLS = 'rgba(206,238,246,0.2)', FR = 'rgb(236,238,232)', back = [], beds = [], front = []; let polys = beds;      // kesällä taimet (psummer.js, GH) piirretään takalasien ja etulasien väliin
  footU.push([gx0, gy0, gx1, gy1]);
  // plants and a bench inside
  for (const yy of [gy0 + 1.0, ym + 0.5]) for (let i = 0; i < 4; i++) {
    const xa = gx0 + 0.5 + i * (gx1 - gx0 - 1) / 4, xb = xa + (gx1 - gx0 - 1) / 4 - 0.25, col = i % 2 ? [60, 130, 70] : [72, 150, 78];
    polys.push(pw([[xa, yy, 0.7], [xb, yy, 0.7], [xb, yy + 1.5, 0.7], [xa, yy + 1.5, 0.7]], sh([128, 94, 62], 1)));
    polys.push(only('w', pw([[xa + 0.1, yy + 0.2, 1.15], [xb - 0.1, yy + 0.2, 1.15], [xb - 0.1, yy + 1.3, 1.15], [xa + 0.1, yy + 1.3, 1.15]], sh(col, 1))));
    polys.push(pw([[xb, yy, 0], [xb, yy + 1.5, 0], [xb, yy + 1.5, 0.7], [xb, yy, 0.7]], sh([110, 80, 54], FACE.E)));
    polys.push(pw([[xa, yy + 1.5, 0], [xb, yy + 1.5, 0], [xb, yy + 1.5, 0.7], [xa, yy + 1.5, 0.7]], sh([110, 80, 54], FACE.S)));
  }
  polys = back;
  // back glass first: north-west gable end, back slope
  polys.push(pw([[gx0, gy0, 0], [gx0, gy1, 0], [gx0, gy1, E], [gx0, ym, Rg], [gx0, gy0, E]], GL));
  polys.push(pw([[gx0, gy0, E], [gx1, gy0, E], [gx1, ym, Rg], [gx0, ym, Rg]], GL));
  polys.push(pw([[gx0, gy0, 0], [gx1, gy0, 0], [gx1, gy0, E], [gx0, gy0, E]], GL));
  polys = front;
  // front glass: south gable end (x1), east wall (y1), front roof slope
  polys.push(pw([[gx1, gy0, 0], [gx1, gy1, 0], [gx1, gy1, E], [gx1, ym, Rg], [gx1, gy0, E]], GL2, GLS));
  polys.push(pw([[gx0, gy1, 0], [gx1, gy1, 0], [gx1, gy1, E], [gx0, gy1, E]], GL2, GLS));
  polys.push(pw([[gx0, ym, Rg], [gx1, ym, Rg], [gx1, gy1, E], [gx0, gy1, E]], GL2, GLS));
  // frame: posts, eaves, ridge, glazing bars
  const bar = (a, b, w = 0.05) => polys.push(pw([[a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], [b[0] + w, b[1], b[2]], [b[0] - w, b[1], b[2]]], FR));
  const bary = (a, b, w = 0.05) => polys.push(pw([[a[0], a[1] - w, a[2]], [a[0], a[1] + w, a[2]], [b[0], b[1] + w, b[2]], [b[0], b[1] - w, b[2]]], FR));
  for (const x of [gx0, gx1]) for (const y of [gy0, gy1]) bar([x, y, 0], [x, y, E], 0.07);
  for (let i = 1; i < 4; i++) { const x = gx0 + (gx1 - gx0) * i / 4; bar([x, gy1, 0], [x, gy1, E]); bar([x, gy1, E], [x, ym, Rg]); }
  for (let i = 1; i < 3; i++) { const y = gy0 + (gy1 - gy0) * i / 3; bary([gx1, y, 0], [gx1, y, y < ym ? E + (Rg - E) * (y - gy0) / (ym - gy0) : E + (Rg - E) * (gy1 - y) / (gy1 - ym)]); }
  bary([gx1, ym, 0], [gx1, ym, Rg]);
  bary([gx1, gy1, E], [gx0, gy1, E], 0.07); bar([gx1, gy1, 0.02], [gx1, gy1, 0.02], 0.0);
  polys.push(pw([[gx0, ym - 0.06, Rg], [gx1, ym - 0.06, Rg], [gx1, ym + 0.06, Rg], [gx0, ym + 0.06, Rg]], FR));
  polys.push(pw([[gx1, gy0, 0], [gx1, gy1, 0], [gx1, gy1, 0.06], [gx1, gy0, 0.06]], FR));
  polys.push(pw([[gx0, gy1, 0], [gx1, gy1, 0], [gx1, gy1, 0.06], [gx0, gy1, 0.06]], FR));
  const k = (gx0 + gx1) / 2 + gy1 + 0.5, part = (dk, on, polys) => MPARTS.push({ on, k: k + dk, wp: true, c: [(gx0 + gx1) / 2, ym, 1.2], rad: 6, polys });
  part(0, 'w', [...beds, ...back]); part(0, 's', [...back, ...beds]); part(0.1, undefined, front);      // talvella pöydät himmeinä huurteisen takalasin läpi, kesällä kirkkaina sen edessä
  Object.assign(GHOUSE, { x0: gx0, x1: gx1, y0: gy0, ym, k });
  SNOW_OBST.push({ x: (gx0 + gx1) / 2, y: ym, h: 0, rect: [-(gx1 - gx0) / 2, (gx1 - gx0) / 2, (gy1 - gy0) / 2] });
  GLH.push({ x0: gx0, y0: gy0, x1: gx1, y1: gy1, e: E, r: Rg, ax: 'x', glass: true });
}
/* ---- kivikasa joen rannassa: jokainen kivi on kallistettu ellipsoidi, kuva lasketaan pikseli kerrallaan (muotovalo, kivien varjot toisiinsa, tummat raot) ----
   Pudotus: isoimmat ensin, kukin kivi hakeutuu matalimpaan koloon. Muutama pikkukivi on vierinyt joelle päin. */
const STONES = [];                                         // { x, y (paikka), list (kivet, suhteessa paikkaan) }; valinnaiset: occ = varjostavat naapurit, on = 's' vain kesällä, only = 'c' pelkkä kivi | 'g' pelkkä varjo
function mkStone(R, x, y, z, r) {
    const th = R() * 6.283, tl = (R() - 0.5) * 0.7, ta = R() * 6.283, a = r * (1 + R() * 0.32), b = r * (0.82 + R() * 0.2), c = r * (0.62 + R() * 0.2), ct = Math.cos(th), st = Math.sin(th);
    const n = [Math.sin(tl) * Math.cos(ta), Math.sin(tl) * Math.sin(ta), Math.cos(tl)]; let u = [ct - n[0] * (ct * n[0] + st * n[1]), st - n[1] * (ct * n[0] + st * n[1]), -n[2] * (ct * n[0] + st * n[1])]; const ul = Math.hypot(...u); u = u.map(v => v / ul);
    const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    return { x, y, z, r, m: [...u.map(q => q / a), ...v.map(q => q / b), ...n.map(q => q / c)], t: [[150, 150, 152], [134, 138, 146], [164, 156, 146], [120, 122, 128], [158, 138, 130], [172, 170, 164]][(R() * 6) | 0], s: (R() * 999) | 0 };
  }
{
  const X = gX(290), Y = gY(630), R = rng(77), mk = (x, y, z, r) => mkStone(R, x, y, z, r);
  const heap = [], N = 64;
  for (let i = 0; i < N; i++) {
    const r = i < 14 ? 0.5 + R() * 0.17 : i < 40 ? 0.33 + R() * 0.13 : 0.17 + R() * 0.11; let best = null;
    for (let k = 0; k < 70; k++) {
      const an = R() * 6.283, q = Math.pow(R(), 0.6) * (i < 40 ? 1 : 1.18), x = Math.cos(an) * q * (2.15 - r * 0.6), y = Math.sin(an) * q * (1.85 - r * 0.6);
      let z = r * 0.55; for (const h of heap) { const d = Math.hypot(h.x - x, h.y - y), s = (h.r + r) * 0.86; if (d < s) z = Math.max(z, h.z + Math.sqrt(s * s - d * d) * 0.8); }
      const sc = z + q * 0.3 + Math.max(0, z - 0.3 - 1.35 * Math.max(0, 1 - Math.hypot(x / 2.1, y / 1.8))) * 8;     // loiva kartio: ylemmät kivet keskemmälle
       if (!best || sc < best.sc) best = { x, y, z, sc };
    }
    heap.push(mk(best.x, best.y, best.z, r));
  }
  STONES.push({ x: X, y: Y, list: heap });
  for (let i = 0; i < 7; i++) { const r = 0.14 + R() * 0.16; STONES.push({ x: X - 1.4 + R() * 3.4, y: Y + 2.3 + R() * 2.2, list: [mk(0, 0, r * 0.5, r)] }); }
  SNOW_OBST.push({ x: X, y: Y, h: 0, rect: [-2.2, 2.2, 1.9] });      // joen ja kasan väliin jää kaista kaikille koneille
}
function stoneSprite(S, win) {                                // { c: kivet, g: varjo maahan, ox, oy }; lasketaan kerran vuodenaikaa kohti
  const key = win ? 'sw' : 'ss'; if (S[key]) return S[key];
  let ex = 0, zt = 0; for (const s of S.list) { ex = Math.max(ex, Math.hypot(s.x, s.y) + s.r * 1.4); zt = Math.max(zt, s.z + s.r); }
  const ox = Math.ceil(ex * TW / 2 * 1.42 + zt * 14) + 3, up = Math.ceil(zt * ZH + ex * TH / 2 * 1.42) + 3, w = ox * 2, h = up + Math.ceil(ex * TH / 2 * 1.42 + zt * 6) + 5;
  const mkc = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, c = mkc(), g = mkc(), ci = c.getContext('2d').createImageData(w, h), gi = g.getContext('2d').createImageData(w, h);
  const V = [1, 1, TH / ZH], ll = Math.hypot(0.16, 0.45, 1), L = [0.16 / ll, -0.45 / ll, 1 / ll];   // katsoja ja valo (sama suunta kuin rakennusten varjoilla)
  const cast = (o, d, far) => {                                // far: kauimmainen osuma (lähinnä katsojaa), muuten onko yhtään estettä edessä
    let bt = -1e9, bs = null;
    for (const s of far ? S.list : S.occ || S.list) {
      const m = s.m, x = o[0] - s.x, y = o[1] - s.y, z = o[2] - s.z, p0 = m[0] * x + m[1] * y + m[2] * z, p1 = m[3] * x + m[4] * y + m[5] * z, p2 = m[6] * x + m[7] * y + m[8] * z;
      const q0 = m[0] * d[0] + m[1] * d[1] + m[2] * d[2], q1 = m[3] * d[0] + m[4] * d[1] + m[5] * d[2], q2 = m[6] * d[0] + m[7] * d[1] + m[8] * d[2];
      const A = q0 * q0 + q1 * q1 + q2 * q2, B = p0 * q0 + p1 * q1 + p2 * q2, C = p0 * p0 + p1 * p1 + p2 * p2 - 1, D = B * B - A * C; if (D <= 0) continue;
      const t = (-B + Math.sqrt(D)) / A; if (far) { if (t > bt) { bt = t; bs = s; } } else if (t > 0.02) return (-B - Math.sqrt(D)) / A > -0.05 ? Math.max(0.01, (-B - Math.sqrt(D)) / A) : 0.01;
    }
    return far ? bs && { t: bt, s: bs } : 0;
  };
  const AO = [[0.7, 0, 0.7], [-0.7, 0, 0.7], [0, 0.7, 0.7], [0, -0.7, 0.7], [0, 0, 1]];
  const occ = o => { let a = 0; for (const d of AO) { const t = cast(o, d, false); if (t) a += Math.max(0, 1 - t / 0.9); } return a / AO.length; };
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const a = (px - ox + 0.5) / (TW / 2), b = (py - up + 0.5) / (TH / 2), o = [(b - a) / 2, (a + b) / 2, 0], H = cast(o, V, true), i = (py * w + px) * 4;
    if (!H || H.t < 0) {                                      // maa: kasan heittämä varjo ja tumma reuna kivien juuressa
      const sh = cast(o, L, false), ao = occ(o), al = Math.min(0.62, (sh ? 0.34 : 0) + ao * 0.5); if (al > 0.03) { gi.data[i] = win ? 34 : 18; gi.data[i + 1] = win ? 46 : 32; gi.data[i + 2] = win ? 92 : 26; gi.data[i + 3] = al * 255; } continue;
    }
    const s = H.s, m = s.m, p = [o[0] + H.t, o[1] + H.t, H.t * V[2]], x = p[0] - s.x, y = p[1] - s.y, z = p[2] - s.z, l0 = m[0] * x + m[1] * y + m[2] * z, l1 = m[3] * x + m[4] * y + m[5] * z, l2 = m[6] * x + m[7] * y + m[8] * z;
    let n = [m[0] * l0 + m[3] * l1 + m[6] * l2, m[1] * l0 + m[4] * l1 + m[7] * l2, m[2] * l0 + m[5] * l1 + m[8] * l2]; const nl = Math.hypot(...n); n = n.map(v => v / nl);
    const f = 5, bu = q => vnoise(l0 * f * s.r * 2 + 20 + q, l1 * f * s.r * 2 + 20 + l2 * 3, s.s) - 0.5, flat = n.slice(); n = [n[0] + bu(0) * 0.5, n[1] + bu(31) * 0.5, n[2] + bu(67) * 0.35]; const nn = Math.hypot(...n); n = n.map(v => v / nn);      // epätasainen pinta
    const e = [p[0] + flat[0] * 0.03, p[1] + flat[1] * 0.03, p[2] + flat[2] * 0.03], lit0 = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]), sh = lit0 > 0 && cast(e, L, false), ao = occ(e), gr = hh(px * 5 + s.s, py * 9 + 3);
    let k = (0.3 + 0.16 * n[2] + lit0 * (sh ? 0.08 : 0.72)) * (1 - ao * 0.85); let col = s.t;
    if (win && flat[2] > 0.62 + bu(5) * 0.5 && ao < 0.3) { col = [236, 242, 251]; k = 0.62 + lit0 * (sh ? 0.12 : 0.42) - ao * 0.5; }                                    // lunta kivien päällä
    else {
      k += (gr > 0.93 ? 0.12 : gr < 0.08 ? -0.12 : (gr - 0.5) * 0.06);                                                                                                      // graniitin täplät
      if (!win && flat[2] > 0.25 && vnoise(p[0] * 3.1 + 50, p[1] * 3.1 + 50, 7) > 0.7 && gr > 0.25) col = gr > 0.6 ? [116, 138, 74] : [96, 118, 64];                          // sammalta
    }
    k = Math.max(0.1, Math.round(k * 11) / 11); ci.data[i] = col[0] * k; ci.data[i + 1] = col[1] * k; ci.data[i + 2] = Math.min(255, col[2] * k + (win ? 6 : 2)); ci.data[i + 3] = 255;
  }
  c.getContext('2d').putImageData(ci, 0, 0); g.getContext('2d').putImageData(gi, 0, 0); return S[key] = { c, g, ox, oy: up };
}
function drawStoneShadows() { for (const S of STONES) { if (S.only === 'c' || S.on === (summer ? 'w' : 's')) continue; const q = P([S.x, S.y, 0]); if (q[0] < -180 || q[0] > IW + 180 || q[1] < -120 || q[1] > IH + 120) continue; const s = stoneSprite(S, !summer); ctx.drawImage(s.g, q[0] - s.ox, q[1] - s.oy); } }
const TREES = [];
{
  const plan = [], R = rng(11), add = (x, y, t, obst) => plan.push({ x, y, t, s: 0.8 + R() * 0.45, obst });
  // Talon pohjoispuolella pihlaja (Esko 28.12.), Navetan itäpuolella koivut
  for (const [wx, wy, t] of [[485, 112, 'p'], [772, 190, 'b'], [806, 150, 'b'], ])
    add(gX(wy), gY(wx), t, true);
  // kaksi koivua Talon takana lännessä (Eskon merkitsemät paikat 25.12.2026): eivät peitä kukkapenkkiä eikä ajoreittiä
  add(gX(153), gY(414), 'b', true); add(gX(182), gY(415), 'b', true);
  // spruces along the west edge of the field, from the south up to the road
  { const Rw = rng(31); for (let wy = 318; wy > 100; wy -= 17 + Rw() * 6) add(gX(wy), gY(340 + Rw() * 10), 's', true); }
  for (let i = 0; i < 900 && plan.length < 110; i++) {
    const x = 1.6 + R() * (MS - 3.2), y = 1.6 + R() * (MS - 3.2);
    if (x > PX0 - 2.8 && x < RIVER + 3.5 && y > PY0 - 2.8 && y < 115.8) continue;
    if (x > RIVER - 1.5) continue;
    if (plan.some(t => Math.hypot(t.x - x, t.y - y) < 3.2)) continue;
    add(x, y, 's', y > 115 && x > PX0 - 1);                    // entisen itäreunan kuuset seisovat nyt pellon keskellä: niihin voi törmätä
  }
  // itäpelto: muutama yksittäinen kuusi, uusi itäreuna (törmättävä rivi + tausta sen takana) ja pohjoisreunan jatko; tie jää vapaaksi
  const Re = rng(77), far = (x, y, d) => Math.abs(x - roadE(y)) > 6.2 && x < RIVER - 1.5 && !plan.some(t => Math.hypot(t.x - x, t.y - y) < d);
  for (const [x, y] of [[33, 129], [47, 134.5], [58, 126], [73, 133], [88, 128], [92, 137]]) add(x, y, 's', true);
  for (let x = 3; x < RIVER - 2; x += 4 + Re() * 2.4) { const y = 142.6 + Re() * 1.8; if (far(x, y, 2.6)) add(x, y, 's', true); }
  for (let x = 1.6; x < RIVER - 2; x += 2.6 + Re() * 2) { const y = 147.6 + Re() * 3; if (far(x, y, 2.4)) add(x, y, 's', false); }
  for (let y = 121; y < 147; y += 3.4 + Re() * 2.4) { const x = 1.6 + Re() * 2.4; if (far(x, y, 2.6)) add(x, y, 's', false); }
  // jokainen törmättävä puu pitää voida kiertää Reinolla (Esko 28.12.): väli toisiin puihin TGAP ja kartan reunaan TEDGE, liian tiheät jätetään pois
  const TGAP = 7, TEDGE = 3.8, put = p => {
    const T = { x: p.x, y: p.y, t: p.t, s: p.s }, X = p.x, Y = p.y, sc = p.s; TREES.push(T); if (p.obst) SNOW_OBST.push(T.ob = { x: X, y: Y, h: 0, thin: true, rect: [-0.45, 0.45, 0.45] });
    if (p.t !== 's') { const H = 9 * sc; SHAD.push({ poly: [[X - 0.3, Y, 0], [X + 0.3, Y, 0], [X + 0.18, Y, H * 0.62], [X - 0.18, Y, H * 0.62]], al: 1 }); SHAD.push({ x: X, y: Y, rings: [[H * 0.5, 0.9 * sc], [H * 0.78, 1.5 * sc], [H, 0.8 * sc]], ao: false, al: 0.6 }); }
    else { const H = 9.4 * 1.05 * sc, k = 1.05 * sc; SHAD.push({ x: X, y: Y, rings: [[0, 1.9 * k], [H * 0.3, 1.35 * k], [H * 0.62, 0.7 * k]], tip: H, ao: false }); }
  };
  // reunan takana olevat taustapuut siirretään ajettavalle puolelle, jos siellä on peltoa ja tilaa; muuten ne jäävät pois, joten yksikään puu ei ole tavoittamattomissa
  const roomy = (x, y) => {
    for (const o of SNOW_OBST) if (!o.thin && Math.hypot(Math.max(0, Math.abs(x - o.x) - (o.h ? o.rect[2] : o.rect[1])), Math.max(0, Math.abs(y - o.y) - (o.h ? o.rect[1] : o.rect[2]))) < 5.6) return false;
    for (let a = 0; a < 6.28; a += 0.5) for (const r of [0, 1.8, 3.4]) { const wx = mwx(y + r * Math.sin(a)), wy = mwy(x + r * Math.cos(a)); if (mikRoad(wx, wy) > 0.5 || inPoly(YARD_N, wx, wy) || inPoly(YARD_S, wx, wy) || inPoly(SAND, wx, wy)) return false; }
    return true;
  };
  for (const p of [...plan.filter(p => p.t !== 's'), ...plan.filter(p => p.t === 's' && p.obst), ...plan.filter(p => p.t === 's' && !p.obst)]) {
    if (p.t === 's') {
      p.x = Math.max(PX0 + 0.8 + TEDGE, Math.min(PX1 - TEDGE, p.x)); p.y = Math.max(PY0 + 0.8 + TEDGE, Math.min(PY1 - 0.8 - TEDGE, p.y));
      if (TREES.some(t => Math.hypot(t.x - p.x, t.y - p.y) < TGAP) || !p.obst && !roomy(p.x, p.y)) continue;
      p.obst = true;
    }
    put(p);
  }
}
const BARE = (() => {
  const c = document.createElement('canvas'); c.width = 44; c.height = 60; const g = c.getContext('2d'), R = rng(3);
  const br = (x, y, a, l, w, d) => {
    if (d < 0) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l;
    g.strokeStyle = '#4a3f38'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    g.strokeStyle = 'rgba(244,247,255,0.8)'; g.lineWidth = Math.max(1, w - 1); g.beginPath(); g.moveTo(x - 1, y - 1); g.lineTo(x2 - 1, y2 - 1); g.stroke();
    const n = d > 1 ? 2 : 1 + (R() < 0.6 ? 1 : 0);
    for (let i = 0; i < n; i++) br(x2, y2, a + (i ? 1 : -1) * (0.35 + R() * 0.35), l * (0.66 + R() * 0.12), Math.max(1, w * 0.7), d - 1);
  };
  br(22, 58, -Math.PI / 2, 16, 3, 3); br(22, 44, -Math.PI / 2 - 0.9, 11, 2, 2); br(22, 40, -Math.PI / 2 + 0.9, 11, 2, 2);
  return c;
})();

/* ---- large tree sprites (the world is twice as wide, so the trees have to be taller too) ---- */
let makeSpruce;
const SPRUCE_V = (() => {                                // kuusi: ensin runko, sitten kaartuvat havuoksat kiehkuroina alhaalta ylös, taakse osoittavat ensin; neljä varianttia
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (h, k) => 'rgb(' + hex(h).map(v => Math.max(0, Math.min(255, Math.round(v * k)))).join() + ')';
  const make = (seed, snow = true) => {
    const { g, cut, done } = rigRec(100, 210, 207, 8), R = rng(seed);
    g.lineCap = 'round'; g.lineJoin = 'round';
    // runko: kapenee ylöspäin, valoisa vasen puoli, lumi tyvellä
    const tw = y => 1.0 + (y - 6) / 200 * 4.4;
    g.fillStyle = '#4a3220'; g.beginPath(); g.moveTo(50 - tw(6), 6); g.lineTo(50 + tw(6), 6); g.lineTo(50 + tw(207), 207); g.lineTo(50 - tw(207), 207); g.closePath(); g.fill();
    g.fillStyle = '#6a4d36'; g.beginPath(); g.moveTo(50 - tw(6), 6); g.lineTo(50, 6); g.lineTo(50, 207); g.lineTo(50 - tw(207), 207); g.closePath(); g.fill();
    if (snow) { g.fillStyle = '#e8eff8'; g.fillRect(50 - 7, 204, 14, 3); g.fillStyle = '#cfdcec'; g.fillRect(50 - 5, 206, 10, 2); }
    // tumma ydin, ettei oksien väleistä näy lunta (vain latvasta ensimmäiseen kiehkuraan asti)
    const N = 17 + (seed % 3), yb = 176 + (R() * 6 - 3), yt = 14 + R() * 4, lean = (R() - 0.5) * 3;
    g.fillStyle = '#173626'; g.beginPath(); g.moveTo(50 + lean * 0.3, yt - 4); g.lineTo(50 + 22, yb - 4); g.lineTo(50 - 22, yb - 4); g.closePath(); g.fill();
    cut({ trunk: true });
    const GREENS = ['#2f6340', '#2c5f3d', '#346a44', '#2a5c3c'];
    for (let j = 0; j < N; j++) {                          // alin kiehkura ensin: ylemmät oksat peittävät alempia
      const f = j / (N - 1), y = yb - f * (yb - yt) + (R() - 0.5) * 3, Lmax = 47 * Math.pow(1 - f, 0.82) * (0.92 + R() * 0.16) + 5;
      const nb = f > 0.88 ? 4 : 6 + (R() < 0.45 ? 1 : 0), a0 = R() * 6.283, bs = [];
      for (let b = 0; b < nb; b++) bs.push({ a: a0 + b / nb * 6.283 + (R() - 0.5) * 0.8, L: Lmax * (0.78 + R() * 0.32), dr: 0.75 + R() * 0.6, g: GREENS[(R() * 4) | 0], sn: R() < 0.55 + f * 0.3 });
      bs.sort((p, q) => Math.sin(p.a) - Math.sin(q.a));    // sin<0: kauempana (piirretään ensin), sin>0: lähempänä katsojaa
      for (const o of bs) {
        const depth = (Math.sin(o.a) + 1) / 2, shade = 0.72 + depth * 0.3, lx = Math.cos(o.a) * o.L, ly = Math.sin(o.a) * o.L * 0.3;
        const drp = (5 + o.L * 0.17) * o.dr, tx = 50 + lean * f + lx, ty = y + ly + drp, cx = 50 + lean * f + lx * 0.5, cy = y + ly * 0.45 - 3;
        const Wd = 4.2 + o.L * 0.15, pts = [];
        for (let k = 0; k <= 10; k++) {                    // keskilinja: kaareva oksa, kärki roikkuu
          const t = k / 10, x0 = 50 + lean * f, y0 = y, x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * tx, yy = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * ty;
          pts.push([x, yy + t * t * 1.5, Wd * Math.pow(1 - t, 0.55) + 0.8]);
        }
        const poly = (up, dn, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, yy, w], i) => { const Y = yy - w * up; i ? g.lineTo(x, Y) : g.moveTo(x, Y); }); for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0], pts[i][1] + pts[i][2] * dn); g.closePath(); g.fill(); };
        poly(0.5, 0.55, mix(o.g, shade));                                  // oksa
        poly(0.5, -0.05, mix('#3f7d4e', shade * 0.98));                    // valoisa yläreuna
        poly(-0.2, 0.55, mix('#173626', shade * 1.15));                    // varjoisa alareuna
        g.strokeStyle = mix('#173626', shade * 1.1); g.lineWidth = 1.5;     // roikkuvat havut alapuolella
        for (const t of [0.3, 0.5, 0.7, 0.9]) { const q = pts[Math.round(t * 10)]; g.beginPath(); g.moveTo(q[0], q[1] + q[2] * 0.5); g.lineTo(q[0] + (R() - 0.5) * 2, q[1] + q[2] * 0.5 + 2.5 + R() * 3); g.stroke(); }
        if (snow && o.sn && depth > 0.2) {                                         // lunta oksan päällä, kasautuu kärkeen
          g.strokeStyle = '#f2f7fd'; g.lineWidth = 2; g.beginPath(); const s0 = 2 + ((R() * 2) | 0), s1 = 7 + ((R() * 2) | 0);
          for (let k = s0; k <= s1; k++) { const q = pts[k]; k === s0 ? g.moveTo(q[0], q[1] - q[2] * 0.5 - 0.5) : g.lineTo(q[0], q[1] - q[2] * 0.5 - 0.5); } g.stroke();
          g.fillStyle = '#dfe9f6'; const q = pts[s1]; g.fillRect(Math.round(q[0]) - 1, Math.round(q[1] - q[2] * 0.4), 3, 2);
        }
        cut({ x: 50 + lean * f, y, side: Math.cos(o.a), flex: 0.75 + 0.5 * o.L / 50 });      // jokainen havuoksa kääntyy rungon liitoskohdasta
      }
    }
    g.strokeStyle = '#2a5a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(50 + lean, yt + 6); g.lineTo(50 + lean * 1.1, yt - 6); g.stroke();   // latvan kärki
    g.strokeStyle = '#173626'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(50 + lean * 1.1, yt - 6); g.lineTo(50 + lean * 1.1, yt - 11); g.stroke();
    cut({ x: 50 + lean, y: yt + 6, flex: 1.2 });
    return done();
  };
  makeSpruce = make; return [5, 17, 29, 41].map(s => make(s));
})();
const SPRUCE_L = SPRUCE_V[0];
const spruceFor = t => SPRUCE_V[(Math.abs(Math.floor(t.x * 13.7 + t.y * 7.3)) % 4)];
const leafy = t => t.t !== 's';                             // koivu 'b' tai pihlaja 'p'
const bareTree = (seed, rowan) => {                       // paljas lehtipuu (kesäpuut: psummer.js); rowan = pihlaja: sileä harmaa runko, talvella ei marjoja (Esko 28.12.)
  const { g, cut, done } = rigRec(130, 200, 198, 20), R = rng(seed);
  const br = (x, y, a, l, w, d, par) => {                 // par: oksa, johon tämä liittyy (undefined = runko itse)
    if (d < 0) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l;
    g.strokeStyle = rowan ? '#5d544e' : '#4a3f38'; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    g.strokeStyle = 'rgba(244,247,255,0.8)'; g.lineWidth = Math.max(1.5, w * 0.4); g.beginPath(); g.moveTo(x - w * 0.2, y - 1); g.lineTo(x2 - w * 0.2, y2 - 1); g.stroke();
    const me = par === undefined ? (cut({ trunk: true }), -1) : cut({ par, x, y, side: Math.cos(a), flex: [1.1, 0.9, 0.65, 0.4][d] });
    const n = d > 1 ? 2 : 1 + (R() < 0.6 ? 1 : 0);
    for (let i = 0; i < n; i++) br(x2, y2, a + (i ? 1 : -1) * (0.35 + R() * 0.35), l * (0.68 + R() * 0.12), Math.max(1.5, w * 0.68), d - 1, me);
  };
  if (rowan) { br(65, 198, -Math.PI / 2, 46, 9, 4); br(65, 160, -Math.PI / 2 - 0.5, 25, 6, 3, -1); br(65, 154, -Math.PI / 2 + 0.5, 25, 6, 3, -1); }
  else { br(65, 198, -Math.PI / 2, 52, 9, 4); br(65, 150, -Math.PI / 2 - 0.8, 36, 5, 3, -1); br(65, 138, -Math.PI / 2 + 0.8, 36, 5, 3, -1); }
  return done();
};
const BARE_L = bareTree(8), ROWAN_W = bareTree(5, true);

/* ---- the ground under the snow ---- */
const SANDC = [176, 150, 108], SAND2 = [160, 136, 98], FLOOR = [96, 92, 88], GRASS = [82, 104, 62], GRASS2 = [70, 92, 52], FIELD = [118, 106, 74], FIELD2 = [102, 92, 64], GRAVEL = [124, 110, 92], GRAV2 = [136, 121, 100], GRAV3 = [112, 100, 86];
function inBld(x, y) { for (const f of footU) if (x > f[0] && x < f[2] && y > f[1] && y < f[3]) return true; return false; }
const riverEdge = y => RIVER + 0.22 * Math.sin(y * 1.7) + 0.14 * Math.sin(y * 4.3 + 1);
function mikGround(x, y, n) {
  if (summer) return summerGround(x, y, n);
  if (x > riverEdge(y)) { const rp = hh(Math.floor(x * 3), Math.floor(y * 6)); return x < riverEdge(y) + 0.3 ? [196, 210, 228] : rp > 0.85 ? [92, 124, 150] : n > 0.9 ? [74, 104, 130] : [46, 76, 100]; }
  const wx = mwx(y), wy = mwy(x);
  if (inBld(x, y)) return FLOOR;
  if (mikRoad(wx, wy) > 0.5) return n < 0.12 ? GRAV3 : n > 0.88 ? GRAV2 : GRAVEL;
  if (inPoly(SAND, wx, wy)) return n < 0.3 ? SAND2 : n > 0.9 ? [190, 165, 122] : SANDC;
  if (inPoly(YARD_N, wx, wy) || inPoly(YARD_S, wx, wy)) {
    const g = n < 0.3 ? GRASS2 : GRASS;
    const pt = hh(Math.floor(x * 4), Math.floor(y * 4)), pt2 = hh(Math.floor(x * 11) + 7, Math.floor(y * 11) + 3);      // frost and thin snow lie in patches on the lawn
    const f = pt > 0.5 ? 0.35 + (pt - 0.5) * 0.9 : 0, k = Math.max(f * (pt2 > 0.35 ? 1 : 0.35), n > 0.86 ? 0.55 : 0);
    return k > 0 ? [g[0] + (222 - g[0]) * k, g[1] + (230 - g[1]) * k, g[2] + (238 - g[2]) * k] : g;
  }
  return n < 0.4 ? FIELD2 : FIELD;
}

/* ---- pakkaspäivän harva, kevyt lumihile (maailman koordinaateissa) ---- */
const SF = [], SFR = 30, SFH = 18; let sfInit = false;
for (let i = 0; i < 80; i++) SF.push({ x: 0, y: 0, z: 0, vz: 1.3 + Math.random() * 1.2, ph: Math.random() * 6.28, big: Math.random() < 0.25 });
function snowfallStep(dt) {                      // flakes live in the world: they fall straight down and drift with the wind, whatever the tractor does
  const cx = active.x, cy = active.y;
  if (!sfInit) { sfInit = true; for (const f of SF) { f.x = cx + (Math.random() * 2 - 1) * SFR; f.y = cy + (Math.random() * 2 - 1) * SFR; f.z = Math.random() * SFH; } }
  for (const f of SF) {
    f.z -= f.vz * dt; f.x += (0.25 + Math.sin(f.ph + time * 0.8) * 0.18) * dt; f.y += (0.35 + Math.cos(f.ph * 1.3 + time * 0.7) * 0.18) * dt;
    if (f.z < 0) { f.z += SFH; f.x = cx + (Math.random() * 2 - 1) * SFR; f.y = cy + (Math.random() * 2 - 1) * SFR; }
    f.x = cx + (((f.x - cx + SFR) % (2 * SFR)) + 2 * SFR) % (2 * SFR) - SFR; f.y = cy + (((f.y - cy + SFR) % (2 * SFR)) + 2 * SFR) % (2 * SFR) - SFR;
  }
}
function drawSnowfall() {
  ctx.fillStyle = '#ffffff';
  for (const f of SF) { const q = P([f.x, f.y, f.z]); if (q[0] < -2 || q[1] < -2 || q[0] > IW || q[1] > IH) continue; ctx.globalAlpha = (f.big ? 0.7 : 0.5); const s = f.big ? 2 : 1; ctx.fillRect(q[0], q[1], s, s); }
  ctx.globalAlpha = 1;
}

/* ---- can the tractor be seen from the camera, or is a building in the way? ---- */
function occByB(b, x, y, z) {                  // is the point hidden behind building b (seen from the camera)?
  for (let t = 0.3; t < 16; t += 0.3) {
    const px = x + t, py = y + t, pz = z + 0.909 * t;
    if (px > b.x0 && px < b.x1 && py > b.y0 && py < b.y1) {
      const top = b.ax === 'y' ? b.e + (b.r - b.e) * (1 - Math.abs(px - (b.x0 + b.x1) / 2) / ((b.x1 - b.x0) / 2)) : b.e + (b.r - b.e) * (1 - Math.abs(py - (b.y0 + b.y1) / 2) / ((b.y1 - b.y0) / 2));
      if (pz < top) return true;
    }
  }
  return false;
}
function occludedAt(x, y, z) {
  for (const b of HB) if (b.a < 0.5 && occByB(b, x, y, z)) return true;
  return false;
}
