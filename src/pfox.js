/* ================= KETTU: kävelee Mikkolan talvessa ja jättää jalanjäljet lumeen (kokeilu) ================= */
// Kun traktori lähtee hallista, kettu tulee kuvan koillisnurkasta, pysähtyy Hallin nurkalle ja kävelee siitä Talon luo.
// Se pysyttelee kaukana traktorista (jos traktori tulee lähelle, kettu hölkkää pois päin) mutta jää välillä näkyviin,
// ja lopulta se menee kauemmas ja poistuu ruudusta. Jäljet haalenevat lumessa parissakymmenessä sekunnissa.
// Kaikki on pelin yksiköissä (x = lounaaseen, y = itään); reitti on piirretty käsin rakennusten, puiden ja Kuivaajan välistä.
const FOXC = { WALK: 1.8, TROT: 3.2, ENTER: 2.4, SHY: 8, NEAR: 12, FAR: 24, STEP: 0.55, LIFE: 14, FADE: 5 };
const FOX = { st: 'wait', x: 0, y: 0, h: 0, face: 1, ph: 0, t: 0, wi: 0, wp: [], stride: 0, side: 1, mv: 0, pause: 0, waitT: 0, flee: false, idle: 0, nextAt: 30, fleeT: 0, sniff: 0, stuck: 0, sx: 0, sy: 0 };
const FOXPR = [];                                           // jalanjäljet: { x, y, h, a (ikä, s) }

function foxReset() { FOX.st = 'wait'; FOXPR.length = 0; }
function foxPath() {                                        // Hallin koillisnurkka -> Talo; viimeinen luku = tauko pisteessä (s)
  const H = HB[0];
  return [[H.x0 - 1.5, H.y1 + 1.2, 0], [H.x0 - 2.3, 68, 0], [H.x0 - 2.1, 56.5, 1.4], [38, 54.5, 0], [53, 51, 1.6], [58, 44, 0], [66, 44.5, 0], [70.5, 46, 0]];
}
const FOX_EXIT = [[64, 40, 0], [63.5, 27, 0], [63.5, -8, 0]];   // Talolta länteen metsän väliin ja pois kartalta

function foxFree(x, y) {
  if (summer && (soilNear(x, y) || x > riverEdge(y) - 0.7)) return false;             // kesällä joki on sulaa: eläimet kulkevat rantaa pitkin
  for (const f of footU) if (x > f[0] - 0.9 && x < f[2] + 0.9 && y > f[1] - 0.9 && y < f[3] + 0.9) return false;
  for (const o of SNOW_OBST) {                              // seinät, puut ja kivet: suorakaide kääntyneenä suuntaan o.h (kuten traktorin törmäys)
    const far = Math.max(-o.rect[0], o.rect[1]) + o.rect[2] + 1.3; if (x - o.x > far || o.x - x > far || y - o.y > far || o.y - y > far) continue;
    const c = Math.cos(o.h || 0), s = Math.sin(o.h || 0), u = (x - o.x) * c + (y - o.y) * s, v = -(x - o.x) * s + (y - o.y) * c;
    if (u > o.rect[0] - 0.6 && u < o.rect[1] + 0.6 && Math.abs(v) < o.rect[2] + 0.6) return false;
  }
  return true;
}
function foxMove(dx, dy) {                                  // liukuu esteen reunaa pitkin
  const F = FOX, nx = F.x + dx, ny = F.y + dy;
  if (foxFree(nx, ny)) { F.x = nx; F.y = ny; return true; }
  if (foxFree(nx, F.y)) { F.x = nx; return true; }
  if (foxFree(F.x, ny)) { F.y = ny; return true; }
  return false;
}
function foxSpawn() {                                       // kuvan oikea yläkulma (koillinen) kartan koordinaateissa
  const F = FOX, u = (IW + 14 - OX - GOX) / (TW / 2), v = (-14 - OY) / (TH / 2);
  const p = foxPath()[0];
  F.x = Math.max(1.5, (v - u) / 2); F.y = (v + u) / 2;
  F.h = Math.atan2(p[1] - F.y, p[0] - F.x); F.face = Math.sin(F.h) - Math.cos(F.h) >= 0 ? 1 : -1;
  F.st = 'enter'; F.wp = [p]; F.wi = 0; F.t = 0; F.pause = 0; F.waitT = 0; F.fleeT = 0; F.idle = 0; F.nextAt = 20 + Math.random() * 15; F.stride = 0; F.mv = 0; F.flee = false; F.stuck = 0; F.sx = F.x; F.sy = F.y;
}
function foxGo(st, wp) { const F = FOX; F.st = st; F.wp = wp; F.wi = 0; F.t = 0; F.pause = 0; F.stuck = 0; F.sx = F.x; F.sy = F.y; }
function foxLeave() {                                       // pois ruudusta: lähin piste reitillä ja siitä Talon ohi länteen
  const F = FOX, R = foxPath().slice(1).concat(FOX_EXIT); let bi = 0, bd = 1e9;
  R.forEach((w, i) => { const dd = Math.hypot(w[0] - F.x, w[1] - F.y); if (dd < bd) { bd = dd; bi = i; } });
  foxGo('leave', R.slice(bi));
}

function foxVisit() {                                       // kettu kävelee ruudun poikki: reuna -> keskelle nuuskimaan -> toiselle reunalle
  const F = FOX, T = tractor, w = (sx, sy) => { const u = (sx - OX - GOX) / (TW / 2), v = (sy - OY) / (TH / 2); return [(v - u) / 2, (v + u) / 2]; };
  F.idle = 0; F.nextAt = 25 + Math.random() * 25;
  for (let k = 0; k < 300; k++) {
    const l = Math.random() < 0.5, band = () => IH * (Math.random() < 0.5 ? 0.08 + Math.random() * 0.22 : 0.7 + Math.random() * 0.22), a = w(l ? -30 : IW + 30, band()), b = w(l ? IW + 30 : -30, band());
    let ok = a[0] > 2 && a[0] < 117 && a[1] > 2 && a[1] < MSY - 3 && b[0] > 2 && b[0] < 117 && b[1] > 2 && b[1] < MSY - 3;
    for (let t = 0; ok && t <= 1; t += 0.02) { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; if (!foxFree(x, y) || Math.hypot(x - T.x, y - T.y) < FOXC.SHY + 1 || smallMachines().some(m => Math.hypot(x - m.x, y - m.y) < FOXC.SHY + 1) || Math.hypot(x - david.x, y - david.y) < FOXC.SHY + 1) ok = false; }
    if (!ok) continue;
    F.x = a[0]; F.y = a[1]; F.h = Math.atan2(b[1] - a[1], b[0] - a[0]); F.face = Math.sin(F.h) - Math.cos(F.h) >= 0 ? 1 : -1;
    F.flee = false; F.fleeT = 0; F.stride = 0; F.mv = 0;
    foxGo('leave', [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 2.5], [b[0], b[1], 0]]); return;
  }
  F.idle = F.nextAt - 4;                                    // ei sopivaa reittiä juuri nyt: yritä pian uudestaan
}

function orbitT(A, ax, ay, dir) {                          // sivusuunta koneen ympäri: valitaan kerran (kohti reittipistettä) ja pidetään, ettei sahata edestakaisin
  if (!A.orb) { const cr = dir ? ax * dir[1] - ay * dir[0] : 0; A.orb = cr > 0.05 ? 1 : cr < -0.05 ? -1 : Math.random() < 0.5 ? 1 : -1; }
  A.orbT = 0; return [-ay * A.orb, ax * A.orb];
}
const foxNear = () => snowMachines.reduce((a, b) => Math.hypot(FOX.x - b.x, FOX.y - b.y) < Math.hypot(FOX.x - a.x, FOX.y - a.y) ? b : a);   // lähin kone (kettu väistää kaikkia)

function passMachine(A, dir, wp, T, d, shy, near, dt, canHold) {   // reitti vie koneen läheltä: kierretään kone kaukaa; jos määränpää on pelotusalueella, odotetaan kaukana (ei sahata edestakaisin)
  const R = shy + 1.5, wd = Math.hypot(wp[0] - T.x, wp[1] - T.y), r = { dir, hold: false, skip: false };
  if (canHold && wd < R) {                                           // määränpää on koneen vieressä: seisoskele ulkopuolella, jätä piste väliin jos kone ei lähde
    if (d < R + 1.5) { A.holdT = (A.holdT || 0) + dt; r.hold = true; r.dir = null; if (A.holdT > 8) { A.holdT = 0; r.skip = true; } }
    return r;
  }
  A.holdT = 0;
  if (!dir || d > near + 6) return r;
  const fx = wp[0] - A.x, fy = wp[1] - A.y, fl = fx * fx + fy * fy || 1, s = Math.max(0, Math.min(1, ((T.x - A.x) * fx + (T.y - A.y) * fy) / fl));
  const qx = A.x + fx * s, qy = A.y + fy * s, qd = Math.hypot(qx - T.x, qy - T.y);
  if (s <= 0 || qd >= R - 0.3) { A.pdS = 0; return r; }              // linja ohittaa koneen riittävän kaukaa
  let nx, ny;
  if (qd > 0.3) { nx = (qx - T.x) / qd; ny = (qy - T.y) / qd; }
  else { if (!A.pdS) A.pdS = Math.random() < 0.5 ? 1 : -1; nx = -dir[1] * A.pdS; ny = dir[0] * A.pdS; }
  const ox = T.x + nx * (R + 0.5) - A.x, oy = T.y + ny * (R + 0.5) - A.y, ol = Math.hypot(ox, oy) || 1;
  r.dir = [ox / ol, oy / ol]; return r;
}
function animalGone(A, m) {                                   // true = ei näy ruudulla (saa hävittää); muuten jatkaa kävelyä samaan suuntaan kunnes poistuu näkyvistä
  const q = P([A.x, A.y, 0]);
  if (q[0] < -m || q[0] > IW + m || q[1] < -m || q[1] > IH + m) { A.st = 'done'; return true; }
  let dx = A.x - active.x, dy = A.y - active.y, l = Math.hypot(dx, dy);                  // suunta pois kamerasta (kone on kameran keskellä)
  if (l < 1) { dx = Math.cos(A.h || 0); dy = Math.sin(A.h || 0); l = 1; }
  let ex = A.x + dx / l * 50, ey = A.y + dy / l * 50;
  if (summer && ex > RIVER - 2.5) { ex = RIVER - 2.5; ey = A.y + (dy >= 0 ? 50 : -50); }      // ei joen yli: rantaa pitkin pois
  A.wp.push([ex, ey, 0]); A.wi = A.wp.length - 1; A.route = null; A.stuck = 0; A.holdT = 0; return false;
}
function wallSteer(S, dir, dt, free) {                     // este edessä: käännytään seinän suuntaisesti (ja hieman poispäin), ei jäädä yrittämään seinää vasten
  if (S.avT > 0) { S.avT -= dt; if (S.avT > 0 && S.avD) return S.avD; }
  const L1 = 0.6, L2 = 1.3, x = S.x, y = S.y;
  if (free(x + dir[0] * L1, y + dir[1] * L1) && free(x + dir[0] * L2, y + dir[1] * L2)) return dir;
  let nx = 0, ny = 0;
  for (let k = 0; k < 16; k++) { const th = k / 16 * 6.2832, cx = Math.cos(th), cy = Math.sin(th); for (const r of [0.6, 1.2]) if (!free(x + cx * r, y + cy * r)) { nx -= cx; ny -= cy; break; } }
  let nl = Math.hypot(nx, ny);
  if (nl < 0.3) { nx = -dir[0]; ny = -dir[1]; nl = 1; }              // ei selvää reunaa: peruuta suunnasta
  nx /= nl; ny /= nl;                                                // normaali: pois päin esteestä
  let tx = -ny, ty = nx; const dd = tx * dir[0] + ty * dir[1];
  if (Math.abs(dd) < 0.05) { if (!S.avS) S.avS = Math.random() < 0.5 ? 1 : -1; tx *= S.avS; ty *= S.avS; } else if (dd < 0) { tx = -tx; ty = -ty; }
  let vx = tx + nx * 0.45, vy = ty + ny * 0.45; const vl = Math.hypot(vx, vy) || 1; vx /= vl; vy /= vl;
  if (!free(x + vx * L1, y + vy * L1)) { vx = nx; vy = ny; }          // kulma: suoraan pois päin
  S.avD = [vx, vy]; S.avT = 0.45; return S.avD;
}
/* ---- reitinhaku: jos suora linja on tukossa (nurkka, tasku rakennusten välissä), lasketaan A*-reitti ruudukossa ja seurataan sitä ---- */
let NAV = null;
function navGrid() {
  const sig = summer + ':' + footU.length + ':' + SNOW_OBST.length + ':' + (HB[0] ? HB[0].x0 : 0);
  if (NAV && NAV.sig === sig) return NAV;
  const N = 176, OFF = 12, g = new Uint8Array(N * N);
  for (let iy = 0; iy < N; iy++) for (let ix = 0; ix < N; ix++) g[iy * N + ix] = foxFree(ix - OFF, iy - OFF) ? 1 : 0;
  return NAV = { sig, N, OFF, g };
}
function navPath(x0, y0, x1, y1) {                          // palauttaa pisteet [x,y] tai null
  const G = navGrid(), N = G.N, O = G.OFF, g = G.g, cl = v => Math.max(0, Math.min(N - 1, v));
  const si = cl(Math.round(x0) + O) + cl(Math.round(y0) + O) * N;
  let gx = cl(Math.round(x1) + O), gy = cl(Math.round(y1) + O);
  if (!g[gx + gy * N]) { let best = 1e9, bx = gx, by = gy; for (let r = 1; r < 8; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const ax = gx + dx, ay = gy + dy; if (ax < 0 || ay < 0 || ax >= N || ay >= N || !g[ax + ay * N]) continue; const dd = dx * dx + dy * dy; if (dd < best) { best = dd; bx = ax; by = ay; } } gx = bx; gy = by; }
  const gi = gx + gy * N, open = [[0, si]], gs = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), closed = new Uint8Array(N * N);
  gs[si] = 0;
  const h = i => { const dx = Math.abs(i % N - gx), dy = Math.abs((i / N | 0) - gy); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  const push = e => { open.push(e); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
  const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } } return top; };
  let found = false;
  while (open.length) {
    const [, c] = pop(); if (closed[c]) continue; closed[c] = 1;
    if (c === gi) { found = true; break; }
    const cx = c % N, cy = c / N | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const ni = nx + ny * N; if (!g[ni] || closed[ni]) continue;
      if (dx && dy && (!g[cx + dx + cy * N] || !g[cx + (cy + dy) * N])) continue;      // ei kulman yli
      const ng = gs[c] + (dx && dy ? 1.414 : 1); if (ng < gs[ni]) { gs[ni] = ng; from[ni] = c; push([ng + h(ni), ni]); }
    }
  }
  if (!found) return null;
  const pts = []; for (let c = gi; c !== -1 && c !== si; c = from[c]) pts.push([c % N - O, (c / N | 0) - O]); pts.reverse();
  const los = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.35); for (let k = 1; k < n; k++) if (!foxFree(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)) return false; return true; };
  const out = []; let cur = [x0, y0], i = 0;
  while (i < pts.length) { let j = pts.length - 1; while (j > i && !los(cur, pts[j])) j--; out.push(pts[j]); cur = pts[j]; i = j + 1; }
  return out;
}
function pathSteer(S, dir, wp, dt, free) {                  // seuraa A*-reittiä jos sellainen on; muuten väistää esteitä paikallisesti ja pyytää reitin, jos tukossa yli 0,6 s
  if (S.rtWp !== wp) { S.route = null; S.rtWp = wp; S.blkT = 0; }
  if (S.route) {
    while (S.route.length && Math.hypot(S.route[0][0] - S.x, S.route[0][1] - S.y) < 0.9) S.route.shift();
    S.rtT = (S.rtT || 0) + dt;
    if (!S.route.length || S.rtT > 15) S.route = null;
    else { const q = S.route[0], l = Math.hypot(q[0] - S.x, q[1] - S.y) || 1; dir = [(q[0] - S.x) / l, (q[1] - S.y) / l]; }
  }
  const r = wallSteer(S, dir, dt, free);
  if (r !== dir && !S.route && wp) { S.blkT = (S.blkT || 0) + dt; if (S.blkT > 0.6) { S.blkT = 0; S.route = navPath(S.x, S.y, wp[0], wp[1]); S.rtT = 0; if (S.route && S.route.length) { const q = S.route[0], l = Math.hypot(q[0] - S.x, q[1] - S.y) || 1; return [(q[0] - S.x) / l, (q[1] - S.y) / l]; } } }
  else if (r === dir) S.blkT = Math.max(0, (S.blkT || 0) - dt);
  return r;
}
function shoreWp(A) {                                       // kesällä reittipiste joessa tai sen takana: kohde siirtyy rantaan, kulkusuuntaan päin
  const w = A.wp[A.wi]; if (summer && w && w[0] > RIVER - 2.4) A.wp[A.wi] = [RIVER - 2.5, w[1] >= A.y ? Math.max(w[1], A.y + 30) : Math.min(w[1], A.y - 30), w[2] || 0];
}
function foxStep(dt) {
  for (let i = FOXPR.length - 1; i >= 0; i--) { FOXPR[i].a += dt; if (FOXPR[i].a > FOXC.LIFE) FOXPR.splice(i, 1); }
  const F = FOX;
  if (F.st === 'done') { F.idle += dt; if (F.idle > F.nextAt) foxVisit(); return; }      // käy välillä kylässä
  if (F.st === 'wait') { if (tractor.y > HB[0].y1 + 1.0) foxSpawn(); else if (quadOut()) { F.st = 'done'; F.idle = 0; F.nextAt = 12; } return; }      // traktori on ajanut ulos hallista
  shoreWp(F); const T = foxNear();
  F.t += dt; F.sniff += dt;
  const d = Math.hypot(F.x - T.x, F.y - T.y), lv = F.st === 'leave', wp = F.wp[F.wi];
  let sp = 0, dir = null;
  if (F.st === 'sniff' || F.st === 'loiter') {              // seisoo ja nuuskii
    if (F.st === 'sniff' && F.t > 3.2) foxGo('path', foxPath().slice(1));
    else if (F.st === 'loiter' && F.t > 7) foxGo('leave', FOX_EXIT);
  } else if (wp) {
    if (F.pause > 0) F.pause -= dt;
    else {
      const tx = wp[0] - F.x, ty = wp[1] - F.y, td = Math.hypot(tx, ty) || 1;
      if (td < 0.7) {                                       // perillä: seuraava piste (tai tila vaihtuu)
        F.pause = F.st !== 'enter' ? wp[2] || 0 : 0; F.wi++;
        if (F.wi >= F.wp.length) { if (F.st === 'enter') foxGo('sniff', []); else if (F.st === 'path') foxGo('loiter', []); else if (animalGone(F, 50)) return; }
      } else {
        dir = [tx / td, ty / td]; sp = F.st === 'enter' ? FOXC.ENTER : FOXC.WALK;
        if (F.st === 'path' && d > FOXC.FAR && F.waitT < 20) { F.waitT += dt; sp = 0; }   // odottaa, että traktori tulee näkyviin
      }
    }
  }
  if (!F.flee && F.orb && (F.orbT = (F.orbT || 0) + dt) > 4) F.orb = 0;
  if (!F.flee && dir && wp) {
    const r = passMachine(F, dir, wp, T, d, FOXC.SHY, FOXC.NEAR, dt, !lv);
    if (r.hold) { dir = null; sp = 0; }
    else dir = r.dir;
    if (r.skip) { F.wi++; if (F.wi >= F.wp.length) { if (F.st === 'enter') foxGo('sniff', []); else if (F.st === 'path') foxGo('loiter', []); else if (animalGone(F, 50)) return; } }
  }
  const tv = Math.abs(T.speed || 0), shy = FOXC.SHY + Math.min(5, Math.max(0, tv - 2.4) * 1.7);     // nopea kone pelästyttää kauempaa
  if (d < shy) F.flee = true;
  if (F.flee) {                                             // pelästyy: hölkkää pois traktorin luota (reitin suuntaan, jos se ei ole traktoria kohti)
    if (d > FOXC.NEAR + shy - FOXC.SHY) F.flee = false;
    else {
      const ax = (F.x - T.x) / (d || 1), ay = (F.y - T.y) / (d || 1);
      const t = orbitT(F, ax, ay, dir); let vx = ax * 0.8 + t[0] * 1.1, vy = ay * 0.8 + t[1] * 1.1; if (dir && dir[0] * ax + dir[1] * ay > -0.3) { vx += dir[0] * 0.6; vy += dir[1] * 0.6; }   // pakenee kiertäen koneen ympäri, ei suoraan taakse
      const vl = Math.hypot(vx, vy) || 1; dir = [vx / vl, vy / vl]; sp = FOXC.TROT;
      if (tv > 2.6) {                                       // nopea kone: spurtti sivuun ajolinjalta
        sp = Math.min(7, tv * 1.25); const sg = Math.sign(T.speed), mx = Math.cos(T.h) * sg, my = Math.sin(T.h) * sg, rx = F.x - T.x, ry = F.y - T.y, sd = mx * ry - my * rx;
        if (rx * mx + ry * my > 0) { if (!F.dodge || Math.abs(sd) > 1.5) F.dodge = sd >= 0 ? 1 : -1; dir = [-my * F.dodge * 0.92 + mx * 0.4, mx * F.dodge * 0.92 + my * 0.4]; }
      } else F.dodge = 0;
      F.fleeT += dt; if (F.fleeT > 6 && !lv) { F.fleeT = 0; F.flee = false; foxLeave(); return; }   // liikaa kiusaamista: lähtee pois
    }
  }
  if (dir && sp > 0) {
    dir = F.flee ? wallSteer(F, dir, dt, foxFree) : pathSteer(F, dir, wp, dt, foxFree);
    const ox = F.x, oy = F.y, a = Math.atan2(dir[1], dir[0]);
    let dh = a - F.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    F.h += dh * Math.min(1, dt * (sp > FOXC.TROT ? 14 : 7));
    foxMove(Math.cos(F.h) * sp * dt, Math.sin(F.h) * sp * dt);
    if (!lv) { F.x = Math.max(1, Math.min(118, F.x)); F.y = Math.max(1, Math.min(MSY - 2, F.y)); }
    const mv = Math.hypot(F.x - ox, F.y - oy);
    F.mv = mv / dt; F.ph += mv * 1.55; F.stride += mv;
    const su = Math.sin(F.h) - Math.cos(F.h); if (Math.abs(su) > 0.2) F.face = su > 0 ? 1 : -1;
    while (F.stride >= FOXC.STEP) {                         // jalanjälki: vuorotellen vasen ja oikea
      F.stride -= FOXC.STEP; F.side = -F.side;
      FOXPR.push({ x: F.x - Math.cos(F.h) * 0.5 - Math.sin(F.h) * 0.04 * F.side, y: F.y - Math.sin(F.h) * 0.5 + Math.cos(F.h) * 0.04 * F.side, h: F.h, a: 0 });
    }
    F.stuck += dt;                                          // jumissa: ohita piste tai poistu
    if (Math.hypot(F.x - F.sx, F.y - F.sy) > 0.8) { F.sx = F.x; F.sy = F.y; F.stuck = 0; }
    else if (F.stuck > 3) { F.stuck = 0; F.orb = -(F.orb || 1); if (lv) { if (animalGone(F, 50)) return; } if (F.st === 'path' || F.st === 'enter') F.wi++; }
  } else { F.mv = 0; F.stuck = 0; F.sx = F.x; F.sy = F.y; }
  if (lv) { const q = P([F.x, F.y, 0]); if (q[0] < -70 || q[0] > IW + 70 || q[1] < -70 || q[1] > IH + 90) F.st = 'done'; }   // poissa ruudulta
}

/* ---- kettu: Forest Animals -paketin (mmorwynn, Quaternius CC0 -mallit) spritet, 8 suuntaa; data pfoxpack.js ----
   Kuvat suurennetaan Scale2x:llä (pyöristää vinot reunat), pienennetään pehmeästi 1,5-kertaiseksi ja sävytetään oranssimmaksi. */
const FOXZ = 1.5, FOXSET = {};                              // FOXZ = lopullinen koko suhteessa pakin isoon kokoon
function foxEPX(c) {                                        // Scale2x (32-bittiset vertailut, ei väliaikaisia taulukoita: nopea myös puhelimella)
  const w = c.width, h = c.height, o = document.createElement('canvas'); o.width = w * 2; o.height = h * 2;
  const sd = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h), S = new Uint32Array(sd.data.buffer);
  const og = o.getContext('2d', { willReadFrequently: true }), out = og.createImageData(w * 2, h * 2), D = new Uint32Array(out.data.buffer), W2 = w * 2;
  for (let y = 0; y < h; y++) {
    const ya = y > 0 ? y - 1 : 0, yb = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const xl = x > 0 ? x - 1 : 0, xr = x < w - 1 ? x + 1 : w - 1;
      const P0 = S[y * w + x], A = S[ya * w + x], B = S[y * w + xr], C = S[y * w + xl], Dn = S[yb * w + x], i = y * 2 * W2 + x * 2;
      D[i] = C === A && C !== Dn && A !== B ? A : P0;
      D[i + 1] = A === B && A !== C && B !== Dn ? B : P0;
      D[i + W2] = Dn === C && Dn !== B && C !== A ? C : P0;
      D[i + W2 + 1] = B === Dn && B !== A && Dn !== C ? Dn : P0;
    }
  }
  og.putImageData(out, 0, 0); return o;
}
function foxSoft(c) {                                      // pakin musta ääriviiva (tummat reunapikselit) vaihdetaan viereisen turkin väriin, vähän tummempana
  const w = c.width, h = c.height, g = c.getContext('2d', { willReadFrequently: true }), id = g.getImageData(0, 0, w, h), D = id.data, o = new Uint8ClampedArray(D);
  const A = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : D[(y * w + x) * 4 + 3];
  const edge = (x, y) => A(x, y) > 0 && (!A(x - 1, y) || !A(x + 1, y) || !A(x, y - 1) || !A(x, y + 1)) && D[(y * w + x) * 4] * 0.3 + D[(y * w + x) * 4 + 1] * 0.59 + D[(y * w + x) * 4 + 2] * 0.11 < 110;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!edge(x, y)) continue;
    let r = 0, gg = 0, b = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (A(xx, yy) > 0 && !edge(xx, yy)) { const k = (yy * w + xx) * 4; r += D[k]; gg += D[k + 1]; b += D[k + 2]; n++; } }
    if (n) { const k = (y * w + x) * 4; o[k] = r / n * FOXSH; o[k + 1] = gg / n * FOXSH; o[k + 2] = b / n * FOXSH; }
  }
  id.data.set(o); g.putImageData(id, 0, 0);
}
const FOXSH = 0.88;
function foxFrames(key) {                                   // kuvasarja (suunta + animaatio), valmistetaan kun tarvitaan ensimmäisen kerran
  let set = FOXSET[key]; if (set) return set.ready ? set : null;
  const d = FOXPK[key]; set = FOXSET[key] = { ready: false, d, f: [] };
  const img = new Image();
  img.onload = () => {
    let i = 0;
    const next = () => {                                    // yksi kuva kerrallaan, ettei peli nykäise
      const c = document.createElement('canvas'); c.width = d.w; c.height = d.h; c.getContext('2d', { willReadFrequently: true }).drawImage(img, i * d.w, 0, d.w, d.h, 0, 0, d.w, d.h);
      foxSoft(c); const e = foxEPX(c), o = document.createElement('canvas'); o.width = Math.round(d.w * FOXZ); o.height = Math.round(d.h * FOXZ);
      const g = o.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.filter = 'saturate(1.5) hue-rotate(-8deg) brightness(1.12)';
      g.drawImage(e, 0, 0, o.width, o.height); set.f[i] = o;
      if (++i < d.n) setTimeout(next, 0); else set.ready = true;
    };
    next();
  };
  img.src = d.src; return null;
}
function foxDirName() {                                     // näkyvä kulkusuunta ruudulla, 8 sektoria
  const F = FOX, vx = Math.sin(F.h) - Math.cos(F.h), vy = (Math.cos(F.h) + Math.sin(F.h)) * 0.5;
  return ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'][((Math.round(Math.atan2(vy, vx) / (Math.PI / 4)) % 8) + 8) % 8];
}
function foxSprite() {                                      // { c: kuva, ax, ay } tai null jos kuvat latautuvat vielä
  const F = FOX, dn = foxDirName();
  let an = 'idle', i;
  if (F.mv > 0.05) an = F.flee ? 'run' : 'walk'; else if (F.st === 'sniff' || F.st === 'loiter') an = 'eat';
  const set = foxFrames(an + '_' + dn); if (!set) return F.last || null;
  const n = set.d.n;
  if (an === 'walk' || an === 'run') i = Math.floor(F.ph / 2.9 * n) % n; else i = Math.floor(F.sniff * 10) % n;   // kävely/juoksu liikkeen mukaan, muut 10 kuvaa/s
  return F.last = { c: set.f[i], ax: Math.round(set.d.px * FOXZ), ay: Math.round(set.d.py * FOXZ) };
}
function foxParts(parts) {                                  // kettu lajiteltuna rakennusten ja puiden kanssa
  const F = FOX; if (F.st === 'wait' || F.st === 'done') return;
  const q = P([F.x, F.y, 0]); if (q[0] < -40 || q[0] > IW + 40 || q[1] < -40 || q[1] > IH + 60) return;
  const s = foxSprite(); if (s) parts.push({ k: depth([F.x, F.y, 0.3]), deco: { p: [F.x, F.y], spr: s.c, ax: s.ax, ay: s.ay, sc: 1 } });
}
function foxGhost() {                                      // rakennuksen takana: kettu näkyy läpi himmeänä (kuten traktori)
  const F = FOX; if (F.st === 'wait' || F.st === 'done') return;
  if (!HB.some(b => occByB(b, F.x, F.y, 0.5) || occByB(b, F.x, F.y, 1.3))) return;      // (ei a-ehtoa: Hallin taka-seinä on aina paikallaan)
  const s = foxSprite(); if (!s) return; const q = P([F.x, F.y, 0]); ctx.globalAlpha = 0.7; ctx.drawImage(s.c, q[0] - s.ax, q[1] - s.ay); ctx.globalAlpha = 1;
}
/* tassunjälki 5x4 pikseliä: varpaat edellä; kuvasta neljä suuntaa (ylös, alas, oikealle, vasemmalle) näkyvän kulkusuunnan mukaan */
const PAWS = (() => {
  const up = ['.a.a.', 'a...a', '.aaa.', '.aaa.'], rot = (m, cw) => m[0].split('').map((_, x) => m.map((r, y) => cw ? m[m.length - 1 - y][x] : m[y][m[0].length - 1 - x]).join(''));
  const mk = (m, col) => { const c = document.createElement('canvas'); c.width = m[0].length; c.height = m.length; const g = c.getContext('2d'); g.fillStyle = col;
    m.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'a') g.fillRect(x, y, 1, 1); })); return c; };
  const dirs = [up, up.slice().reverse(), rot(up, true), rot(up, false)];       // 0 ylös, 1 alas, 2 oikealle, 3 vasemmalle
  return { dent: dirs.map(m => mk(m, '#7d8fb8')), rim: dirs.map(m => mk(m, '#ffffff')) };
})();
function drawFoxGround() {
  if (summer) return;                                       // ei jälkiä nurmella
                                    // jalanjäljet ja varjo lumen päällä
  for (const p of FOXPR) {
    const f = p.a < FOXC.LIFE - FOXC.FADE ? 1 : Math.max(0, (FOXC.LIFE - p.a) / FOXC.FADE), q = P([p.x, p.y, 0]);
    const sx = Math.sin(p.h) - Math.cos(p.h), sy = (Math.cos(p.h) + Math.sin(p.h)) * 0.5, k = Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? 2 : 3) : (sy > 0 ? 1 : 0);
    const w = PAWS.dent[k].width, h = PAWS.dent[k].height;
    ctx.globalAlpha = 0.6 * f; ctx.drawImage(PAWS.rim[k], q[0] - (w >> 1) + 1, q[1] - (h >> 1) + 1);   // reunan kohokohta
    ctx.globalAlpha = 0.9 * f; ctx.drawImage(PAWS.dent[k], q[0] - (w >> 1), q[1] - (h >> 1));
  }
  ctx.globalAlpha = 1;
}
