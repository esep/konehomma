/* ================= HIRVI: tulee ruutuun alhaalta/vasemmalta, syö hetken ja jatkaa yläoikealle (kokeilu) ================= */
// Samaa tapaa kuin kettu (pfox.js), mutta eri suunnasta: kettu tulee oikealta yläkulmasta, hirvi ruudun alareunasta tai vasemmalta
// ja kulkee vinosti poikki. Se pysähtyy kesken matkan syömään (eat), väistää traktoria (juoksee pois päin) ja jättää kaviojäljet lumeen.
// Spritet: Forest Animals (mmorwynn; mallit Quaternius, CC0), valkoinen kaula-alue maalattu ruumiin väriseksi ja koko tummennettu (data: pstagpack.js).
const STAGC = { WALK: 1.5, TROT: 4.4, SHY: 10, NEAR: 14, STEP: 1.2, LIFE: 14, FADE: 5, WAIT: 12, Z: 2, ZY: 1.12 };   // ZY: korkeussuunnan lisäkerroin (hirvi on korkeajalkaisempi ja lyhytselkäisempi kuin saksanhirvi)
const STAG = { st: 'wait', x: 0, y: 0, h: 0, ph: 0, t: 0, et: 0, mv: 0, stride: 0, side: 1, flee: false, fleeT: 0, idle: 0, nextAt: 0, wt: 0, wp: [], wi: 0, pause: 0, stuck: 0, sx: 0, sy: 0, ex: 0, ey: 0, retry: 0 };
const STAGPR = [];                                          // kaviojäljet: { x, y, h, a (ikä, s) }

function stagReset() { STAG.st = 'wait'; STAG.wt = 0; STAG.idle = 0; STAGPR.length = 0; }
const stagFree = (x, y) => foxFree(x, y) && foxFree(x + 1.2, y) && foxFree(x - 1.2, y) && foxFree(x, y + 1.2) && foxFree(x, y - 1.2);   // iso eläin: väljemmin kuin kettu
function stagMove(dx, dy) {                                 // liukuu esteen reunaa pitkin
  const S = STAG, nx = S.x + dx, ny = S.y + dy;
  if (foxFree(nx, ny)) { S.x = nx; S.y = ny; return true; }
  if (foxFree(nx, S.y)) { S.x = nx; return true; }
  if (foxFree(S.x, ny)) { S.y = ny; return true; }
  return false;
}
function stagVisit(force, auto) {                           // force: tulee vasemmalta; auto: ei ohiteta koneiden väistämistä                                      // reitti: alareunasta (tai vasemmalta) syöntipaikalle ruudulle ja sieltä yläreunasta tai oikealta pois
  const S = STAG, T = tractor, w = (sx, sy) => { const u = (sx - OX - GOX) / (TW / 2), v = (sy - OY) / (TH / 2); return [(v - u) / 2, (v + u) / 2]; };
  S.idle = 0; S.nextAt = 55 + Math.random() * 50;
  let relax = false;                                        // H-näppäimellä: jos ei löydy reittiä koneiden väistämisellä, yritetään ilman sitä
  const clear = (a, b) => { for (let t = 0; t <= 1; t += 0.02) { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; if (!stagFree(x, y) || (!relax && (Math.hypot(x - T.x, y - T.y) < STAGC.SHY + 1 || smallMachines().some(m => Math.hypot(x - m.x, y - m.y) < STAGC.SHY + 1) || Math.hypot(x - david.x, y - david.y) < STAGC.SHY + 1))) return false; } return true; };
  const inw = p => p[0] > 2 && p[0] < 117 && p[1] > 2 && p[1] < MSY - 3;
  for (let k = 0; k < (force && !auto ? 800 : 400); k++) {           // tulo: alareuna tai vasen reuna -> syöntipaikka ruudulla -> poistuminen yläreunasta tai oikealta
    if (k === 400) relax = true;
    const e = [120, 95, 70, 50][k % 4], fromBottom = !force && Math.random() < 0.6;
    const a = fromBottom ? w(IW * (0.02 + Math.random() * 0.45), IH + e) : w(-e, IH * (0.45 + Math.random() * 0.45));
    const m = w(IW * (0.12 + Math.random() * 0.76), IH * (0.2 + Math.random() * 0.65));
    const b = Math.random() < 0.5 ? w(IW * (0.55 + Math.random() * 0.43), -e) : w(IW + e, IH * (0.05 + Math.random() * 0.45));
    if (!inw(a) || !inw(m) || !inw(b) || !clear(a, m) || !clear(m, b)) continue;
    S.x = a[0]; S.y = a[1]; S.h = Math.atan2(m[1] - a[1], m[0] - a[0]); S.ex = b[0]; S.ey = b[1];
    S.flee = false; S.fleeT = 0; S.stride = 0; S.mv = 0; S.stuck = 0; S.sx = S.x; S.sy = S.y; S.pause = 0; S.t = 0;
    S.wp = [[m[0], m[1], 5 + Math.random() * 3], [b[0], b[1], 0]]; S.wi = 0; S.st = 'go'; return;
  }
  S.st = 'done'; S.idle = S.nextAt - 4;                     // ei sopivaa reittiä juuri nyt: yritä pian uudestaan
}
function stagStep(dt) {
  for (let i = STAGPR.length - 1; i >= 0; i--) { STAGPR[i].a += dt; if (STAGPR[i].a > STAGC.LIFE) STAGPR.splice(i, 1); }
  const S = STAG;
  if (S.st === 'wait') { if (tractor.y > HB[0].y1 + 1.0 || quadOut()) { S.wt += dt; if (S.wt > STAGC.WAIT) stagVisit(true, true); } return; }   // ensimmäinen vierailu aina vasemmalta, kun traktori on ollut hallin ulkopuolella 12 s
  if (S.st === 'done') { S.idle += dt; if (S.idle > S.nextAt) stagVisit(); return; }
  shoreWp(S); const T = snowMachines.reduce((a, b) => Math.hypot(S.x - b.x, S.y - b.y) < Math.hypot(S.x - a.x, S.y - a.y) ? b : a), d = Math.hypot(S.x - T.x, S.y - T.y), wp = S.wp[S.wi];   // lähin kone hirveen (ei ketun) mukaan
  const shy = STAGC.SHY + Math.min(4, Math.abs(T.speed || 0) * 1.2);               // nopeasti lähestyvä kone pelästyttää aikaisemmin
  S.t += dt; S.et += dt;
  let sp = 0, dir = null;
  if (S.pause > 0) S.pause -= dt;                           // syö paikallaan
  else if (wp) {
    const tx = wp[0] - S.x, ty = wp[1] - S.y, td = Math.hypot(tx, ty) || 1;
    if (td < 0.8) { S.pause = wp[2] || 0; S.wi++; if (S.wi >= S.wp.length) { if (animalGone(S, 90)) return; } }
    else { dir = [tx / td, ty / td]; sp = STAGC.WALK; }
  }
  if (!S.flee && S.orb && (S.orbT = (S.orbT || 0) + dt) > 4) S.orb = 0;
  if (!S.flee && dir && wp) {
    const r = passMachine(S, dir, wp, T, d, shy, shy + 4, dt, true);
    if (r.hold) { dir = null; sp = 0; } else dir = r.dir;
    if (r.skip) { S.wi++; if (S.wi >= S.wp.length) { if (animalGone(S, 90)) return; } }
  }
  if (S.esc > 0) S.esc -= dt;                                // karkaa pois: ei pelästy uudelleen ennen kuin on päässyt ohi
  const tv = Math.abs(T.speed || 0), sg = Math.sign(T.speed || 0), mx = Math.cos(T.h) * sg, my = Math.sin(T.h) * sg, rx = S.x - T.x, ry = S.y - T.y, fast = tv > 2.6 && rx * mx + ry * my > 0;   // nopea kone tulossa kohti
  if (d < shy && (!(S.esc > 0) || (fast && d < 7))) S.flee = true;
  if (S.flee) {                                             // pelästyy: juoksee pois päin koneesta, valitsee vapaan suunnan (ei jää seinän tai puun taakse jumiin)
    if (d > shy + 4) S.flee = false;
    else {
      const ax = (S.x - T.x) / (d || 1), ay = (S.y - T.y) / (d || 1), ot = orbitT(S, ax, ay, dir); let best = -9, bx = ax, by = ay, px = ax + 0.9 * ot[0], py = ay + 0.9 * ot[1];
      if (fast) { const sd = mx * ry - my * rx; if (!S.dodge || Math.abs(sd) > 1.8) S.dodge = sd >= 0 ? 1 : -1; px = (-my * S.dodge * 0.92 + mx * 0.4) * 1.5; py = (mx * S.dodge * 0.92 + my * 0.4) * 1.5; } else S.dodge = 0;   // spurtti sivuun ajolinjalta
      for (let k = 0; k < 16; k++) {
        const th = k / 16 * 6.283, cx = Math.cos(th), cy = Math.sin(th);
        let sc = cx * px + cy * py + (dir ? 0.35 * (cx * dir[0] + cy * dir[1]) : 0) + (Math.cos(th - S.h) > 0 ? 0.15 : 0);
        for (const L of [1.6, 3.2, 5]) if (!stagFree(S.x + cx * L, S.y + cy * L)) { sc -= 3 / L * 1.6; break; }
        if (cx * ax + cy * ay < -0.2) sc -= 2;                    // ei koneen suuntaan
        if (sc > best) { best = sc; bx = cx; by = cy; }
      }
      if (S.fdT > 0 && S.fd) { S.fdT -= dt; bx = S.fd[0]; by = S.fd[1]; } else { S.fd = [bx, by]; S.fdT = fast ? 0.25 : 0.5; }   // pitää valitun suunnan hetken: ei pyöri paikallaan
      dir = [bx, by]; sp = fast ? Math.max(STAGC.TROT, Math.min(6.8, tv * 1.25)) : STAGC.TROT; S.pause = 0;
      S.fleeT += dt; if (S.fleeT > 5) { S.fleeT = 0; S.flee = false; S.esc = 12; S.route = null; S.wi = S.wp.length - 1; S.fd = null; }   // liikaa kiusaamista: lähtee reittiä pois (ei pelästy 12 s)
    }
  }
  if (dir && sp > 0) {
    dir = S.flee ? wallSteer(S, dir, dt, foxFree) : pathSteer(S, dir, wp, dt, foxFree);
    const ox = S.x, oy = S.y, a = Math.atan2(dir[1], dir[0]);
    let dh = a - S.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    S.h += dh * Math.min(1, dt * (S.flee ? 10 : 4.5)); if (S.h > Math.PI) S.h -= 2 * Math.PI; else if (S.h < -Math.PI) S.h += 2 * Math.PI;
    stagMove(Math.cos(S.h) * sp * dt, Math.sin(S.h) * sp * dt);
    const mv = Math.hypot(S.x - ox, S.y - oy);
    S.mv = mv / dt; S.ph += mv / 1.9; S.stride += mv;       // ph = kävelysyklejä (1 sykli = 1,9 yksikköä)
    while (S.stride >= STAGC.STEP) {                        // kaviojälki: vuorotellen vasen ja oikea
      S.stride -= STAGC.STEP; S.side = -S.side;
      STAGPR.push({ x: S.x - Math.cos(S.h) * 0.8 - Math.sin(S.h) * 0.07 * S.side, y: S.y - Math.sin(S.h) * 0.8 + Math.cos(S.h) * 0.07 * S.side, h: S.h, a: 0 });
    }
    S.stuck += dt;                                          // jumissa: ohita piste
    if (Math.hypot(S.x - S.sx, S.y - S.sy) > 0.8) { S.sx = S.x; S.sy = S.y; S.stuck = 0; }
    else if (S.stuck > 3) { S.stuck = 0; S.orb = -(S.orb || 1); S.wi++; if (S.wi >= S.wp.length) { if (animalGone(S, 90)) return; } }
  } else { S.mv = 0; S.stuck = 0; S.sx = S.x; S.sy = S.y; }
  const q = P([S.x, S.y, 0]); if (S.t > 3 && (q[0] < -150 || q[0] > IW + 150 || q[1] < -150 || q[1] > IH + 170)) S.st = 'done';   // poissa ruudulta
}

/* ---- sprite: samat vaiheet kuin ketulla (Scale2x, pehmeä pienennys), mutta ilman sävytystä ---- */
const STAGSET = {};
function stagFrames(key) {
  let set = STAGSET[key]; if (set) return set.ready ? set : null;
  const d = STAGPK[key]; set = STAGSET[key] = { ready: false, d, f: [] };
  const img = new Image();
  img.onload = () => {
    let i = 0;
    const next = () => {                                    // yksi kuva kerrallaan, ettei peli nykäise
      const c = document.createElement('canvas'); c.width = d.w; c.height = d.h; c.getContext('2d', { willReadFrequently: true }).drawImage(img, i * d.w, 0, d.w, d.h, 0, 0, d.w, d.h);
      foxSoft(c); const e = foxEPX(foxEPX(c)), o = document.createElement('canvas'); o.width = Math.round(d.w * STAGC.Z); o.height = Math.round(d.h * STAGC.Z * STAGC.ZY);
      const g = o.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(e, 0, 0, o.width, o.height); set.f[i] = o;
      if (++i < d.n) setTimeout(next, 0); else set.ready = true;
    };
    next();
  };
  img.src = d.src; return null;
}
function stagSprite() {                                     // { c, ax, ay } tai null jos kuvat latautuvat vielä
  const S = STAG, vx = Math.sin(S.h) - Math.cos(S.h), vy = (Math.cos(S.h) + Math.sin(S.h)) * 0.5;
  const dn = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'][((Math.round(Math.atan2(vy, vx) / (Math.PI / 4)) % 8) + 8) % 8];
  const an = S.mv > 0.05 ? (S.flee ? 'run' : 'walk') : 'eat', set = stagFrames(an + '_' + dn); if (!set) return S.last || null;     // kuvasarja latautuu: näytetään edellinen kuva, ei tyhjää
  const n = set.d.n, i = an === 'eat' ? Math.floor(S.et * 10) % n : Math.floor(S.ph * n) % n;
  return S.last = { c: set.f[i], ax: Math.round(set.d.px * STAGC.Z), ay: Math.round(set.d.py * STAGC.Z * STAGC.ZY) };
}
function stagParts(parts) {                                 // hirvi lajiteltuna rakennusten ja puiden kanssa
  const S = STAG; if (S.st === 'wait' || S.st === 'done') return;
  const q = P([S.x, S.y, 0]); if (q[0] < -130 || q[0] > IW + 130 || q[1] < -110 || q[1] > IH + 150) return;
  const s = stagSprite(); if (s) parts.push({ k: depth([S.x, S.y, 0.3]), deco: { p: [S.x, S.y], spr: s.c, ax: s.ax, ay: s.ay, sc: 1 } });
}
function stagGhost() {                                      // rakennuksen takana: näkyy läpi himmeänä
  const S = STAG; if (S.st === 'wait' || S.st === 'done') return;
  if (!HB.some(b => occByB(b, S.x, S.y, 0.5) || occByB(b, S.x, S.y, 1.3))) return;
  const s = stagSprite(); if (!s) return; const q = P([S.x, S.y, 0]); ctx.globalAlpha = 0.7; ctx.drawImage(s.c, q[0] - s.ax, q[1] - s.ay); ctx.globalAlpha = 1;
}
/* kaviojälki 5x3 pikseliä: kaksi sorkkaa edellä; neljä suuntaa kuten tassunjäljessä (PAWS) */
const HOOFS = (() => {
  const up = ['aa.aa', 'aa.aa', '.a.a.'], rot = (m, cw) => m[0].split('').map((_, x) => m.map((r, y) => cw ? m[m.length - 1 - y][x] : m[y][m[0].length - 1 - x]).join(''));
  const mk = (m, col) => { const c = document.createElement('canvas'); c.width = m[0].length; c.height = m.length; const g = c.getContext('2d'); g.fillStyle = col;
    m.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'a') g.fillRect(x, y, 1, 1); })); return c; };
  const dirs = [up, up.slice().reverse(), rot(up, true), rot(up, false)];       // 0 ylös, 1 alas, 2 oikealle, 3 vasemmalle
  return { dent: dirs.map(m => mk(m, '#7d8fb8')), rim: dirs.map(m => mk(m, '#ffffff')) };
})();
function drawStagGround() {                                 // kaviojäljet ja vakaa varjo lumen päällä
  const S = STAG;
  if (S.st !== 'wait' && S.st !== 'done') {                 // yksi pehmeä ellipsi, ei animaation mukana muuttuvaa varjoa
    const q = P([S.x, S.y, 0]); ctx.save(); ctx.globalAlpha = 0.26; ctx.fillStyle = '#22304a';
    ctx.beginPath(); ctx.ellipse(q[0] + 7, q[1] + 1, 21, 6, 0, 0, 7); ctx.fill(); ctx.restore();
  }
  if (summer) return;                                       // ei jälkiä nurmella
  for (const p of STAGPR) {
    const f = p.a < STAGC.LIFE - STAGC.FADE ? 1 : Math.max(0, (STAGC.LIFE - p.a) / STAGC.FADE), q = P([p.x, p.y, 0]);
    const sx = Math.sin(p.h) - Math.cos(p.h), sy = (Math.cos(p.h) + Math.sin(p.h)) * 0.5, k = Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? 2 : 3) : (sy > 0 ? 1 : 0);
    const w = HOOFS.dent[k].width, h = HOOFS.dent[k].height;
    ctx.globalAlpha = 0.6 * f; ctx.drawImage(HOOFS.rim[k], q[0] - (w >> 1) + 1, q[1] - (h >> 1) + 1);
    ctx.globalAlpha = 0.9 * f; ctx.drawImage(HOOFS.dent[k], q[0] - (w >> 1), q[1] - (h >> 1));
  }
  ctx.globalAlpha = 1;
}

/* H-näppäin: kutsuu hirven ruudun vasemmalta laidalta (kokeilu / testaus) */
addEventListener('keydown', e => { if ((e.key === 'h' || e.key === 'H') && !e.repeat && typeof started !== 'undefined' && started && scene === 'snow') stagVisit(true); });
