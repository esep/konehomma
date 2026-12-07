/* ================= KETTU: kävelee Mikkolan talvessa ja jättää jalanjäljet lumeen (kokeilu) ================= */
// Kun traktori lähtee hallista, kettu tulee kuvan koillisnurkasta, pysähtyy Hallin nurkalle ja kävelee siitä Talon luo.
// Se pysyttelee kaukana traktorista (jos traktori tulee lähelle, kettu hölkkää pois päin) mutta jää välillä näkyviin,
// ja lopulta se menee kauemmas ja poistuu ruudusta. Jäljet haalenevat lumessa parissakymmenessä sekunnissa.
// Kaikki on pelin yksiköissä (x = lounaaseen, y = itään); reitti on piirretty käsin rakennusten, puiden ja Kuivaajan välistä.
const FOXC = { WALK: 1.8, TROT: 3.2, ENTER: 2.4, SHY: 8, NEAR: 12, FAR: 24, STEP: 0.55, LIFE: 14, FADE: 5 };
const FOX = { st: 'wait', x: 0, y: 0, h: 0, face: 1, ph: 0, t: 0, wi: 0, wp: [], stride: 0, side: 1, mv: 0, pause: 0, waitT: 0, flee: false, idle: 0, nextAt: 30, fleeT: 0, sniff: 0, stuck: 0, sx: 0, sy: 0 };
const FOXPR = [];                                           // jalanjäljet: { x, y, h, a (ikä, s) }

function foxPreload() { const ks = Object.keys(FOXPK); let i = 0; const next = () => { if (i < ks.length) { foxFrames(ks[i++]); setTimeout(next, 120); } }; setTimeout(next, 2500); }
function foxReset() { FOX.st = 'wait'; FOXPR.length = 0; }
function foxPath() {                                        // Hallin koillisnurkka -> Talo; viimeinen luku = tauko pisteessä (s)
  const H = HB[0];
  return [[H.x0 - 1.5, H.y1 + 1.2, 0], [H.x0 - 2.3, 68, 0], [H.x0 - 2.1, 56.5, 1.4], [38, 54.5, 0], [53, 51, 1.6], [58, 44, 0], [66, 44.5, 0], [70.5, 46, 0]];
}
const FOX_EXIT = [[64, 40, 0], [63.5, 27, 0], [63.5, -8, 0]];   // Talolta länteen metsän väliin ja pois kartalta

function foxFree(x, y) {
  for (const f of footU) if (x > f[0] - 0.9 && x < f[2] + 0.9 && y > f[1] - 0.9 && y < f[3] + 0.9) return false;
  for (const o of SNOW_OBST) {                              // seinät, puut ja kivet: suorakaide kääntyneenä suuntaan o.h (kuten traktorin törmäys)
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
  const F = FOX, u = (IW + 14 - OX - GW / 2) / (TW / 2), v = (-14 - OY) / (TH / 2);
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
  const F = FOX, T = tractor, w = (sx, sy) => { const u = (sx - OX - GW / 2) / (TW / 2), v = (sy - OY) / (TH / 2); return [(v - u) / 2, (v + u) / 2]; };
  F.idle = 0; F.nextAt = 25 + Math.random() * 25;
  for (let k = 0; k < 300; k++) {
    const l = Math.random() < 0.5, band = () => IH * (Math.random() < 0.5 ? 0.08 + Math.random() * 0.22 : 0.7 + Math.random() * 0.22), a = w(l ? -30 : IW + 30, band()), b = w(l ? IW + 30 : -30, band());
    let ok = a[0] > 2 && a[0] < 117 && a[1] > 2 && a[1] < 117 && b[0] > 2 && b[0] < 117 && b[1] > 2 && b[1] < 117;
    for (let t = 0; ok && t <= 1; t += 0.02) { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; if (!foxFree(x, y) || Math.hypot(x - T.x, y - T.y) < FOXC.SHY + 1 || Math.hypot(x - david.x, y - david.y) < FOXC.SHY + 1) ok = false; }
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
const foxNear = () => Math.hypot(FOX.x - david.x, FOX.y - david.y) < Math.hypot(FOX.x - tractor.x, FOX.y - tractor.y) ? david : tractor;   // lähin työkone (kettu väistää kaikkia)

function foxStep(dt) {
  for (let i = FOXPR.length - 1; i >= 0; i--) { FOXPR[i].a += dt; if (FOXPR[i].a > FOXC.LIFE) FOXPR.splice(i, 1); }
  const F = FOX;
  if (F.st === 'done') { F.idle += dt; if (F.idle > F.nextAt) foxVisit(); return; }      // käy välillä kylässä
  if (F.st === 'wait') { if (tractor.y > HB[0].y1 + 1.0) foxSpawn(); return; }      // traktori on ajanut ulos hallista
  const T = foxNear();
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
        if (F.wi >= F.wp.length) { if (F.st === 'enter') foxGo('sniff', []); else if (F.st === 'path') foxGo('loiter', []); else { F.st = 'done'; return; } }
      } else {
        dir = [tx / td, ty / td]; sp = F.st === 'enter' ? FOXC.ENTER : FOXC.WALK;
        if (F.st === 'path' && d > FOXC.FAR && F.waitT < 20) { F.waitT += dt; sp = 0; }   // odottaa, että traktori tulee näkyviin
      }
    }
  }
  if (!F.flee && F.orb && (F.orbT = (F.orbT || 0) + dt) > 4) F.orb = 0;
  if (!F.flee && dir && wp && d < FOXC.NEAR && !lv && Math.hypot(wp[0] - T.x, wp[1] - T.y) > FOXC.SHY + 1) {             // reitti vie koneen suuntaan: kierretään kone sivusta
    const ax = (F.x - T.x) / (d || 1), ay = (F.y - T.y) / (d || 1);
    if (dir[0] * ax + dir[1] * ay < -0.2) { const t = orbitT(F, ax, ay, dir); let vx = dir[0] + t[0] * 1.3 + ax * 0.5, vy = dir[1] + t[1] * 1.3 + ay * 0.5; const vl = Math.hypot(vx, vy) || 1; dir = [vx / vl, vy / vl]; }
  }
  if (d < FOXC.SHY) F.flee = true;
  if (F.flee) {                                             // pelästyy: hölkkää pois traktorin luota (reitin suuntaan, jos se ei ole traktoria kohti)
    if (d > FOXC.NEAR) F.flee = false;
    else {
      const ax = (F.x - T.x) / (d || 1), ay = (F.y - T.y) / (d || 1);
      const t = orbitT(F, ax, ay, dir); let vx = ax * 0.8 + t[0] * 1.1, vy = ay * 0.8 + t[1] * 1.1; if (dir && dir[0] * ax + dir[1] * ay > -0.3) { vx += dir[0] * 0.6; vy += dir[1] * 0.6; }   // pakenee kiertäen koneen ympäri, ei suoraan taakse
      const vl = Math.hypot(vx, vy) || 1; dir = [vx / vl, vy / vl]; sp = FOXC.TROT;
      F.fleeT += dt; if (F.fleeT > 6 && !lv) { F.fleeT = 0; F.flee = false; foxLeave(); return; }   // liikaa kiusaamista: lähtee pois
    }
  }
  if (dir && sp > 0) {
    const ox = F.x, oy = F.y, a = Math.atan2(dir[1], dir[0]);
    let dh = a - F.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    F.h += dh * Math.min(1, dt * 7);
    foxMove(Math.cos(F.h) * sp * dt, Math.sin(F.h) * sp * dt);
    if (!lv) { F.x = Math.max(1, Math.min(118, F.x)); F.y = Math.max(1, Math.min(118, F.y)); }
    const mv = Math.hypot(F.x - ox, F.y - oy);
    F.mv = mv / dt; F.ph += mv * 1.55; F.stride += mv;
    const su = Math.sin(F.h) - Math.cos(F.h); if (Math.abs(su) > 0.2) F.face = su > 0 ? 1 : -1;
    while (F.stride >= FOXC.STEP) {                         // jalanjälki: vuorotellen vasen ja oikea
      F.stride -= FOXC.STEP; F.side = -F.side;
      FOXPR.push({ x: F.x - Math.cos(F.h) * 0.5 - Math.sin(F.h) * 0.04 * F.side, y: F.y - Math.sin(F.h) * 0.5 + Math.cos(F.h) * 0.04 * F.side, h: F.h, a: 0 });
    }
    F.stuck += dt;                                          // jumissa: ohita piste tai poistu
    if (Math.hypot(F.x - F.sx, F.y - F.sy) > 0.8) { F.sx = F.x; F.sy = F.y; F.stuck = 0; }
    else if (F.stuck > 3) { F.stuck = 0; F.orb = -(F.orb || 1); if (lv) { F.st = 'done'; return; } if (F.st === 'path' || F.st === 'enter') F.wi++; }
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
    for (let i = 0; i < d.n; i++) {
      const c = document.createElement('canvas'); c.width = d.w; c.height = d.h; c.getContext('2d', { willReadFrequently: true }).drawImage(img, i * d.w, 0, d.w, d.h, 0, 0, d.w, d.h);
      foxSoft(c); const e = foxEPX(c), o = document.createElement('canvas'); o.width = Math.round(d.w * FOXZ); o.height = Math.round(d.h * FOXZ);
      const g = o.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.filter = 'saturate(1.5) hue-rotate(-8deg) brightness(1.12)';
      g.drawImage(e, 0, 0, o.width, o.height); set.f[i] = o;
    }
    set.ready = true;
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
function drawFoxGround() {                                  // jalanjäljet ja varjo lumen päällä
  for (const p of FOXPR) {
    const f = p.a < FOXC.LIFE - FOXC.FADE ? 1 : Math.max(0, (FOXC.LIFE - p.a) / FOXC.FADE), q = P([p.x, p.y, 0]);
    const sx = Math.sin(p.h) - Math.cos(p.h), sy = (Math.cos(p.h) + Math.sin(p.h)) * 0.5, k = Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? 2 : 3) : (sy > 0 ? 1 : 0);
    const w = PAWS.dent[k].width, h = PAWS.dent[k].height;
    ctx.globalAlpha = 0.6 * f; ctx.drawImage(PAWS.rim[k], q[0] - (w >> 1) + 1, q[1] - (h >> 1) + 1);   // reunan kohokohta
    ctx.globalAlpha = 0.9 * f; ctx.drawImage(PAWS.dent[k], q[0] - (w >> 1), q[1] - (h >> 1));
  }
  ctx.globalAlpha = 1;
}
