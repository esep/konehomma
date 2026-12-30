/* ================= ASFALTTI (Tietyö): asfaltinlevitin, jyrä ja asfalttiasema ================= */
// Levitin (kone 4) levittää hiekalle kuumaa asfalttia ajaessaan, kun perälevy on alhaalla ja suppilossa on massaa. Jyrä (kone 5) tiivistää sen tummaksi ja sileäksi.
// Kuorma-auto ajaa aseman läpi: vanha kuorma häviää ja lava täyttyy asfaltilla. Kippaus levittimen keulan kohdalla täyttää suppilon, muualla asfaltti läjähtää maahan.
const ASPH = { CAP: 130, AREA: 66.2, RAD: 0.13, W: 1.15, STEAM: 13, HEAT: 0.75 };      // CAP = kokkareita kuormassa, AREA = maailman neliöitä yhdellä kuormalla (n. 29 yksikköä tietä), W = perälevyn puolileveys
const START_P = { x: 65.5, y: 33.4, h: Math.PI / 2 }, START_R5 = { x: 65.5, y: 29, h: Math.PI / 2 };      // aseman vieressä: kone ja asema näkyvät yhtä aikaa, jyrä levittimen takana valmiina jyräämään (Esko 29.12.)
const PAVC = { PK: [222, 58, 92], PK2: [242, 134, 156], PKD: [160, 36, 64], TEAL: [66, 132, 130], DRUM: [58, 58, 64], DRUM2: [72, 72, 79], OR: [244, 150, 36], YEL: [246, 190, 34], VEST: [240, 120, 34], HI: [236, 236, 170], PANT: [52, 74, 116], SKIN: [232, 184, 152], SILO: [206, 208, 206], SILO2: [182, 185, 185], GREEN: [30, 96, 70] };

/* ----- maa: asfaltti piirretään jälkikerrokseen (tracks), tila AS: 0 hiekka, 1 kuuma, 2 jyrätty ----- */
const ASW = YM * TW, ASH = YM * TH, AS = new Uint8Array(ASW * ASH), hotN = new Int16Array(YM * YM);
const asC = document.createElement('canvas'), asG = asC.getContext('2d', { willReadFrequently: true }); asC.width = asC.height = 128;
const plLocal = (x, y) => { const c = Math.cos(PLANT.h), s = Math.sin(PLANT.h), dx = x - PLANT.x, dy = y - PLANT.y; return [dx * c + dy * s, -dx * s + dy * c]; };
const inPad = (x, y) => { const [u, v] = plLocal(x, y); return Math.abs(v) < 1.75 && u > -6.4 && u < 5; };
function asphAt(x, y) { const [a, b] = gp(x, y), i = Math.round(a), j = Math.round(b); return i < 0 || j < 0 || i >= ASW || j >= ASH ? 0 : AS[j * ASW + i]; }
function asphFree(x, y) {                                    // asfalttia saa vain hiekalle: ei nurmelle, tielle, aseman pihaan eikä avoimeen kuoppaan
  if (gEdge(x, y) < 0.12 || inPad(x, y) || holeAt(x, y)) return false;
  roadAt(x, y); return RD >= HW - 0.02;
}
/* maalaa alueen paikallisissa koordinaateissa; test(u, v, n) kertoo kuuluuko pikseli alueeseen; to = 1 kuuma, 2 jyrätty. Palauttaa uusien pikselien määrän */
function asphPaint(x, y, h, u0, u1, vm, to, test) {
  const c = Math.cos(h), s = Math.sin(h), q = [[u0, -vm], [u1, -vm], [u1, vm], [u0, vm]].map(([u, v]) => gp(x + u * c - v * s, y + u * s + v * c));
  const x0 = Math.max(0, Math.floor(Math.min(...q.map(p => p[0])))), y0 = Math.max(0, Math.floor(Math.min(...q.map(p => p[1])))), x1 = Math.min(ASW - 1, Math.ceil(Math.max(...q.map(p => p[0])))), y1 = Math.min(ASH - 1, Math.ceil(Math.max(...q.map(p => p[1]))));
  const w = x1 - x0 + 1, hh2 = y1 - y0 + 1; if (w < 1 || hh2 < 1) return 0;
  let img = null, D, fresh = 0;
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    const a = (i + 0.5 - GOX) / (TW / 2), b = (j + 0.5) / (TH / 2), wx = (b - a) / 2, wy = (a + b) / 2, dx = wx - x, dy = wy - y, u = dx * c + dy * s, v = -dx * s + dy * c;
    if (u < u0 || u > u1 || v < -vm || v > vm) continue;
    const k = j * ASW + i, was = AS[k], n = hh(i, j);
    if (to === 2 ? !was : test && !test(u, v, n) || was !== 1 && !asphFree(wx, wy)) continue;
    if (was !== to) { fresh++; const cl = Math.floor(wy) * YM + Math.floor(wx); if (to === 1) hotN[cl]++; else if (was === 1) hotN[cl]--; AS[k] = to; }
    if (!img) { if (asC.width < w || asC.height < hh2) { asC.width = Math.max(asC.width, w); asC.height = Math.max(asC.height, hh2); } img = asG.createImageData(w, hh2); D = img.data; }
    let r, g, bl;
    if (to === 1) {                                          // tuore: rouhea, hieman lämmin harmaa, pieniä kokkareita
      const m = hh(i >> 2, (j >> 1) + 500), e = m < 0.2 ? -13 : m > 0.86 ? 12 : 0, f = n < 0.16 ? -14 : n > 0.9 ? 16 : 0; r = 88 + e + f; g = 85 + e + f; bl = 84 + e + f;
    } else { const f = n < 0.1 ? -7 : n > 0.94 ? 13 : 0; r = 57 + f; g = 59 + f; bl = 65 + f; }      // jyrätty: tasainen ja tumma
    const o = ((j - y0) * w + i - x0) * 4; D[o] = r; D[o + 1] = g; D[o + 2] = bl; D[o + 3] = 255;
  }
  if (img) { asG.clearRect(0, 0, asC.width, asC.height); asG.putImageData(img, 0, 0); tctx.drawImage(asC, 0, 0, w, hh2, x0, y0, w, hh2); glDirty(tracks, x0, y0, w, hh2); }
  return fresh;
}
function asphBlob(x, y) {                                    // kokkare putosi maahan: pieni kuuma läikkä
  const r = 0.24 + Math.random() * 0.12; if (asphPaint(x, y, 0, -r, r, r, 1, (u, v, n) => Math.hypot(u, v) < r * (0.8 + 0.2 * n))) puff(x, y, 0.15, 0, 0, 0.6, 3, 1.2, 0.3, 6, 0, 10);      // höyryä vain uudesta läikästä
}

/* ----- kuuma asfaltti pysäyttää renkaalliset koneet (Esko 29.12.): vain levitin ja jyrä ajavat jyräämättömän päälle ----- */
const HOTM = 0.12, HOTW = 0.45;                              // väli, joka jää koneen ja kuuman asfaltin väliin; HOTW = osuus koneen leveydestä, joka pysäyttää: kulma tai kylki saa hipaista kuumaa (Esko 29.12.)
function isHot(x, y) {                                       // yksittäiset jyräämättä jääneet pikselit ja kapeat riekaleet eivät pysäytä
  if (asphAt(x, y) !== 1) return false; let n = 0; for (const [a, b] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) if (asphAt(x + a, y + b) === 1) n++; return n >= 3;
}
/* side: 1 = keula, -1 = perä, 0 = koko reuna, 2 = koko ala; pose = [x, y, h, steer], g = lisäväli */
function hotTouch(m, pose, side, g) {
  const Q = bodiesOf({ art: m.art, rect: m.rect, x: pose[0], y: pose[1], h: pose[2], steer: pose[3] });
  for (let i = 0; i < Q.length; i++) {
    if (side === 1 && i < Q.length - 1 || side === -1 && i > 0) continue;
    const q = Q[i], c = Math.cos(q.h), s = Math.sin(q.h), u0 = q.rect[0] - g, u1 = q.rect[1] + g, vm = q.rect[2] * HOTW, at = (u, v) => isHot(q.x + u * c - v * s, q.y + u * s + v * c);
    const nu = Math.ceil((u1 - u0) / 0.4), ns = Math.ceil(2 * vm / 0.3);
    for (let j = 0; j <= ns; j++) {
      const v = -vm + 2 * vm * j / ns; if (side === 1) { if (at(u1, v)) return true; continue; } if (side === -1) { if (at(u0, v)) return true; continue; }
      const full = side === 2 || j === 0 || j === ns; for (let k = 0; k <= nu; k += full ? 1 : nu) if (at(u0 + (u1 - u0) * k / nu, v)) return true;
    }
  }
  return false;
}
const hotUnder = (m, pose) => !m.tracked && m !== roller && hotTouch(m, pose, 2, 0);
function hotStop(m, prev, dt) {
  if (m.tracked || m === roller || m.x === prev[0] && m.y === prev[1] && m.h === prev[2] && m.steer === prev[3]) return;
  const d = m.speed < 0 ? -1 : 1, now = [m.x, m.y, m.h, m.steer], turn = m.art && d > 0 ? m.h + m.steer : m.h, ahead = r => [m.x + Math.cos(turn) * r * d, m.y + Math.sin(turn) * r * d, m.h, m.steer];
  const over = hotTouch(m, prev, 2, 0);                      // jo kuuman päällä (esim. oma kuorma kipattiin alle): pois pääsee siihen suuntaan, jossa on kylmää
  const stop = p => over ? hotTouch(m, p, d, HOTM) && !hotTouch(m, p, -d, HOTM) : hotTouch(m, p, d, HOTM) || hotTouch(m, p, 0, 0);      // väli vain menosuunnassa: loittoneva pää ei tartu asfaltin rosoiseen reunaan
  if (!stop(now)) { for (const r of [0.15, 0.35, 0.6, 0.9]) if (hotTouch(m, ahead(r), d, HOTM)) { if (!over) m.speed = d * Math.min(Math.abs(m.speed), Math.sqrt(9 * r)); break; } return; }      // jarruttaa pehmeästi, ei kolahda
  const s = m.speed * dt, t = [prev[0] + Math.cos(prev[2]) * s, prev[1] + Math.sin(prev[2]) * s, prev[2], prev[3]];
  if (!m.art && Math.abs(s) > 1e-5 && !stop(t)) { [m.x, m.y, m.h, m.steer] = t; return; }      // kulma ottaisi kiinni: suoraan pääsee
  [m.x, m.y, m.h, m.steer] = prev; m.speed = 0; m.sv = 0; trapped(m);
}

/* ----- vaiheet ----- */
function asphReset() {
  AS.fill(0); hotN.fill(0); PLANT.n = 0; PLANT.under = false; PLANT.fa = 0; PLANT.t = 0; PLANT.pt = 0;
  resetMachine(paver, START_P); Object.assign(paver, { load: 1, deck: 0, lift: 0, turn: 0, lay: 0, laying: false });
  resetMachine(roller, START_R5); roller.pack = 0;
}
const hopperPt = () => [paver.x + Math.cos(paver.h) * 1.12, paver.y + Math.sin(paver.h) * 1.12];
function pourTarget() {                                      // levittimen suppilo kipattavan lavan takana? -> suppilon keskipiste
  const T = truck, c = Math.cos(T.h), s = Math.sin(T.h), [hx, hy] = hopperPt(), dx = hx - (T.x + c * BED_HU), dy = hy - (T.y + s * BED_HU), b = -(dx * c + dy * s), v = Math.abs(-dx * s + dy * c);
  return b > 0 && b < 2.1 && v < 1.35 ? [hx, hy] : null;
}
function pourHold() { let n = 0; for (const b of balls) if (b.to) n++; return paver.load + n / ASPH.CAP >= 1; }     // suppilo täynnä: loput jäävät lavalle
function pourAim(b, t) {                                     // kokkare lentää lavan reunalta suppiloon
  const T = 0.42; b.to = true; b.vx = (t[0] - b.x) / T + (Math.random() - 0.5) * 0.7; b.vy = (t[1] - b.y) / T + (Math.random() - 0.5) * 0.7; b.vz = 1.5;
}
const bedAsph = () => { let n = 0; for (const b of truck.bed) if (b.asph) n++; return n; };
function plantStep(dt) {
  const T = truck, c = Math.cos(T.h), s = Math.sin(T.h), dx = PLANT.x - T.x, dy = PLANT.y - T.y, pu = dx * c + dy * s - BED_HU, pv = -dx * s + dy * c, [u, v] = plLocal(T.x, T.y);
  if (Math.abs(u) < 5 && Math.abs(v) < 1.9) T.state = 0;                                          // lava laskeutuu itsestään ennen asemaa
  const under = pu > 0.15 && pu < BED_LEN - 0.15 && Math.abs(pv) < 0.8 && T.tilt < 0.1;
  if (under && !PLANT.under) {                                                                     // lava alkaa alusta: kivet pois, asfaltti täyteen
    const drop = new Set(T.bed.filter(b => !b.asph)); if (drop.size) { T.bed = T.bed.filter(b => b.asph); balls = balls.filter(b => !drop.has(b)); rocks = rocks.filter(b => !drop.has(b)); }
    PLANT.n = ASPH.CAP - bedAsph();
  }
  PLANT.under = under; PLANT.t = under && PLANT.n > 0 ? PLANT.t + 185 * dt : 0;
  while (PLANT.t >= 1 && PLANT.n > 0) {
    PLANT.t--; PLANT.n--; ballRoom();
    balls.push({ st: 'fall', asph: true, rad: ASPH.RAD, v: 4, x: PLANT.x + (Math.random() - 0.5) * 0.5, y: PLANT.y + (Math.random() - 0.5) * 0.5, z: 2.45, vx: c * T.speed, vy: s * T.speed, vz: -3 });
    if (Math.random() < 0.12) puff(PLANT.x, PLANT.y, 1.7, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, 0.5, 4, 1.4, 0.35, 6, 0, 13);
  }
}
function plantPaver(dt) {                                    // levitin ajaa itse aseman läpi: massaa suoraan suppiloon, kun se on täyttösuun alla (Esko 28.12.)
  const V = paver, [x, y] = hopperPt(); if (Math.hypot(PLANT.x - x, PLANT.y - y) > 0.95 || pourHold()) { PLANT.pt = 0; return; }
  const c = Math.cos(V.h), s = Math.sin(V.h);
  for (PLANT.pt += 210 * dt; PLANT.pt >= 1 && !pourHold(); PLANT.pt--) {
    ballRoom(); balls.push({ st: 'fall', asph: true, to: true, rad: ASPH.RAD, v: 4, x: x + (Math.random() - 0.5) * 0.7, y: y + (Math.random() - 0.5) * 0.7, z: 2.45, vx: c * V.speed, vy: s * V.speed, vz: -3 });
    if (Math.random() < 0.1) puff(x, y, 1.6, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, 0.5, 4, 1.4, 0.35, 6, 0, 13);
  }
}
function asphStep(dt) {
  plantStep(dt); plantPaver(dt);
  let gone = false; const pc = Math.cos(paver.h), ps = Math.sin(paver.h);
  for (const b of balls) if (b.asph) {
    if (b.st === 'fall') {
      const dx = b.x - paver.x, dy = b.y - paver.y, lu = dx * pc + dy * ps, lv = -dx * ps + dy * pc, inH = lu > 0.4 && lu < 1.85 && Math.abs(lv) < 1.05;
      if (b.vz < 0 && b.z < 1.05 && (b.to || inH && paver.load < 1)) { paver.load = Math.min(1, paver.load + 1 / ASPH.CAP); b.st = 'gone'; gone = true; rockSnd('small', 0.4); if (Math.random() < 0.14) puff(b.x, b.y, 1.1, 0, 0, 0.6, 3, 1.3, 0.32, 6, 0, 11); }
    } else if (b.st === 'rest') { asphBlob(b.x, b.y); b.st = 'gone'; gone = true; }
  }
  if (gone) balls = balls.filter(b => b.st !== 'gone');
  // levitin: perälevy alhaalla ja eteenpäin ajo -> asfalttia
  const V = paver; V.lift = approach(V.lift, V.deck, 1.6 * dt); V.vmax = V.deck ? 2.3 : 1.7; V.laying = false;
  if (!V.deck && V.lift < 0.1 && V.load > 0 && V.speed > 0.05) {
    V.lay += V.speed * dt; V.laying = true;
    if (V.lay > 0.05) { V.lay = 0; const n = asphPaint(V.x, V.y, V.h, -1.95, -1.5, ASPH.W, 1, (u, v, r) => ASPH.W - Math.abs(v) > 0.09 * r); V.load = Math.max(0, V.load - n / (ASPH.AREA * TW * TH / 2)); }
  }
  // jyrä: molemmat valssit tiivistävät
  const R = roller; if (Math.abs(R.speed) > 0.03) {
    R.pack += Math.abs(R.speed) * dt;
    if (R.pack > 0.05) { R.pack = 0; for (const [d, h] of [[-1.02, R.h], [1.02, R.h + R.steer]]) asphPaint(R.x + Math.cos(h) * d, R.y + Math.sin(h) * d, h, -0.2, 0.2, 1.16, 2); }
  }
  steamStep(dt);
  // aseman katto häivytetään, kun ajettava kone on sen alla tai takana
  const m = active, [mu, mv] = plLocal(m.x, m.y); PLANT.fa = approach(PLANT.fa, Math.abs(mu) < 4.2 && mv > -7 && mv < 1.8 ? 1 : 0, 3 * dt);
}
/* höyry: vesihöyrypilviä kuumasta asfaltista ruudulla. hotL = näkyvät kuumat ruudut (myös lämpöväreily käyttää) */
let hotL = [], hotT = 0, stmA = 0;
function hotScan() {
  hotL = []; const q = [];
  for (let k = 0; k < YM * YM; k++) if (hotN[k] > 25) { const x = k % YM + 0.5, y = (k / YM | 0) + 0.5, p = P([x, y, 0]); if (p[0] > -30 && p[1] > -10 && p[0] < IW + 30 && p[1] < IH + 45) q.push([x, y, Math.min(1, hotN[k] / 330)]); }
  hotL = q;
}
function steamStep(dt) {
  hotT -= dt; if (hotT <= 0) { hotT = 0.2; hotScan(); }
  const R = Math.random; stmA += Math.min(ASPH.STEAM, hotL.length * 0.55) * dt;
  while (stmA >= 1) { stmA--; if (!hotL.length || dustP.length > DUSTN - 90) continue; const h = hotL[R() * hotL.length | 0], x = h[0] + R() - 0.5, y = h[1] + R() - 0.5; if (asphAt(x, y) === 1) puff(x, y, 0.1, 0.1 + R() * 0.12, -0.1 - R() * 0.1, 0.55 + R() * 0.35, 3 + R() * 2, 2 + R() * 1.2, 0.26 + R() * 0.12, 6, 0, 15); }
  if (dustP.length > DUSTN - 90) return;
  if (paver.load > 0.05 && R() < 2.2 * dt) { const [x, y] = hopperPt(); puff(x + R() - 0.5, y + R() - 0.5, 1.1, 0.08, -0.08, 0.55, 3, 1.8, 0.24, 6, 0, 12); }
  if (paver.laying && R() < 9 * dt) { const v = (R() - 0.5) * 2, c = Math.cos(paver.h), s = Math.sin(paver.h); puff(paver.x - 1.95 * c - v * s, paver.y - 1.95 * s + v * c, 0.15, -c * 0.2, -s * 0.2, 0.7, 4, 1.8, 0.34, 6, 0, 14); }
  if (R() < 2.5 * dt) { const b = truck.bed.length ? truck.bed[R() * truck.bed.length | 0] : null; if (b && b.asph) puff(b.x, b.y, b.z + 0.2, 0.08, -0.08, 0.55, 3, 1.8, 0.24, 6, 0, 12); }
  if (R() < 1.6 * dt) puff(PLANT.x + R() - 0.5, PLANT.y + R() - 0.5, 5, 0.15, -0.12, 0.5, 4, 2.6, 0.3, 6, 0, 16);
}
/* lämpöväreily: ilma kuuman asfaltin päällä taittaa kuvaa (WebGL-varjostin pgl.js:ssä; Canvas 2D -varapolussa vain höyry) */
function drawHeat() {
  if (!ctx.heat) return; let L = [];
  for (const [x, y, n] of hotL) { if (L.length > 220) break; const q = P([x, y, 0.55]); L.push([q[0], q[1], 34, 27, ASPH.HEAT * n]); }
  if (paver.load > 0.05) { const [x, y] = hopperPt(), q = P([x, y, 1.6]); L.push([q[0], q[1], 30, 24, ASPH.HEAT]); }
  if (truck.bed.some(b => b.asph)) { const p = bedToWorld(BED_LEN / 2, 0, 1), q = P(p); L.push([q[0], q[1], 40, 26, ASPH.HEAT]); }
  L = L.filter(q => q[0] > -q[2] && q[1] > -q[3] && q[0] < IW + q[2] && q[1] < IH + q[3]);      // ruudun ulkopuolella ei kopioida kuvaa turhaan
  if (L.length) ctx.heat(L, time);
}

/* ----- mallit ----- */
const ASPHSPR = (() => { const c = document.createElement('canvas'); c.width = c.height = 7; const g = c.getContext('2d'), pal = ['#1e1d20', '#2c2b2f', '#3b3a3f', '#4d4b50', '#67646a'];
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) { const dx = x - 3, dy = y - 3, r2 = dx * dx + dy * dy; if (r2 > 10) continue; const l = (-dx * 0.55 - dy * 0.85) / 3 + (hh(x + 31, y + 7) - 0.5) * 0.7; g.fillStyle = pal[r2 > 8 ? 0 : l > 0.75 ? 4 : l > 0.35 ? 3 : l > -0.2 ? 2 : 1]; g.fillRect(x, y, 1, 1); } return c; })();
const HOPS = (() => { const o = [], R = rng(5); for (let k = 0; k < 4; k++) { const nu = 6 - (k > 2), nv = 9 - 2 * (k > 2); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) o.push([1.08 + (i - (nu - 1) / 2) * 0.18 + (R() - 0.5) * 0.08, (j - (nv - 1) / 2) * 0.185 + (R() - 0.5) * 0.08, 0.58 + k * 0.14]); } return o; })();
/* kuljettaja: huomioliivi ja kypärä; vain ajettavassa koneessa. (u, w) = istuin, gu/gw = ratti */
function crewFig(K, parts, m, u, w, gu, gw, helm, bias) {
  if (active !== m) return; const { box, beam } = K, C = PAVC, sv = (a, b, sg) => sg > 0 ? [a, b] : [-b, -a], wh = m.tracked ? { steer: m.turn, maxSteer: 0.85 } : m;      // kädet liikkuvat ratilla kuten Reinolla ja Murraylla (wheelHand)
  for (const sg of [1, -1]) {
    box(u - 0.02, u + 0.36, ...sv(0.04, 0.2, sg), w, w + 0.16, C.PANT, bias); box(u + 0.24, u + 0.38, ...sv(0.05, 0.19, sg), w - 0.34, w + 0.02, C.PANT, bias);
    const i0 = parts.length, [du, dz] = wheelHand(wh, sg), hu = gu + du, hz = gw + dz, eu = (u + gu) / 2 - 0.02 + du * 0.5, ez = Math.min(gw, w + 0.5) - 0.08 + dz * 0.5;
    beam([u - 0.02, sg * 0.28, w + 0.52], [eu + 0.02, sg * 0.31, ez], 0.065, 0.075, C.VEST); beam([eu - 0.02, sg * 0.28, ez], [hu - 0.04, sg * 0.25, hz - 0.01], 0.055, 0.065, C.VEST);
    for (let i = i0; i < parts.length; i++) parts[i].k += bias + 0.12;
    box(hu - 0.05, hu + 0.05, ...sv(0.12, 0.23, sg), hz - 0.05, hz + 0.05, C.SKIN, bias + 0.16 + Math.max(0, -du) * 1.6);
  }
  box(u - 0.16, u + 0.12, -0.22, 0.22, w + 0.08, w + 0.28, C.VEST, bias + 0.03); box(u - 0.16, u + 0.12, -0.22, 0.22, w + 0.28, w + 0.35, C.HI, bias + 0.05); box(u - 0.16, u + 0.12, -0.22, 0.22, w + 0.35, w + 0.6, C.VEST, bias + 0.07);
  box(u - 0.13, u + 0.13, -0.13, 0.13, w + 0.6, w + 0.84, C.SKIN, bias + 0.1);
  box(u - 0.17, u + 0.17, -0.17, 0.17, w + 0.82, w + 0.98, helm, bias + 0.14); box(u + 0.1, u + 0.26, -0.15, 0.15, w + 0.82, w + 0.86, helm, bias + 0.15);
}
function revLight(K, m, u, v, w) {                            // punainen takakolmio, hehkuu peruuttaessa
  const rev = m.speed < -0.03 || (active === m && keys.down && m.speed < 0.2), { W, Dv, plate } = K;
  plate([W(u, v - 0.15, w), W(u, v + 0.15, w), W(u, v, w + 0.22)], rev ? [255, 70, 60] : [232, 36, 40], 0.5, Dv(-1, 0, 0));
  if (rev) lamps.push({ col: 'rgba(255,40,30,0.16)', dot: 'rgba(255,90,70,0.7)', r: 5, p: W(u - 0.02, v, w + 0.09), g0: W(u - 0.1, v, 0), g1: W(u - 2.1, v + 0.6, 0), g2: W(u - 2.1, v - 0.6, 0) });
}
const onScreen = (m, rx, up) => { const q = P([m.x, m.y, 0]); return q[0] > -rx && q[0] < IW + rx && q[1] > -rx * 0.6 && q[1] < IH + up; };
function buildPaver(parts) {
  if (!onScreen(paver, 90, 100)) return;
  const V = paver, K = kit(V, parts), { W, Dv, box, plate, beam, beacon, lamp } = K, C = PAVC, sv = (a, b, sg) => sg > 0 ? [a, b] : [-b, -a];
  // telaketjut: hammaslaput liikkuvat, sivussa turkoosit rullat
  for (const sg of [1, -1]) {
    const n = Dv(0, sg, 0), roll = V.roll * V.R + sg * V.spin * 0.75;
    box(-1.2, 0.95, ...sv(0.56, 0.98, sg), 0.02, 0.46, COL.TIRE, -0.3); const t0 = parts.length, tk = parts[t0 - 1].k; parts[t0 - 1].trk = sg; parts[t0 - 1].side = true;
    const ph = ((roll % 0.24) + 0.24) % 0.24;
    for (let i = 0; i < 9; i++) { const u = -1.2 + i * 0.24 + ph; if (u < 0.9) { box(u, u + 0.1, ...sv(0.55, 1.0, sg), 0.46, 0.49, COL.TIRE2, -0.28); box(u, u + 0.1, ...sv(0.98, 1.0, sg), 0.02, 0.1, COL.TIRE2, -0.27); } }
    const disc = (u, w, r, col, b) => { const pts = []; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - roll / 0.2; pts.push(W(u + Math.cos(a) * r, sg * 1.0, w + Math.sin(a) * r)); } plate(pts, col, b, n); };
    for (const [u, r] of [[-0.95, 0.19], [-0.55, 0.13], [-0.22, 0.13], [0.11, 0.13], [0.44, 0.13], [0.74, 0.15]]) { disc(u, 0.25, r, C.TEAL, -0.1); disc(u, 0.25, r * 0.45, COL.DK2, -0.08); }
    for (let i = t0; i < parts.length; i++) { parts[i].k = tk + 0.02 + (i - t0) * 0.001; parts[i].trk = sg; }      // aina telaketjun kyljen päälle: muuten kauimmaiset pyörät jäivät vinosta kulmasta mustan alle (Esko 29.12.)
  }
  box(-1.15, 0.5, -0.56, 0.56, 0.34, 0.98, C.PK);                 // runko
  for (const sg of [1, -1]) { box(-0.95, 0.42, ...sv(0.56, 0.96, sg), 0.52, 0.9, C.PK, 0.05); for (let i = 0; i < 4; i++) box(-0.3 + i * 0.15, -0.23 + i * 0.15, ...sv(0.96, 0.975, sg), 0.6, 0.82, C.PKD, 0.08); }
  // suppilo keulassa: lattia, kauempien seinien sisäpinnat, massa, lähemmät seinät
  const hp = [[0.5, -0.72, 0.5], [1.62, -0.72, 0.5], [1.62, 0.72, 0.5], [0.5, 0.72, 0.5]], ht = [[0.42, -1.05, 1.18], [1.78, -1.05, 1.0], [1.78, 1.05, 1.0], [0.42, 1.05, 1.18]], hk = depth(W(1.1, 0, 0.75)), h0 = parts.length;
  box(0.5, 1.6, -0.62, 0.62, 0.3, 0.48, COL.DK2, -0.7);
  plate(hp.map(p => W(...p)), [236, 66, 100]);      // punainen pohja: tyhjä suppilo erottuu heti (Esko 28.12.)
  parts[parts.length - 1].k = hk - 0.6;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, a = hp[i], b = hp[j], out = Dv((a[0] + b[0]) / 2 - 1.06, (a[1] + b[1]) / 2, 0), far = !vis([out[0], out[1], 0]);
    plate([W(...a), W(...b), W(...ht[j]), W(...ht[i])], far ? C.PKD : i === 1 ? [255, 120, 150] : [250, 104, 136]); parts[parts.length - 1].k = far ? hk - 0.5 : hk + 0.55;
  }
  { const n = Math.ceil(V.load * HOPS.length - 1e-6); for (let i = 0; i < n; i++) { const [u, v, w] = HOPS[i], p = W(u, v, w); parts.push({ k: hk + (depth(p) - hk) * 0.12, ball: { x: p[0], y: p[1], z: p[2], asph: true, st: 'hop' } }); } }
  lamp(1.79, 0.75, 0.72); lamp(1.79, -0.75, 0.72);
  // ohjaamo: avolava, istuin, pulpetti, pakoputki ja vilkkutolppa
  box(-1.2, 0.3, -0.62, 0.62, 0.98, 1.06, C.PK2, 0.15);
  box(0.16, 0.3, -0.56, -0.42, 1.06, 1.75, C.TEAL, 0.1); box(0.06, 0.3, -0.56, -0.42, 1.75, 1.84, C.TEAL, 0.12);
  box(-0.92, -0.5, -0.22, 0.22, 1.06, 1.3, COL.DK2, 0.3); box(-1.0, -0.9, -0.22, 0.22, 1.3, 1.78, COL.DK2, 0.28);
  box(-0.12, 0.06, -0.26, 0.26, 1.06, 1.5, C.PK, 0.32); box(-0.2, 0.02, -0.22, 0.22, 1.5, 1.6, COL.DK, 0.36);
  crewFig(K, parts, V, -0.68, 1.3, -0.09, 1.64, [240, 240, 236], 0.45);
  box(-1.16, -1.1, 0.52, 0.58, 1.06, 2.2, COL.DK2, 0.2); beacon(-1.13, 0.55, 2.2);
  for (const sg of [1, -1]) { box(-1.18, -1.12, ...sv(0.52, 0.58, sg), 1.06, 1.5, C.PK2, 0.2); beam([-1.15, sg * 0.55, 1.5], [-0.4, sg * 0.55, 1.5], 0.03, 0.03, C.PK2); }
  // perälevy: nousee ja laskee
  const z = 0.03 + V.lift * 0.3;
  for (const sg of [1, -1]) beam([-0.2, sg * 0.86, 0.62], [-1.6, sg * 0.86, z + 0.36], 0.06, 0.07, C.PKD);
  box(-1.88, -1.42, -1.12, 1.12, z, z + 0.32, C.PK2); box(-1.72, -1.42, -0.95, 0.95, z + 0.32, z + 0.52, C.PK, 0.05);
  for (const sg of [1, -1]) box(-1.94, -1.3, ...sv(1.12, 1.17, sg), z, z + 0.42, C.PKD, 0.06);
  revLight(K, V, -1.9, 0, z + 0.08);
}
function buildRoller(parts) {
  if (!onScreen(roller, 90, 110)) return;
  const L = roller, F = Object.create(L); F.h = L.h + L.steer; const R = kit(L, parts), K = kit(F, parts), C = PAVC, sv = (a, b, sg) => sg > 0 ? [a, b] : [-b, -a];
  const drum = (Q, u) => {                                     // valssi: musta teräspinta, oranssit päädyt
    const { W, Dv } = Q, r = 0.52, n = 18, polys = [], ring = (v, rr) => { const o = []; for (let i = 0; i < n; i++) { const a = i / n * 6.2832 - L.roll; o.push(W(u + Math.cos(a) * rr, v, r + Math.sin(a) * rr)); } return o; }, A = ring(0.84, r), B = ring(-0.84, r);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = (i + 0.5) / n * 6.2832 - L.roll, nr = Dv(Math.cos(a), 0, Math.sin(a)); if (vis(nr)) polys.push({ pts: [A[i], A[j], B[j], B[i]].map(P), col: lit(i % 6 ? C.DRUM : C.DRUM2, nr) }); }
    const sg = vis(Dv(0, 1, 0)) ? 1 : -1, no = Dv(0, sg, 0); polys.push({ pts: ring(sg * 0.84, r).map(P), col: lit(C.DRUM, no) }, { pts: ring(sg * 0.845, r * 0.86).map(P), col: lit(C.OR, no) }, { pts: ring(sg * 0.85, r * 0.3).map(P), col: lit(COL.DK2, no) });
    parts.push({ k: depth(W(u, 0, 0.4)) - 0.25, polys });
  };
  drum(R, -1.02); drum(K, 1.02);
  // takarunko: konepelti ja ohjaamo
  for (const sg of [1, -1]) { R.box(-1.14, -0.9, ...sv(0.86, 0.93, sg), 0.42, 1.0, C.YEL, 0.1); K.box(0.9, 1.14, ...sv(0.86, 0.93, sg), 0.42, 0.98, C.YEL, 0.1); }
  R.box(-1.66, -0.5, -0.9, 0.9, 0.98, 1.12, C.YEL, 0.1); R.box(-1.6, -0.62, -0.62, 0.62, 1.12, 1.42, C.YEL, 0.14);
  const hood = parts[parts.length - 1]; hood.hood = true;            // säleikön viivat ovat konepellin omia pintoja, joten pelti ei voi peittää niitä mistään suunnasta
  for (let i = 0; i < 4; i++) { R.box(-1.45 + i * 0.17, -1.37 + i * 0.17, -0.45, 0.45, 1.42, 1.435, COL.DK2); hood.polys.push(...parts.pop().polys); }
  R.box(-1.67, -1.66, 0.42, 0.62, 0.98, 1.08, [255, 90, 70], 0.2, 0); revLight(R, L, -1.67, -0.3, 1.12 - 0.12);
  R.box(-1.2, -1.1, 0.48, 0.58, 1.42, 1.8, COL.DK, 0.2);           // pakoputki
  { const pipe = parts[parts.length - 1]; pipe.pipe = true; pipe.k = Math.max(pipe.k, hood.k + 0.01); }      // piippu seisoo pellin päällä: aina sen jälkeen
  R.box(-0.6, 0.05, -0.6, 0.6, 0.5, 0.86, COL.DK2);                // astinlava
  R.box(-0.5, -0.12, -0.24, 0.24, 0.86, 1.1, COL.DK2, 0.1); R.box(-0.6, -0.5, -0.24, 0.24, 1.1, 1.55, COL.DK2, 0.12);
  R.box(0.18, 0.32, -0.3, 0.3, 0.8, 1.32, C.YEL, 0.2); R.box(0.12, 0.2, -0.17, 0.17, 1.32, 1.4, COL.DK, 0.3);
  crewFig(R, parts, L, -0.3, 1.1, 0.17, 1.44, [214, 38, 34], 0.25);
  for (const [u, v] of [[-0.62, 0.62], [-0.62, -0.62], [0.36, 0.62], [0.36, -0.62]]) R.box(u - 0.03, u + 0.03, v - 0.03, v + 0.03, 0.86, 2.3, C.YEL, vis(R.Dv(0, v, 0)) ? 0.35 : -0.2);
  R.box(-0.76, 0.52, -0.74, 0.74, 2.3, 2.42, C.YEL, 0.6); R.beacon(-0.12, 0, 2.42); parts[parts.length - 1].k += 0.7;
  R.lamp(0.54, 0.45, 2.18); R.lamp(0.54, -0.45, 2.18);
  // eturunko
  K.box(0.1, 0.55, -0.24, 0.24, 0.5, 0.8, COL.DK);
  K.box(0.5, 1.66, -0.9, 0.9, 0.98, 1.1, C.YEL, 0.1); K.box(0.6, 1.5, -0.55, 0.55, 1.1, 1.24, C.YEL, 0.14);
  K.lamp(1.67, 0.62, 0.98); K.lamp(1.67, -0.62, 0.98);
}
/* asfalttiasema: keltainen kehikko, aaltopeltinen siilo, hihna ja portaat; kaista kulkee keskeltä läpi (paikallinen u) */
function buildPlant(parts) {
  if (!onScreen(PLANT, 220, 260)) return;
  const K = kit(PLANT, parts), { W, Dv, box, plate, beam } = K, C = PAVC, al = 1 - 0.72 * PLANT.fa, i0 = parts.length;
  const rail = (a, b, col = C.YEL, h = 0.05) => {                  // palkki kahden vapaan pisteen välille (lyhyinä pätkinä, jotta syvyysjärjestys pysyy)
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(l / 1.2)), d = b.map((q, i) => (q - a[i]) / l), sd2 = Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [-d[1], d[0], 0], sl = Math.hypot(...sd2) || 1, S = sd2.map(q => q / sl), U = cross(d, S);
    for (let i = 0; i < n; i++) { const p = k => a.map((q, j) => q + (b[j] - q) * k / n), c = p(i + 0.5), hl = l / n / 2; K.addBox(W(...c), Dv(d[0] * hl, d[1] * hl, d[2] * hl), Dv(S[0] * h, S[1] * h, S[2] * h), Dv(U[0] * h, U[1] * h, U[2] * h), col); }
  };
  for (const v of [-2.2, 2.2]) {                                   // jalat, vaakapalkit ja vinotuet
    for (const u of [-1.8, 0, 1.8]) { box(u - 0.1, u + 0.1, v - 0.1, v + 0.1, 0.05, 2.7, C.YEL); box(u - 0.2, u + 0.2, v - 0.2, v + 0.2, 0, 0.07, COL.DK2, -0.1); }
    rail([-1.8, v, 0.55], [1.8, v, 0.55]); rail([-1.8, v, 0.6], [0, v, 2.6]); rail([1.8, v, 0.6], [0, v, 2.6]);
  }
  const top0 = parts.length;
  for (const v of [-2.2, 2.2]) box(-2.0, 2.0, v - 0.12, v + 0.12, 2.7, 2.92, C.YEL); for (const u of [-1.9, 1.9]) box(u - 0.12, u + 0.12, -2.1, 2.1, 2.7, 2.92, C.YEL);
  box(-0.42, 0.42, -0.42, 0.42, 2.56, 2.95, COL.DK2, 0.2);         // täyttösuu
  box(-2.0, 2.0, -2.3, 2.3, 2.92, 3.0, C.YEL, 0.3);                // hoitotaso
  // siilo: pystysuora aaltopelti ja viistetty yläosa
  const S0 = 3.0, S1 = 4.1, S2 = 4.7, a = 1.45, b = 1.55, a2 = 0.95, sb = 1.2, side = (u0, v0, u1, v1, t0, t1, out) => {
    const n = 9; for (let i = 0; i < n; i++) { const m = (p, q, k) => p + (q - p) * k / n; const pu = k => m(u0, u1, k), pv = k => m(v0, v1, k); plate([W(pu(i), pv(i), S0), W(pu(i + 1), pv(i + 1), S0), W(pu(i + 1), pv(i + 1), S1), W(pu(i), pv(i), S1)], i % 2 ? C.SILO : C.SILO2, sb, out); }
    plate([W(u0, v0, S1), W(u1, v1, S1), W(...t1, S2), W(...t0, S2)], C.YEL, sb, out);
  };
  side(-a, b, a, b, [-a2, 1.0], [a2, 1.0], Dv(0, 1, 0)); side(-a, -b, -a, b, [-a2, -1.0], [-a2, 1.0], Dv(-1, 0, 0)); side(a, -b, a, b, [a2, -1.0], [a2, 1.0], Dv(1, 0, 0));
  plate([W(-a2, -1, S2), W(a2, -1, S2), W(a2, 1, S2), W(-a2, 1, S2)], C.YEL, sb + 0.2);
  plate([W(-0.7, b + 0.02, 3.4), W(0.7, b + 0.02, 3.4), W(0.7, b + 0.02, 3.8), W(-0.7, b + 0.02, 3.8)], C.GREEN, sb + 0.6, Dv(0, 1, 0));      // vihreä kyltti, kuvana valkoinen tie
  plate([W(-0.55, b + 0.03, 3.55), W(0.55, b + 0.03, 3.55), W(0.55, b + 0.03, 3.65), W(-0.55, b + 0.03, 3.65)], [240, 240, 232], sb + 0.65, Dv(0, 1, 0));
  for (const u of [-2, 2]) for (const v of [-2.25, 0, 2.25]) box(u - 0.03, u + 0.03, v - 0.03, v + 0.03, 3.0, 3.55, C.YEL, 0.5);
  for (const v of [-2.25, 2.25]) for (const u of [-1, 0, 1]) box(u - 0.03, u + 0.03, v - 0.03, v + 0.03, 3.0, 3.55, C.YEL, v > 0 ? 1.4 : 0);
  for (const v of [-2.25, 2.25]) { const j = parts.length; rail([-2, v, 3.55], [2, v, 3.55], C.YEL, 0.03); if (v > 0) for (let i = j; i < parts.length; i++) parts[i].k += 1.4; } for (const u of [-2, 2]) rail([u, -2.25, 3.55], [u, 2.25, 3.55], C.YEL, 0.03);
  for (let i = top0; i < parts.length; i++) parts[i].al = al;
  // portaat lähimmällä sivulla
  rail([-2.9, 2.5, 0.1], [-0.6, 2.5, 2.92]); rail([-2.9, 3.0, 0.1], [-0.6, 3.0, 2.92]); for (let i = 0; i < 9; i++) { const k = (i + 0.7) / 9.4, u = -2.9 + 2.3 * k, w = 0.1 + 2.82 * k; box(u - 0.11, u + 0.11, 2.5, 3.0, w - 0.02, w + 0.03, C.YEL, 0.05); }
  rail([-2.9, 3.02, 0.8], [-0.6, 3.02, 3.5], C.YEL, 0.03);
  // kivihihna takaa siilon päälle
  { const j = parts.length; rail([5.4, -2.75, 0.7], [0.5, -2.75, 5.0], COL.DK2, 0.16); rail([5.4, -2.75, 0.9], [0.5, -2.75, 5.2], COL.BELT, 0.09); rail([0.7, -2.75, 5.0], [0.5, -0.5, 4.8], COL.DK2, 0.14); for (let i = j; i < parts.length; i++) if (parts[i].k > depth(W(1.4, -2.2, 3))) parts[i].al = al; }
  for (const u of [3.2, 4.4]) box(u - 0.05, u + 0.05, -2.8, -2.7, 0, (5.6 - u) * 0.88 + 0.4, COL.DK2);
  box(4.9, 6.2, -3.3, -2.2, 0.35, 0.95, C.YEL); box(5.0, 6.1, -3.2, -2.3, 0.95, 1.05, COL.ROCK, 0.1); for (const u of [5.0, 6.1]) for (const v of [-3.2, -2.3]) box(u - 0.07, u + 0.07, v - 0.07, v + 0.07, 0, 0.35, COL.DK2);
  // vilkku ja valot kehikossa
  beacons.push({ p: W(2.05, 2.25, 3.0), mode: 'steady' });
  return i0;
}
function asphShadows() {
  const V = paver, L = roller, F = { x: L.x, y: L.y, h: L.h + L.steer };
  if (onScreen(V, 110, 110)) { ctx.beginPath(); castHull(V, boxPts(-1.9, 0.6, -1.0, 1.0, 0, 1.05)); castHull(V, boxPts(0.45, 1.75, -1.0, 1.0, 0.3, 1.1)); if (active === V) castHull(V, boxPts(-0.95, -0.4, -0.25, 0.25, 1.0, 2.2)); ctx.fill(); }
  if (onScreen(L, 110, 110)) { ctx.beginPath(); castHull(L, boxPts(-1.64, 0.1, -0.9, 0.9, 0, 1.2)); castHull(F, boxPts(0, 1.62, -0.9, 0.9, 0, 1.1)); castHull(L, boxPts(-0.76, 0.52, -0.74, 0.74, 2.2, 2.42)); ctx.fill(); }
  if (!onScreen(PLANT, 260, 260)) return;
  ctx.beginPath(); castHull(PLANT, boxPts(-2, 2, -2.3, 2.3, 2.7, 3.0)); castHull(PLANT, boxPts(-1.4, 1.4, -1.5, 1.5, 3.0, 4.4)); castHull(PLANT, [...boxPts(5.2, 5.5, -2.95, -2.55, 0.5, 0.8), ...boxPts(0.5, 0.8, -2.95, -2.55, 4.9, 5.2)]); ctx.fill();
  ctx.beginPath(); for (const v of [-2.2, 2.2]) for (const u of [-1.8, 1.8]) castHull(PLANT, boxPts(u - 0.1, u + 0.1, v - 0.1, v + 0.1, 0, 2.7)); ctx.fill();
}
/* pieni opastus: suppilo tyhjä ja kuorma-auto valittuna -> nuoli asemalle, kuorman kanssa levittimen suppiloon */
function asphGuide() {
  if (active === paver && paver.load < 0.1) { drawPointer({ x: PLANT.x, y: PLANT.y, top: 5.0 }); return; }      // tyhjä levitin voi hakea täydennyksen itse
  if (active !== truck || paver.load > 0.25) return; const n = bedAsph(), [x, y] = hopperPt();
  if (n > 5) drawPointer({ x, y, top: 1.6 }); else drawPointer({ x: PLANT.x, y: PLANT.y, top: 5.0 });
}
/* aseman piha: asfaltoitu kaista tieltä aseman läpi, keltaiset ajonuolet (maakuvaan kerran) */
{
  const g = ground.getContext('2d'), c = [];
  for (const [u, v] of [[-9, -1.8], [-9, 1.8], [5.2, 1.8], [5.2, -1.8]]) c.push(gp(PLANT.x + u * Math.cos(PLANT.h) - v * Math.sin(PLANT.h), PLANT.y + u * Math.sin(PLANT.h) + v * Math.cos(PLANT.h)));
  const x0 = Math.floor(Math.min(...c.map(p => p[0]))), x1 = Math.ceil(Math.max(...c.map(p => p[0]))), y0 = Math.floor(Math.min(...c.map(p => p[1]))), y1 = Math.ceil(Math.max(...c.map(p => p[1]))), w = x1 - x0, h = y1 - y0, im = g.getImageData(x0, y0, w, h), D = im.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const a = (x0 + i + 0.5 - GOX) / (TW / 2), b = (y0 + j + 0.5) / (TH / 2), x = (b - a) / 2, y = (a + b) / 2, [u, v] = plLocal(x, y), av = Math.abs(v), n = hh(x0 + i, y0 + j);
    if (av > 1.72 || u > 4.8 + 0.1 * n || u < -6.4) continue; roadAt(x, y); if (RD < HW - 0.36) continue;
    const ar = [-4.6, 3.4].some(q => av < 0.75 && Math.abs(u + av * 0.8 - q) < 0.17), k = av > 1.6 && RD > HW - 0.1 ? [58, 60, 66] : ar ? [242, 196, 62] : n < 0.1 ? [67, 69, 75] : n > 0.93 ? [98, 100, 108] : [78, 80, 87], o = (j * w + i) * 4;
    if (av > 1.6 && RD < HW - 0.1) continue; D[o] = k[0]; D[o + 1] = k[1]; D[o + 2] = k[2];
  }
  g.putImageData(im, x0, y0);
}
