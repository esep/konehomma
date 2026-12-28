/* ================= MIKKOLAN KESÄ (kenttä 3): sama kartta ja rakennukset kuin talvella =================
   scene on 'snow' ja `summer` = true. Lumikerroksen (topC/sideC, snowCut) tilalla on pitkä ruoho, jonka Reino leikkaa lyhyeksi.
   Penkkojen (banksC, addBank) tilalla on irtomulta. Koneet: Fiat (kauha, ei linkoa eikä levyä), Reino ja Murray. David Brown ja halkosäkit vain talvella.
   Vain talven tai kesän osat merkitään `on: 'w' | 's'`, kesäväri `sc` (p6m.js: pw, only). */
const SUMMER_BG = '#85703f', SOILC = [72, 56, 43];
const SOILB = pix(['..wWs..', '.WswWw.', 'wsWwsWs', 'WwsWwsw', '.swsws.'], { w: '#4c3a2c', W: '#66523f', s: '#2a1f17' });

/* ---- multa: kasa Hallin vieressä, kaksi kohdetta ---- */
const MULTA = { x: gX(-112), y: gY(747), r: 2.1, h: 1.7 };                                   // iso kasa Hallin vieressä, ei lopu kesken
const PILES = [MULTA, { x: gX(24), y: gY(499) - 2.6, r: 1.95, h: 1.55 }];                           // toinen kasa Kuivaajan länsipuolella
const pileAt = (x, y, d) => PILES.find(m => Math.hypot(x - m.x, y - m.y) < d);
const BED = { x: gX(118), y: gY(430), rx: 1.55, ry: 2.7 };                                   // kukkapenkki Talon takana lännessä, lähellä tietä
const SOIL = [                                                                              // kohteet: amt kasvaa kun multaa putoaa kohdalle, cap = valmis (yksi kauhallinen)
  { id: 'kasvihuone', x: gX(279), y: gY(519), amt: 0, cap: 46, done: false },
  { id: 'penkki', x: gX(119), y: gY(456), amt: 0, cap: 46, done: false }
];
const BERRY = [94, 98.8].map(x => ({ x, y0: 48.6, y1: 55, hw: 0.46 }));                          // kaksi mansikkariviä kasvihuoneen ja kivikasan välissä: Reino mahtuu väliin (3,9) ja kääntymään päissä (kasalle 5,9)
const inRow = (x, y, m = 0) => BERRY.some(r => Math.abs(x - r.x) < r.hw + m && y > r.y0 - m && y < r.y1 + m);
const BUSHES = [86.6, 93.5, 100.4].map((x, i) => ({ x, y: 26, kind: i }));                     // marjapensaat kasvihuoneen länsipuolella (Esko 28.12.): jokaisen ympäri mahtuu Reinolla
const nearBush = (x, y, r) => BUSHES.some(b => Math.hypot(x - b.x, y - b.y) < r);
const soilF = z => Math.min(1, z.amt / z.cap);
const heapObst = () => [...PILES.map(m => ({ x: m.x, y: m.y, h: 0, rect: [-1.45, 1.45, 1.45] })), ...SOIL.filter(z => z.amt > 8).map(z => { const r = 0.3 + 0.75 * soilF(z); return { x: z.x, y: z.y, h: 0, rect: [-r, r, r] }; })];
function soilBlocks(q, m) {                                   // kasoihin ei ajeta sisään, mutta Fiatin kauha ylettyy kasaan
  const a = m === tractor ? Object.assign({}, q, { rect: [q.rect[0], 1.6, q.rect[2]] }) : q;
  return heapObst().some(o => hits(a, o));
}
const soilNear = (x, y) => !!pileAt(x, y, 2.2) || SOIL.some(z => Math.hypot(x - z.x, y - z.y) < 1.8);   // eläimet kiertävät
function soilLand(x, y) {                                     // putoava multa osui kohteeseen: kasa kasvaa
  if (pileAt(x, y, 2.2)) return true;
  for (const z of SOIL) if (Math.hypot(x - z.x, y - z.y) < 2.5) {
    z.amt = Math.min(z.cap * 1.3, z.amt + 1);
    if (!z.done && z.amt >= z.cap) { z.done = true; if (RT.win < 0) { RT.win = 0; RT.nextRk = 0; jingle(true); } }      // valmis: sama ilotulitus kuin muuallakin
    return true;
  }
  return false;
}
const looseSoil = (x, y) => { const gx = Math.floor(x / BKC), gy = Math.floor(y / BKC); return gx >= 0 && gy >= 0 && gx < BKN && gy < BKN && bankN[gy * BKN + gx] > 1; };
const atPile = () => { const T = tractor, c = Math.cos(T.h), s = Math.sin(T.h); return pileAt(T.x + 2.5 * c, T.y + 2.5 * s, 2.0) || pileAt(T.x + 3 * c, T.y + 3 * s, 2.0); };
function soilStep(dt) {                                       // kauha maassa ja eteenpäin kasaan: täyttyy reilussa sekunnissa
  const T = tractor;
  if (active !== T || !keys.up || T.bl > 0.15 || Math.abs(T.bb) > 0.12 || T.load >= LMAX || !atPile()) { MULTA.on = false; return; }
  if (!MULTA.on) { MULTA.on = true; rockSnd('small', 0.4); }
  T.load = Math.min(LMAX, T.load + 48 * dt);
  if (Math.random() < 8 * dt) puff(T.x + 2.9 * Math.cos(T.h), T.y + 2.9 * Math.sin(T.h), 0.5, 0, 0, 0.4, 3, 0.7, 0.35, 0);
}

/* ---- maa, pitkä ruoho ---- */
const inBed = (x, y, k = 1) => { const a = (x - BED.x) / (BED.rx * k), b = (y - BED.y) / (BED.ry * k); return a * a + b * b < 1; };
function dryAt(x, y) { const wx = mwx(y), wy = mwy(x); return mikRoad(wx, wy) > 0.5 || inPoly(SAND, wx, wy); }
function zoneAt(x, y) {                                        // 0 joki, 1 rakennus, 2 tie, 3 hiekka, 4 multa, 5 nurmikko, 6 pelto
  if (x > riverEdge(y)) return 0;
  if (inBld(x, y)) return 1;
  const wx = mwx(y), wy = mwy(x);
  if (x > 2 && x < MS - 2 && y > 2 && y < MSY && mikRoad(wx, wy) > 0.5) return 2;
  if (inBed(x, y) || inRow(x, y, 0.12) || nearBush(x, y, 1.15 + 0.1 * Math.sin(5 * x + 3 * y)) || pileAt(x, y, 2.35)) return 4;
  if (inPoly(SAND, wx, wy)) return 3;
  return inPoly(YARD_N, wx, wy) || inPoly(YARD_S, wx, wy) ? 5 : 6;
}
// pelto: ruskea multa näkyy heinän välistä, joten se erottuu selvästi pihanurmesta (Esko 28.12.); leikattuna multaa ja vaaleaa sänkeä
const fieldSoil = (n, p) => n < 0.34 ? [104 + p, 78 + p, 52] : n > 0.8 ? [178 + p, 158 + p, 98] : [130 + p, 101 + p, 67];
function hayPix(x, y, px, py, bl) {
  const soil = 0.3 + 0.34 * vnoise(x * 0.45, y * 0.45, 3), k = hh(px + 5, py + 13);
  if (bl < soil) return k < 0.5 ? [110, 85, 55] : [122, 95, 62];
  const u = (bl - soil) / (1 - soil); return u < 0.35 ? [128, 114, 58] : u > 0.85 ? [168, 154, 84] : [146, 133, 68];
}
function summerGround(x, y, n, z = zoneAt(x, y)) {
  if (z === 0) { const d = x - riverEdge(y); return d < 0.25 ? [150, 138, 100] : d < 0.7 ? n > 0.7 ? [104, 156, 160] : [92, 144, 152] : n > 0.92 ? [70, 132, 158] : n < 0.1 ? [48, 104, 134] : [56, 116, 146]; }
  if (z === 1) return FLOOR;
  if (z === 2) return n < 0.12 ? GRAV3 : n > 0.88 ? GRAV2 : GRAVEL;
  if (z === 3) return n < 0.3 ? SAND2 : n > 0.9 ? [190, 165, 122] : SANDC;
  if (z === 4) return n < 0.3 ? [56, 43, 33] : n > 0.86 ? [98, 80, 62] : SOILC;
  const p = hh(Math.floor(x * 1.3) + 9, Math.floor(y * 1.3) + 4) * 8 - 4;                      // leikattu nurmi: vaalea ja tasainen
  if (z === 5) return n < 0.12 ? [138 + p, 178 + p, 84] : n > 0.9 ? [160 + p, 200 + p, 104] : [149 + p, 190 + p, 93];
  return fieldSoil(n, p);
}
function bakeGrass(under) {                                    // pitkä ruoho samaan kerrokseen kuin lumi: snowCut (tila 0) leikkaa, tila 1 painaa renkaanjäljen
  const T = snowTop.data, S = snowSide.data, G = under ? under.data : null; let o = 0;
  for (let py = 0; py < SCH; py++) for (let px = 0; px < SCW; px++, o += 4) {
    const a = (px + 0.5 - SOX) / (TW * SRS / 2), b = (py + 0.5) / (TH * SRS / 2), x = (b - a) / 2, y = (a + b) / 2;
    if (x < 0 || y < 0 || x >= MS || y >= MSY) { T[o + 3] = 0; S[o + 3] = 0; if (G) G[o + 3] = 0; continue; }
    const n = hh(px, py), z = zoneAt(x, y);
    if (z < 5) { T[o + 3] = 0; S[o + 3] = 0; }
    else {
      const bl = hh(px + 31, Math.floor(py / 2) + 7), pt = hh(Math.floor(x * 0.9) + 55, Math.floor(y * 0.9) + 7) * 10 - 5, f = hh(px * 3 + 1, py * 5 + 2);      // korret pystysuuntaisina (kaksi pikseliä)
      let c = bl < 0.3 ? [70, 119, 43] : bl > 0.8 ? [96, 147, 55] : [81, 131, 47];
      if (z === 6) c = hayPix(x, y, px, py, bl);
      if (f > 0.9965) c = [246, 244, 232]; else if (f > 0.9935) c = [242, 206, 60]; else if (z === 6 && f > 0.992) c = [150, 110, 190];      // päivänkakkaroita ja voikukkia
      T[o] = c[0] + pt; T[o + 1] = c[1] + pt; T[o + 2] = c[2]; T[o + 3] = 255;
      const k = 0.85 + 0.3 * bl; S[o] = (z === 6 ? 86 : 44) * k; S[o + 1] = (z === 6 ? 64 : 80) * k; S[o + 2] = 32 * k; S[o + 3] = 255;
    }
    if (G) { const c = summerGround(x, y, n, z); G[o] = c[0]; G[o + 1] = c[1]; G[o + 2] = c[2]; G[o + 3] = 255; }
  }
  tallGrass(T);
}
function tallGrass(T) {                                         // siellä täällä yksittäisiä pidempiä korsia, välillä pari vierekkäin; samassa kerroksessa, joten leikkuri vie ne eikä piirto hidastu
  for (let py = 8; py < SCH; py++) for (let px = 2; px < SCW - 2; px++) {
    const r = hh(px * 7 + 5, py * 3 + 19); if (r > 0.004) continue;
    const o = (py * SCW + px) * 4; if (!T[o + 3] || r > 0.004 * Math.pow(hh((px >> 4) + 61, (py >> 3) + 23), 2)) continue;       // laikuittain: joissain kohdissa enemmän, joissain ei yhtään
    const field = zoneAt(((py + 0.5) / (TH * SRS / 2) - (px + 0.5 - SOX) / (TW * SRS / 2)) / 2, ((py + 0.5) / (TH * SRS / 2) + (px + 0.5 - SOX) / (TW * SRS / 2)) / 2) === 6;
    const v = hh(px + 5, py + 9), n = 5 + Math.floor(v * 4), lean = hh(px + 17, py + 2) < 0.5 ? -1 : 1, seed = hh(px + 2, py + 33) < 0.3;      // n = korren pituus pikseleinä, seed = tähkä
    const put = (x, y, c) => { const i = (y * SCW + x) * 4; if (T[i + 3]) { T[i] = c[0]; T[i + 1] = c[1]; T[i + 2] = c[2]; } };
    const dk = field ? [98, 116, 48] : [56, 101, 36]; put(px - 1, py, dk); for (let k = 0; k < n - 2; k++) put(px + 1, py - k, dk);      // tumma tyvi ja varjopuoli
    for (let k = 0; k < n; k++) { const q = k / (n - 1), tip = seed && k >= n - 2; put(px + (k >= n - 2 ? lean : 0), py - k, tip ? (field ? [214, 204, 134] : [186, 206, 112]) : field ? [158 + 34 * q, 174 + 30 * q, 78 + 28 * q] : [104 + 44 * q, 158 + 40 * q, 58 + 30 * q]); }
  }
}
/* ---- leikkuujälki: maan pikselit väritetään uudelleen. mowM = tila pikseliä kohti: 128 leikattu, 64 renkaan painama, 32 silppua, 0-31 ajosuunnan sävy ---- */
const MOW = { DIR: 7, SHADE: [[0.74, 0.8, 0.8], [0.87, 0.9, 0.9]], TRACK: 6 };      // raitojen voimakkuus, pitkän ruohon varjo (2 pikseliä, vihertävä), renkaanjäljen tummuus: kaikki tarkoituksella hillittyjä
const mowEdge = (px, py) => (hh(px, py) - 0.5) * 0.2 + (hh((px >> 1) + 91, (py >> 1) + 17) - 0.5) * 0.2;      // röpelöinen reuna: korsia ja tuppaita
const mowDir = (c, s) => Math.round(15.5 + 15.5 * (0.8 * s - 0.6 * c));
function mowMark(px, py, c, s, e) {                             // leikkuupöydän alle jäänyt pikseli: uusin ajosuunta jää päällimmäiseksi; e = etäisyys kaistan reunaan (silppua vain vähän, eniten reunoilla)
  mowM[py * SCW + px] = 128 | (hh(px + 13, py + 71) < (e < 0.3 ? 0.018 : 0.003) ? 32 : 0) | mowDir(c, s);      // ruudulla oikealle ajettu vaaleampi, vasemmalle tummempi
}
function mowTurned(x, y, c, s) {                                // jo leikattu kohta, joka on viimeksi ajettu selvästi eri suuntaan
  const [px, py] = gpr(x, y), m = mowM[Math.round(py) * SCW + Math.round(px)]; return !!m && Math.abs((m & 31) - mowDir(c, s)) > 4;
}
function mowPaint(x0, y0, x1, y1) {
  const T = snowTop.data, G = groundD.data, S = snowSide.data;
  for (let py = Math.max(4, y0); py <= Math.min(SCH - 5, y1); py++) for (let px = Math.max(3, x0); px <= Math.min(SCW - 4, x1); px++) {      // kaistojen väliin ei jää yksittäisiä korsia
    const k = py * SCW + px; if (!T[k * 4 + 3]) continue;
    const l = mowM[k - 1] || mowM[k - 2] || mowM[k - 3], r = mowM[k + 1] || mowM[k + 2] || mowM[k + 3];
    if (l && r && (mowM[k - SCW] || mowM[k - 2 * SCW] || mowM[k - 3 * SCW]) && (mowM[k + SCW] || mowM[k + 2 * SCW] || mowM[k + 3 * SCW])) { mowM[k] = l & 159; T[k * 4 + 3] = S[k * 4 + 3] = 0; }
  }
  y1 = Math.min(SCH - 1, y1 + 4);           // varjo ulottuu seinämän (2 pikseliä) alle
  for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
    const k = py * SCW + px, m = mowM[k]; if (!m) continue;
    const a = (px + 0.5 - SOX) / (TW * SRS / 2), b = (py + 0.5) / (TH * SRS / 2), x = (b - a) / 2, y = (a + b) / 2, i = k * 4;
    const n = hh(px + 3, py + 41), f = hh(px * 3 + 1, py * 5 + 2), pt = hh(Math.floor(x * 1.3) + 9, Math.floor(y * 1.3) + 4) * 6 - 3;
    const field = f > 0.99 ? zoneAt(x, y) === 6 : T[i] - T[i + 1] > -30;                                  // pelto on kellertävämpää kuin pihanurmi
    let c = field ? fieldSoil(n, 0) : [135, 179, 80], d = pt + (n < 0.24 ? -6 : n > 0.8 ? 6 : 0) + ((m & 31) / 15.5 - 1) * MOW.DIR;      // sänki: kolme lähisävyä
    if (f > 0.9935) { if (n > 0.8) c = field ? [186, 170, 112] : [160, 192, 108]; }      // kukasta jää haalea silppu
    else if (m & 32) c = field ? n < 0.4 ? [150, 124, 78] : [184, 164, 100] : [152, 188, 84];
    if (m & 64) d -= MOW.TRACK;
    const up = q => py >= q && T[(k - q * SCW) * 4 + 3] > 0, sh = up(1) || up(2) || up(3) ? MOW.SHADE[0] : up(4) ? MOW.SHADE[1] : null;
    G[i] = (c[0] + d) * (sh ? sh[0] : 1); G[i + 1] = (c[1] + d) * (sh ? sh[1] : 1); G[i + 2] = (c[2] + d * 0.6) * (sh ? sh[2] : 1);
  }
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  if (ctx.glRaw && !/[?&]glraw=0\b/.test(location.search)) ctx.glRaw(groundS, G, SCW, x0, y0, w, h);
  else { groundS.getContext('2d').putImageData(groundD, 0, 0, x0, y0, w, h); glDirty(groundS, x0, y0, w, h); }
}
function mowTrack(cx, cy, h, hw) {                              // Reinon takarenkaat painavat haalean, katkonaisen juovan leikattuun ruohoon
  const [gx, gy] = gpr(cx, cy), c = Math.cos(h), s = Math.sin(h), r = 5, x0 = Math.max(0, Math.round(gx) - r), y0 = Math.max(0, Math.round(gy) - r), x1 = Math.min(SCW - 1, x0 + 2 * r), y1 = Math.min(SCH - 1, y0 + 2 * r); let hit = false;
  for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
    const k = py * SCW + px; if (!mowM[k] || mowM[k] & 64 || hh(px + 7, py + 3) > 0.7) continue;
    const a = (px + 0.5 - SOX) / (TW * SRS / 2), b = (py + 0.5) / (TH * SRS / 2), dx = (b - a) / 2 - cx, dy = (a + b) / 2 - cy;
    if (Math.abs(dx * c + dy * s) < 0.1 && Math.abs(-dx * s + dy * c) < hw * 0.8) { mowM[k] |= 64; hit = true; }
  }
  if (hit) mowPaint(x0, y0, x1, y1);
}
function grassAt(x, y) { if (!inPlot(x, y)) return false; const [px, py] = gpr(x, y); return snowTop.data[(Math.round(py) * SCW + Math.round(px)) * 4 + 3] > 0; }

/* ---- joki virtaa: vaaleat ja tummat juovat liukuvat alavirtaan ---- */
const STREAM = (() => { const R = rng(63), a = []; for (let i = 0; i < 580; i++) { const e = R(); a.push({ x: RIVER + 0.75 + e * (MS - RIVER - 0.9), y: R() * MSY, l: 0.5 + R() * 1.5, v: 0.9 + R() * 0.7 + Math.min(e, 0.4), c: i % 5 < 2 ? 1 : i % 5 < 4 ? 0 : 2, p: R() * 6.28 }); } return a; })();
const STRC = ['rgba(26,74,104,0.38)', 'rgba(190,230,240,0.5)', 'rgba(255,255,255,0.75)'];
function drawRiver() {
  for (const s of STREAM) {
    const y = (s.y + time * s.v) % MSY, x = s.x + 0.12 * Math.sin(time * 0.9 + s.p), q = P([x, y, 0]);
    if (q[0] < -60 || q[0] > IW + 20 || q[1] < -40 || q[1] > IH + 20) continue;
    const e = P([x, Math.min(MSY, y + s.l), 0]), w = s.c === 2 ? 1 : 2;
    ctx.fillStyle = STRC[s.c]; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(e[0], e[1]); ctx.lineTo(e[0], e[1] + w); ctx.lineTo(q[0], q[1] + w); ctx.closePath(); ctx.fill();
  }
}

/* ---- kesäpuut ---- */
const SPRUCE_S = [5, 17, 29, 41].map(s => makeSpruce(s, false));
const BIRCH = [3, 14].map(seed => {
  const { g, cut, done } = rigRec(130, 200, 198, 16), R = rng(seed);
  g.lineCap = 'round';
  const br = (x0, y0, x1, y1, w) => { g.strokeStyle = '#d9d6cc'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  g.fillStyle = '#e6e3da'; g.beginPath(); g.moveTo(59, 198); g.lineTo(71, 198); g.lineTo(67, 60); g.lineTo(63, 60); g.closePath(); g.fill();
  g.fillStyle = '#b9b5a8'; g.beginPath(); g.moveTo(66, 198); g.lineTo(71, 198); g.lineTo(67, 60); g.lineTo(65, 60); g.closePath(); g.fill();
  const MARKS = []; for (let i = 0; i < 15; i++) { const y = 80 + R() * 114, w = 3 + R() * 5; MARKS.push([60 + R() * 6, y, w]); }
  g.fillStyle = '#3a3630'; for (const [x, y, w] of MARKS) g.fillRect(Math.round(x), Math.round(y), Math.round(w), 2);
  cut({ trunk: true });
  // neljä oksaa rungosta; lehvästö on lehtitupsuina, jotka liittyvät oman oksansa kärkeen (tai runkoon latvassa) ja heiluvat sen mukana
  const LIMB = [[65, 130, 38, 96, 4], [65, 122, 94, 88, 4], [65, 100, 46, 60, 3], [65, 96, 86, 58, 3]].map(([x0, y0, x1, y1, w]) => { br(x0, y0, x1, y1, w); return { i: cut({ x: x0, y: y0, side: Math.sign(x1 - x0), flex: 0.7 }), x: x1, y: y1 }; });
  LIMB.push({ i: -1, x: 65, y: 40 });
  g.fillStyle = '#4a8036'; g.beginPath(); g.ellipse(65, 74, 40, 52, 0, 0, 6.283); g.fill(); cut({ x: 65, y: 110, flex: 0.3 });        // yhtenäinen latvus lehtien alla
  const blobs = [], TUFT = new Map();
  for (let i = 0; i < 95; i++) { const a = R() * 6.283, r = Math.pow(R(), 0.6); blobs.push([65 + Math.cos(a) * r * 44, 72 + Math.sin(a) * r * 56, 11 + R() * 9]); }
  blobs.sort((p, q) => p[1] - q[1]);
  for (const b of blobs) {
    let L = LIMB[0]; for (const q of LIMB) if (Math.hypot(q.x - b[0], q.y - b[1]) < Math.hypot(L.x - b[0], L.y - b[1])) L = q;
    const key = LIMB.indexOf(L) * 4 + (b[0] < L.x ? 0 : 1) + (b[1] < L.y ? 0 : 2); b[3] = key; if (!TUFT.has(key)) TUFT.set(key, { L, side: b[0] < L.x ? -1 : 1 });
  }
  const layer = f => { for (const [key, { L, side }] of TUFT) { f(key); cut({ par: L.i, x: L.x, y: L.y, side, flex: 0.8, ph: (key * 0.618) % 1 }); } };      // sama tupsu liikkuu joka kerroksessa samaan tahtiin
  for (const [k, col] of [[0, '#3f7030'], [1, '#5b9440'], [2, '#7cb552']]) layer(key => { for (const [x, y, r, q] of blobs) if (q === key) {         // tumma alaosa, keskisävy, valoisa vasen yläreuna
    g.fillStyle = col; g.beginPath(); g.ellipse(x - k * 2.5, y - k * 3 + (k ? 0 : 3), Math.max(2, r - k * 3.4), Math.max(2, r * 0.8 - k * 2.6), 0, 0, 6.283); g.fill();
  } });
  const leaves = []; for (let i = 0; i < 420; i++) { const b = blobs[(R() * blobs.length) | 0], a = R() * 6.283, r = R() * b[2]; leaves.push([Math.round(b[0] + Math.cos(a) * r), Math.round(b[1] + Math.sin(a) * r * 0.8), i % 3, b[3]]); }
  layer(key => { for (const [x, y, c, q] of leaves) if (q === key) { g.fillStyle = ['#8fc862', '#4a8036', '#6aa548'][c]; g.fillRect(x, y, 2, 2); } });
  return done();
});
// pihlaja: harmaa haarova runko, pyöreä latvus parilehdykkäisistä lehdistä ja oransseja marjaterttuja
function rowanBerries(g, R, x, y) {                          // pieni oranssinpunainen marjaterttu
  const row = [[-2, 2], [-3, 3], [-1, 1]];
  g.fillStyle = '#a82c10'; row.forEach(([a, b], i) => g.fillRect(x + a, y + i * 2 + 1, b - a + 1, 1));
  row.forEach(([a, b], i) => { for (let u = a; u < b; u += 2) { g.fillStyle = ['#e84a1e', '#f0622a', '#da3e18'][(R() * 3) | 0]; g.fillRect(x + u, y + i * 2, 2, 2); if (R() < 0.3) { g.fillStyle = '#ff9a62'; g.fillRect(x + u, y + i * 2, 1, 1); } } });
}
const ROWAN = (() => {
  const { g, cut, done } = rigRec(130, 200, 198, 24), R = rng(6); g.lineCap = 'round';
  const br = (x0, y0, x1, y1, w) => { for (const [c, k, o] of [['#6d655e', 1, 0], ['#9a9189', 0.5, -0.22]]) { g.strokeStyle = c; g.lineWidth = Math.max(1.5, w * k); g.beginPath(); g.moveTo(x0 + w * o, y0); g.lineTo(x1 + w * o, y1); g.stroke(); } };
  br(65, 194, 65, 128, 10); br(65, 130, 65, 70, 6); cut({ trunk: true });
  const LIMB = [[65, 158, 36, 104, 6], [65, 152, 95, 100, 6], [65, 122, 44, 64, 4], [65, 118, 88, 62, 4]].map(([x0, y0, x1, y1, w]) => { br(x0, y0, x1, y1, w); return { i: cut({ x: x0, y: y0, side: Math.sign(x1 - x0), flex: 0.7 }), x: x1, y: y1 }; });
  LIMB.push({ i: -1, x: 65, y: 46 });
  const near = (x, y) => LIMB.reduce((b, q) => Math.hypot(q.x - x, q.y - y) < Math.hypot(b.x - x, b.y - y) ? q : b), TUFT = LIMB.flatMap(L => [-1, 1].map(side => ({ L, side, b: [], f: [], m: [] }))), tuft = (x, y) => { const L = near(x, y); return TUFT[LIMB.indexOf(L) * 2 + (x < L.x ? 0 : 1)]; };
  const at = k => { const a = R() * 6.283, r = Math.pow(R(), 0.55) * k; return [65 + Math.cos(a) * r * 48, 80 + Math.sin(a) * r * 50]; };
  for (let i = 0; i < 70; i++) { const [x, y] = at(0.92); tuft(x, y).b.push([x, y, 9 + R() * 6]); }
  for (let i = 0; i < 330; i++) { const [x, y] = at(1.06); tuft(x, y).f.push([x, y, R()]); }
  for (let i = 0, M = []; i < 400 && M.length < 17; i++) { const [x, y] = at(0.95); if (M.every(q => Math.hypot(q[0] - x, (q[1] - y) * 1.2) > 17)) { M.push([x, y]); tuft(x, y).m.push([x, y]); } }
  const layer = f => TUFT.forEach((t, k) => { f(t); cut({ par: t.L.i, x: t.L.x, y: t.L.y, side: t.side, flex: 0.8, ph: (k * 0.618) % 1 }); });
  layer(t => { g.fillStyle = '#2f6329'; for (const [x, y, r] of t.b) { g.beginPath(); g.ellipse(x, y + 2, r, r * 0.8, 0, 0, 6.283); g.fill(); } });
  const frond = (x, y, u) => {                               // lehti: ruoti ja lehdykkäparit, kaartuu alaspäin ulkoreunaa kohti
    const sd = x + (u * 97 % 1 - 0.5) * 44 < 65 ? -1 : 1, li = (65 - x) * 0.006 + (80 - y) * 0.009 + u * 0.7 - 0.2, c = li > 0.45 ? '#8cc05a' : li > 0.1 ? '#62a044' : '#437f36';
    for (let k = 0; k < 5; k++) { const px = Math.round(x + sd * k * 2.2), py = Math.round(y + k * k * 0.3); g.fillStyle = c; g.fillRect(px, py - 2, 1, 2); g.fillRect(px, py + 1, 1, 2); g.fillStyle = '#2f6329'; g.fillRect(px, py, 2, 1); }
    g.fillStyle = c; g.fillRect(Math.round(x + sd * 11), Math.round(y + 7), 2, 2);
  };
  layer(t => { t.f.sort((p, q) => q[1] - p[1]); for (const f of t.f) frond(...f); });
  layer(t => { for (const [x, y] of t.m) rowanBerries(g, R, Math.round(x), Math.round(y)); });
  return done();
})();
const summerTree = t => t.t === 'p' ? ROWAN : t.t === 'b' ? BIRCH[Math.abs(Math.floor(t.x * 3.1)) % 2] : SPRUCE_S[Math.abs(Math.floor(t.x * 13.7 + t.y * 7.3)) % 4];

/* ---- kukat: laatikot terassin edessä ja kaiteessa, iso penkki Talon takana ---- */
const FLOWER = [['#e8364a', '#ffd23f'], ['#ffd23f', '#e07b1c'], ['#ffffff', '#ffd23f'], ['#f47fc0', '#fff2a0'], ['#8a5be0', '#ffe27a'], ['#ff8a2e', '#7a3010']].map(([f, y]) => pix([
  '..f.....f..', '.fyf...fyf.', '..f..f..f..', '..g.fyf.g..', '..g..f..g..', '.ggg.g.ggg.', 'gGgGgggGgGg', '.gGggGggGg.', '..ggGgGgg..'], { f, y, g: '#3f8a34', G: '#62ad48' }));
const STRAWB = [0, 1, 2].map(v => pix([                       // mansikantaimi: kypsiä marjoja, raakileita ja kukka
  '....gg...ggg...', '.gg.gGg.gGgg.g.', 'gGggggGggggGggg', 'ggGgdgggGgdgGgg', '.ggagggWgggbgg.', 'ggaAaggYggbBbgg', 'gdaaagdggdbbbdg', '.ddadggcgddbdd.', '..ddgdcCcdgdd..', '....dd.c.dd....'],
  Object.assign({ g: '#3f8a34', G: '#62ad48', d: '#2b6427', W: '#ffffff', Y: '#ffd23f', a: '#d8232c', A: '#ff6a5e', b: '#d8232c', B: '#ff6a5e', c: '#d8232c', C: '#ff6a5e' }, [{}, { b: '#b9cf6e', B: '#dfe8a6' }, { c: '#f0a08c', C: '#ffd2c0', W: '#d8232c', Y: '#ff6a5e' }][v])));
// marjapensas: pyöreä lehvästö pienistä lehdistä (valo vasemmalta ylhäältä) ja marjat selvästi näkyvissä; 0 punaherukka, 1 mustaherukka, 2 karviainen
const BUSHSPR = [['#c3161e', '#ff6a5e'], ['#2a1a4c', '#b9a8ee'], ['#a9bd3a', '#eff5ac']].map(([d, l], kind) => {
  const R = rng(40 + kind), W = 38, H = 32, a = Array.from({ length: H }, () => Array(W).fill('.')), put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) a[y][x] = c; };
  for (const [x, l] of [[13, 5], [17, 6], [20, 6], [25, 5]]) for (let i = 0; i < l; i++) put(x + (x < 19 ? 0.4 : -0.4) * i, H - 8 + i, 's');      // tyvioksat
  const inside = (x, y) => { const u = (x - 18.5) / 17, v = (y - 14.5) / 13.5; return u * u + v * v < 0.86 + 0.12 * Math.sin(Math.atan2(v, u) * 7 + kind * 2); };
  for (let y = 1; y < H - 3; y++) for (let x = 1; x < W - 1; x++) if (inside(x, y)) put(x, y, 'd');
  for (let i = 0; i < 230; i++) {                             // lehdet: vaaleat ylhäällä, tummat alhaalla
    const y = 1 + (i / 230) * 25 + R() * 2, x = 1 + R() * (W - 3); if (!inside(x, y) || !inside(x + 1, y + 1)) continue;
    const t = (x - 18.5) / 40 + (y - 11) / 17 + (R() - 0.5) * 0.6, c = t < -0.3 ? 'L' : t < 0.25 ? 'G' : 'g';
    put(x, y, c); put(x + 1, y, c); put(x, y + 1, c === 'L' ? 'G' : 'g'); put(x + 1, y + 1, 'd');
  }
  const got = [];
  for (let i = 0; i < 400 && got.length < (kind === 2 ? 15 : 13); i++) {
    const x = 4 + R() * (W - 9), y = 5 + R() * 18; if (!inside(x - 2, y - 1) || !inside(x + 3, y + 4) || got.some(q => Math.abs(q[0] - x) < 5 && Math.abs(q[1] - y) < 5)) continue; got.push([x, y]);
    for (const [u, v, c] of kind === 2 ? [[0, 0, 'l'], [1, 0, 'b'], [0, 1, 'b'], [1, 1, 'b'], [2, 1, 'b'], [1, 2, 'b'], [0, 2, 'b'], [2, 2, 'd'], [2, 0, 'b']] : [[0, 0, 'l'], [1, 0, 'b'], [2, 0, 'b'], [0, 1, 'b'], [1, 1, 'b'], [2, 1, 'l'], [1, 2, 'l'], [2, 2, 'b'], [1, 3, 'b']]) put(Math.round(x) + u, Math.round(y) + v, c);      // karviainen: iso marja, herukat: riippuva terttu
  }
  return pix(a.map(r => r.join('')), { s: '#6b4a30', d: '#24541f', g: '#347a2b', G: '#4b983a', L: '#74ba50', b: d, l });
});
// sama pensas talvella: paljaat versot viuhkana ja lunta haarojen päällä, ei lehtiä eikä marjoja (Esko 28.12.)
const BUSHW = [0, 1, 2].map(kind => {
  const R = rng(70 + kind), W = 38, H = 32, a = Array.from({ length: H }, () => Array(W).fill('.')), put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) a[y][x] = c; }, tips = [];
  const twig = (x, y, an, len, d) => {
    for (let i = 0; i < len; i++) { x += Math.cos(an); y += Math.sin(an) * 0.95; an += (R() - 0.5) * 0.16; put(x, y, x + (R() - 0.5) * 22 < 20 ? 'b' : 'B'); if (d === 2 && i < len * 0.5) put(x + 1, y, 'B'); if (d && i > 3 && R() < 0.2) twig(x, y, an + (R() < 0.5 ? -1 : 1) * (0.45 + R() * 0.35), 4 + R() * 4, d - 1); }
    tips.push([x, y]);
  };
  for (let i = 0; i < 15; i++) { const u = (i + 0.5) / 15 - 0.5; twig(18.5 + u * 13, H - 6 + R() * 2, -Math.PI / 2 + u * 1.7 + (R() - 0.5) * 0.15, 21 + R() * 4 - Math.abs(u) * 13, 2); }
  for (const [x, y] of tips) if (R() < 0.6) { put(x - 1, y - 1, 'w'); put(x, y - 1, 'W'); put(x + 1, y - 1, 'W'); if (R() < 0.6) { put(x, y - 2, 'W'); put(x + 1, y, 'w'); } }      // lumipaakut versojen kärjissä
  for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) if ((a[y][x] === 'b' || a[y][x] === 'B') && a[y - 1][x] === '.' && R() < 0.22) a[y - 1][x] = 'w';
  for (let x = 7; x < 31; x++) { const e = Math.sqrt(Math.max(0, 1 - ((x - 18.5) / 12) ** 2)), up = 3.4 * e + R() * 0.9, dn = 2.6 * e; for (let y = -Math.floor(up); y <= dn; y++) put(x, H - 5 + y, y > dn - 1.2 ? 'e' : 'E'); }      // lumikinos tyvellä
  return pix(a.map(r => r.join('')), { b: ['#7d5a44', '#5f4a40', '#8a7358'][kind], B: ['#5a3d2f', '#42322c', '#63503c'][kind], W: '#fffbf0', w: '#dbe2ea', E: '#f5f2ea', e: '#e6e8e8' });
});
function bushParts(parts) {                                    // molemmat vuodenajat
  for (const b of BUSHES) { const q = P([b.x, b.y, 0]); if (q[0] < -40 || q[0] > IW + 40 || q[1] < -10 || q[1] > IH + 60) continue; const spr = (summer ? BUSHSPR : BUSHW)[b.kind]; parts.push({ k: b.x + b.y + 0.3, deco: { p: [b.x, b.y], z: 0, spr, ax: spr.width * 0.85, ay: spr.height * 1.7 - 11, sc: 1.7 } }); }
}
// kasvihuoneen taimet: lehtipensas tukikepin ympärillä ja sen päällä isot, selvästi erottuvat vihannekset (tomaatti punainen, kurkku vaaleanvihreä ja pitkä)
const VEG = { t: ['.rrr.', 'rRRrr', 'rRrrr', 'rrrrD', '.rDD.'], o: ['.oo.', 'oOoo', 'oooo', '.oo.'], c: ['..k..', '.kck.', 'kcCck', 'kCCck', 'kCCck', 'kCcck', 'kCCck', 'kCCck', 'kCcck', 'kcCck', '.kck.', '..k..'], y: ['.Y.', 'YoY', '.Y.'] };
const VEGP = { r: '#e3201c', R: '#ff8168', D: '#a81218', o: '#f0a030', O: '#ffd07a', c: '#6cc02c', C: '#b4ec62', k: '#1f5a1e', Y: '#ffd23f' };
function vegPlant(seed, w, h, fruit) {                       // fruit: [laji, x, y]
  const R = rng(seed), a = Array.from({ length: h }, () => Array(w).fill('.')), m = w >> 1, put = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) a[y][x] = c; };
  for (let y = 0; y < h; y++) put(m, y, 's');
  for (let y = 2; y < h - 3; y++) for (let k = 0; k < 3; k++) {
    const hw = (m - 1) * Math.min(1, 0.45 + y / 9, 0.5 + (h - 3 - y) / 7), x = Math.round(m + (R() * 2 - 1) * hw);
    put(x, y, 'G'); put(x + 1, y, 'g'); put(x - 1, y + 1, 'g'); put(x, y + 1, 'g'); put(x + 1, y + 1, 'd');
  }
  for (const [f, x, y] of fruit) VEG[f].forEach((r, j) => [...r].forEach((c, i) => c !== '.' && put(x + i, y + j, c)));
  return pix(a.map(r => r.join('')), Object.assign({ g: '#36802f', G: '#56a043', d: '#24592a', s: '#c9a56a' }, VEGP));
}
const TOMATO = [vegPlant(3, 19, 24, [['t', 2, 6], ['t', 11, 4], ['t', 7, 11], ['t', 13, 13], ['o', 2, 15]]), vegPlant(8, 19, 24, [['t', 8, 3], ['t', 1, 10], ['t', 12, 9], ['t', 6, 15], ['o', 13, 16]])];
const CUCUMB = [vegPlant(5, 19, 34, [['c', 1, 5], ['c', 12, 8], ['y', 8, 3], ['c', 6, 16]]), vegPlant(12, 19, 34, [['c', 7, 3], ['c', 1, 13], ['c', 13, 14], ['y', 14, 7]])];
const BLOOMS = [], SUM_OBST = [];                             // BLOOMS: kukkaspritet { x, y, z, s, sc, k, bed }
{
  const ya = gY(527), xa = gX(145), xb = gX(203), sa = gX(160), sb = gX(176), TERRA = [176, 92, 56], WB = [120, 82, 50];
  const box = (x0, x1, y0, y1, z0, z1, col, dk, n, off) => {
    const k = (x0 + x1) / 2 + ya + dk;
    wbox(x0, y0, z0, x1, y1, z1, col, k, 1, 's'); wbox(x0 + 0.06, y0 + 0.05, z1, x1 - 0.06, y1 - 0.05, z1 + 0.03, SOILC, k + 0.01, 1, 's');
    for (let i = 0; i < n; i++) BLOOMS.push({ x: x0 + (x1 - x0) * (i + 0.5) / n, y: (y0 + y1) / 2, z: z1 - 0.02, s: (i + off) % 6, sc: 1.25, k: k + 0.03 + i * 0.001 });
  };
  let j = 0;
  for (const [p, q] of [[xa + 0.15, sa - 0.1], [sb + 0.1, xb - 0.1]]) {
    const m = Math.max(1, Math.round((q - p) / 1.35)), w = (q - p) / m;
    for (let i = 0; i < m; i++, j++) {
      box(p + i * w + 0.08, p + (i + 1) * w - 0.08, ya + 0.32, ya + 0.78, 0, 0.36, WB, 0.95, 4, j * 2);            // maassa terassin edessä
      box(p + i * w + 0.12, p + (i + 1) * w - 0.12, ya - 0.06, ya + 0.2, 1.02, 1.3, TERRA, 0.6, 4, j * 3 + 1);     // kaiteeseen ripustettu
    }
    SUM_OBST.push({ x: (p + q) / 2, y: ya + 0.42, h: 0, rect: [-(q - p) / 2, (q - p) / 2, 0.42] });
  }
  // iso kukkapenkki: kivireunus ja kukkarivit
  const R = rng(5);
  { const Q = rng(91), ring = [], n = 34;                    // reunuskivet samaa tyyliä kuin joen kivikasa: jokainen omana kuvanaan (syvyysjärjestys kukkiin), naapurit varjostavat, yhteinen varjo maahan
    let per = 0; const at = u => [Math.cos(u) * BED.rx * 1.06, Math.sin(u) * BED.ry * 1.06], ds = u => Math.hypot(...at(u).map((v, i) => at(u + 0.01)[i] - v)); for (let u = 0; u < 6.283; u += 0.01) per += ds(u);
    for (let u = 0, acc = 0, next = 0; u < 6.283 && ring.length < n; u += 0.01) { if (acc >= next) { const [x, y] = at(u), r = 0.2 + Q() * 0.08; ring.push(mkStone(Q, x + (Q() - 0.5) * 0.08, y + (Q() - 0.5) * 0.08, r * 0.5, r)); next += per / n; } acc += ds(u); }
    STONES.push({ x: BED.x, y: BED.y, list: ring, on: 's', only: 'g' });
    for (const s of ring) { const rel = o => Object.assign({}, o, { x: o.x - s.x, y: o.y - s.y }); STONES.push({ x: BED.x + s.x, y: BED.y + s.y, list: [rel(s)], occ: ring.filter(o => Math.hypot(o.x - s.x, o.y - s.y) < 1.1).map(rel), on: 's', only: 'c' }); } }
  for (let i = -3; i <= 3; i++) for (let e = -5; e <= 5; e++) { const x = BED.x + i * 0.42 + (R() - 0.5) * 0.12, y = BED.y + e * 0.48 + (i & 1) * 0.24 + (R() - 0.5) * 0.12; if (inBed(x, y, 0.88)) BLOOMS.push({ x, y, z: 0, s: (Math.abs(e + 12) + (i & 1) * 3) % 6, sc: 1.5, k: x + y + 0.25, bed: true }); }
  for (const r of BERRY) {
    const n = Math.round((r.y1 - r.y0) / 0.52);
    for (let i = 0; i < n; i++) { const x = r.x + (R() - 0.5) * 0.16, y = r.y0 + (r.y1 - r.y0) * (i + 0.5) / n; BLOOMS.push({ x, y, z: 0, spr: STRAWB[(R() * 3) | 0], sc: 1.35, k: x + y + 0.25 }); }
    SUM_OBST.push({ x: r.x, y: (r.y0 + r.y1) / 2, h: 0, rect: [-r.hw, r.hw, (r.y1 - r.y0) / 2], soft: true });
  }
  for (const b of BUSHES) {
    SNOW_OBST.push(b.ob = { x: b.x, y: b.y, h: 0, thin: true, rect: [-0.75, 0.75, 0.75], soft: true });
    SHAD.push({ x: b.x, y: b.y, rings: [[0, 0.7], [0.7, 1.05], [1.5, 0.6]], ao: false });
  }
  SUM_OBST.push({ x: BED.x, y: BED.y, h: 0, rect: [-BED.rx, BED.rx, BED.ry], soft: true });      // soft: pehmeä este, ei kolahdusta
  // kasvihuone: takarivissä kurkut, eturivissä matalammat tomaatit
  for (const [y, set, sc] of [[GHOUSE.y0 + 1.75, CUCUMB, 1], [GHOUSE.ym + 1.25, TOMATO, 1]]) for (let i = 0; i < 8; i++) {
    const w = (GHOUSE.x1 - GHOUSE.x0 - 1) / 4, x = GHOUSE.x0 + 0.5 + (i >> 1) * w + (w - 0.25) * (i & 1 ? 0.76 : 0.24); BLOOMS.push({ x, y, z: 0.7, spr: set[i & 1], sc, k: GHOUSE.k + 0.01 + (x + y - GHOUSE.x0 - GHOUSE.y0) * 0.005 });
  }
}

/* ---- vuodenajan vaihto: kummallakin kentällä on omat kerroksensa ja koneiden tilansa ---- */
const LAYERS = {}, SAVED = {}; let season = null;
function stashLayers() { if (season) LAYERS[season] = { groundS, topC, sideC, banksC, snowTop, snowSide, topX, sideX, bctx, bankN, shadC, groundD, mowM }; }
const seasonObjs = () => [tractor, david, quad, reino, TL.plate, TL.bucket, TL.blower, TL.trailer, RT, FOX, STAG, DV, murray];
const MBTNS = [0, 1, 2].map(i => document.querySelector(`.mb[data-s="${i}"]`)), MBW = MBTNS.map(b => [b.innerHTML, b.getAttribute('style'), b.getAttribute('aria-label')]);
const MBS = [[MBW[0][0], MBW[0][1], '1 Fiat-traktori ja kauha'],
  ['<span>2</span><svg viewBox="0 0 12 12"><path d="M0 8H5V10H0Z M2 5H3V8H2Z M4 6H11V9H4Z M5 2H8V6H5Z M4 1H8V2H4Z"/><circle cx="5.4" cy="9.8" r="1.4"/><circle cx="9.6" cy="9.8" r="1.4"/></svg>', '--mc:#f0862e', '2 Reino-ruohonleikkuri'],
  ['<span>3</span><svg viewBox="0 0 12 12"><path d="M6 4H11V8H1V6H6Z M2 2H4V6H2Z M4 3H6V4H4Z"/><circle cx="3" cy="8.6" r="2.1"/><circle cx="9.3" cy="9.2" r="1.5"/></svg>', '--mc:#9c3a30', '3 Murray']];
function setSeason(su) {
  const nw = su ? 'summer' : 'snow'; if (nw === season) return;
  if (season) {
    if (RT.win >= 0) { RT.win = -2; RT.sparks.length = RT.rockets.length = 0; }
    stashLayers(); SAVED[season] = { o: seasonObjs().map(o => Object.assign({}, o)), bags: BAGS };
  }
  season = nw; summer = su; AH.on = false; AH.bar = 0;
  for (const o of SUM_OBST) { const i = SNOW_OBST.indexOf(o); if (su && i < 0) SNOW_OBST.push(o); else if (!su && i >= 0) SNOW_OBST.splice(i, 1); }
  if (su && !trimO) trimMap();                                 // estekartta valmiiksi latauksessa, ettei ensimmäinen leikkuu tökkää
  snowMachines.length = 0; snowMachines.push(...(su ? [tractor, reino, murray] : [tractor, david, quad]));
  MBTNS.forEach((b, i) => { const [h, st, l] = (su ? MBS : MBW)[i]; b.innerHTML = h; b.setAttribute('style', st); b.setAttribute('aria-label', l); });
  flakes.length = 0; smoke.length = 0; dustP.length = 0; FOXPR.length = STAGPR.length = 0;
  if (LAYERS[nw]) {
    ({ groundS, topC, sideC, banksC, snowTop, snowSide, topX, sideX, bctx, bankN, shadC, groundD, mowM } = LAYERS[nw]);
    const S = SAVED[nw]; seasonObjs().forEach((o, i) => Object.assign(o, S.o[i])); BAGS = S.bags; RT.shown = -1; routeBarSet(); syncObst();
  } else { initSnow(); stashLayers(); for (const s of STONES) if (s.on !== (su ? 'w' : 's')) stoneSprite(s, !su); }      // kivet valmiiksi latausruudun aikana
}
const START_R = { x: gX(-85) + 1.55, y: gY(612) + 2.2, h: Math.PI / 2 };     // Reino Hallin perällä pohjoisseinän puolella, Fiat edessä etelän puolella: kumpikin pääsee suoraan ulos ovesta
const START_F = { x: gX(-44) - 2.0, y: START_S.y, h: Math.PI / 2 };
const START_M = { x: START_D.x, y: START_D.y, h: Math.PI };     // Murray Ladossa, keula ovea kohti
function summerReset() {                                       // resetSnow kutsuu tätä kesällä: Fiatissa kauha valmiina, ei linkoa eikä levyä
  swiftReset(); insectReset(); resetMachine(tractor, START_F); BAGS = []; david.x = david.y = -300;      // David ja halkosäkit eivät ole kesällä mukana
  resetMachine(murray, START_M); Object.assign(murray, { rr: null, arm: 0, handT: 0, smk: 0, off: false, pop: 0, jolt: 0, still: 0, drove: false });
  Object.assign(tractor, { fr: 'bucket', rr: null, state: 0, bl: 0, bb: 0, bw: 0, load: 0 });
  TL.plate.on = TL.bucket.on = true; Object.assign(TL.blower, { on: true, own: 'ei' });
  resetMachine(reino, START_R); Object.assign(reino, { deck: 1, deck0: 1, arm: 0, handT: 0, lift: 0, cut: 0, smk: 0, rr: null });
  for (const z of SOIL) { z.amt = 0; z.done = false; }
  syncObst();
}

/* ---- Reino: leikkaa ruohon kun pöytä on alhaalla ---- */
const RD_U0 = 1.02, RD_U1 = 1.95, RD_HW = 1.05, RSC = 1.2;     // leikkuuala eturungon suunnassa; RSC = mallin koko
const smooth01 = t => t * t * (3 - 2 * t);
const HAND = 0.6;                                              // kuinka kauan oikea käsi on vivulla (s)
function summerStep(dt) {
  const R = reino, l0 = R.lift;
  if (R.deck !== R.deck0) { if (R.deck0 !== undefined) R.handT = HAND; R.deck0 = R.deck; }
  for (const m of [reino, murray]) { m.handT = Math.max(0, (m.handT || 0) - dt); m.arm = approach(m.arm || 0, m.handT > 0 ? 1 : 0, 6 * dt); }      // oikea käsi käy vivulla / töötin napilla
  R.lift = approach(R.lift, R.deck ? 0 : 1, 2.6 * dt); toolSnd('Rd', 'levy', R.lift !== l0, 0.35);
  const a = R.h + R.steer, c = Math.cos(a), s = Math.sin(a), at = (u, v) => [R.x + u * c - v * s, R.y + u * s + v * c];
  let mown = false;
  if (R.lift < 0.3 && active === R) {
    R.cut += Math.abs(R.speed) * dt;
    if (R.cut >= 0.08) {
      R.cut = 0; let n = 0; for (const v of [-0.85, -0.3, 0.3, 0.85]) if (grassAt(...at(RD_U1 - 0.05, v)) || grassAt(...at(RD_U0 + 0.05, v))) n++;
      const turned = !n && [-0.7, 0, 0.7].some(v => mowTurned(...at(RD_U0 + 0.5, v), c, s));      // vanhan jäljen yli eri suuntaan: vain sävy vaihtuu
      if (n || turned) {
        snowCut(R.x, R.y, a, RD_U0, RD_U1, -RD_HW, RD_HW, 0); mown = n > 0;
        for (let i = 0; i < n && flakes.length < 300; i++) {     // silppua lentää pöydän sivulta
          const [x, y] = at(1.2 + Math.random() * 0.6, -1.08), sp = 0.8 + Math.random() * 1.3;
          flakes.push({ x, y, z: 0.2, vx: s * sp + (Math.random() - 0.5) * 0.7, vy: -c * sp + (Math.random() - 0.5) * 0.7, vz: 1.0 + Math.random() * 1.1, d: true, g: true, c: Math.random() < 0.5 });
        }
        if (n && Math.random() < 0.3) { const [x, y] = at(1.45, -1.12); puff(x, y, 0.25, s * 0.6, -c * 0.6, 0.3, 2.5, 0.7, 0.35, 2); }
      }
    }
  }
  trimStep(dt, mown, at, c, s);
  R.smk += (Math.abs(R.speed) > 0.1 ? 3 : active === R ? 1 : 0) * dt;
  if (R.smk >= 1) { R.smk = 0; const rc = Math.cos(R.h), rs = Math.sin(R.h); if (smoke.length < 160) smoke.push({ x: R.x - 1.4 * rc - 0.2 * rs, y: R.y - 1.4 * rs + 0.2 * rc, z: 0.4, vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25, vz: 0.35 + Math.random() * 0.2, age: 0, life: 0.8 + Math.random() * 0.4, sz: 2, a: 0.35 }); }
  murrayStep(dt); soilStep(dt); swiftStep(dt); insectStep(dt);
}
const RCOL = { OR: [242, 118, 30], ORD: [206, 92, 22], DECK: [92, 95, 100], DK: [50, 51, 56], SEAT: [40, 40, 45], PLAID: [70, 66, 92], PL1: [176, 150, 140], PL2: [140, 62, 62], PANT: [142, 142, 144], SHOE: [46, 40, 36], SKIN: [226, 170, 140], HAIR: [186, 186, 188], CAP: [52, 54, 52] };
function buildReino(parts) {
  const M = reino, F = Object.create(M), C = RCOL, sv = (a, b, sg) => sg > 0 ? [a, b] : [-b, -a]; F.h = M.h + M.steer;
  const big = k => ({ box: (a, b, c, d, e, f, col, bias) => k.box(a * RSC, b * RSC, c * RSC, d * RSC, e * RSC, f * RSC, col, bias), beam: (a, b, hv, hx, col) => k.beam(a.map(v => v * RSC), b.map(v => v * RSC), hv * RSC, hx * RSC, col),
    wheel: (u, v, st, side, r, hub, hw, n) => k.wheel(u * RSC, v * RSC, st, side, r, hub, hw * RSC, n) });
  const KF = kit(F, parts), R = big(kit(M, parts)), { box, beam, wheel } = big(KF), L = 0.06 + 0.2 * M.lift;
  // takarunko: moottori oranssin kopan alla, takapyörät
  for (const sg of [1, -1]) { R.wheel(-0.78, sg * 0.48, 0, sg, M.R, C.OR, 0.11, 14); R.box(-1.12, -0.42, ...sv(0.34, 0.6, sg), 0.6, 0.68, C.OR, 0.08); }
  R.box(-1.12, -0.1, -0.34, 0.34, 0.3, 0.72, C.OR); R.box(-1.02, -0.16, -0.28, 0.28, 0.72, 0.8, C.ORD);
  R.box(-1.18, -1.12, -0.28, 0.28, 0.36, 0.62, C.DK, 0.03); R.box(-0.7, -0.5, -0.3, -0.16, 0.8, 0.86, C.DK, 0.05);
  // eturunko: pyörät, jalkataso, ohjaustorni
  for (const sg of [1, -1]) wheel(0.62, sg * 0.46, 0, sg, M.R, C.OR, 0.1, 14);
  box(-0.1, 0.95, -0.24, 0.24, 0.24, 0.4, C.DK);
  box(-0.26, 0.24, -0.34, 0.34, 0.36, 0.66, C.OR, 0.02);
  box(0.24, 0.8, -0.44, 0.44, 0.36, 0.41, C.DK, 0.05);
  // leikkuupöytä: nousee ja laskee napista
  box(0.9, 1.56, -0.84, 0.84, L, L + 0.17, C.DECK); box(0.98, 1.64, -0.66, 0.66, L + 0.01, L + 0.15, C.DECK, 0.02);
  for (const sg of [1, -1]) { box(1.02, 1.42, ...sv(0.34, 0.74, sg), L + 0.17, L + 0.23, C.DK, 0.06); wheel(1.6, sg * 0.72, 0, sg, 0.16, C.DK, 0.05, 8); }
  box(0.96, 1.46, -0.3, 0.3, L + 0.17, L + 0.38, C.OR, 0.1); box(1.46, 1.58, -0.24, 0.24, L + 0.17, L + 0.26, C.ORD, 0.12);
  beam([0.7, 0.2, 0.34], [1.1, 0.2, L + 0.14], 0.04, 0.04, C.DK); beam([0.7, -0.2, 0.34], [1.1, -0.2, L + 0.14], 0.04, 0.04, C.DK);
  box(0.76, 0.98, -0.15, 0.15, 0.4, 0.84, C.OR, 0.12); beam([0.84, 0, 0.82], [0.56, 0, 1.12], 0.045, 0.05, C.DK);
  box(0.42, 0.6, -0.2, 0.2, 1.1, 1.15, C.DK, 0.3);                                             // ratti
  box(-0.32, 0.18, -0.25, 0.25, 0.66, 0.78, C.SEAT, 0.05); box(-0.42, -0.32, -0.25, 0.25, 0.74, 1.2, C.SEAT, 0.02);   // istuin
  const lu = 0.1 + 0.14 * M.lift;                                   // leikkuupöydän nostovipu istuimen oikealla puolella
  beam([0.12, -0.42, 0.56], [lu, -0.42, 0.84], 0.03, 0.03, C.DK); parts[parts.length - 1].k += 0.1; box(lu - 0.05, lu + 0.05, -0.47, -0.37, 0.82, 0.92, C.DK, 0.14);
  if (active !== M) return;                                        // kuljettaja näkyy vain ajettavassa koneessa
  // kuljettaja: harmaat housut, flanellipaita, harmaat hiukset ja lippalakki
  const k0 = 0.24;
  for (const sg of [1, -1]) {
    box(-0.22, 0.36, ...sv(0.07, 0.25, sg), 0.78, 0.95, C.PANT, k0 - 0.04);
    box(0.24, 0.41, ...sv(0.08, 0.25, sg), 0.46, 0.94, C.PANT, k0); box(0.24, 0.56, ...sv(0.08, 0.25, sg), 0.41, 0.5, C.SHOE, k0);
    const i0 = parts.length;
    const t = sg < 0 ? smooth01(M.arm || 0) : 0, mx = (a, b) => a + (b - a) * t, ev = sg * mx(0.32, 0.4), hv = sg * mx(0.175, 0.42); let eu = mx(0.1, -0.12), ez = mx(1.105, 1.06), hu = mx(0.45, lu), hz = mx(1.15, 0.93);      // t = 1: käsi vivulla
    const [du, dz] = wheelHand(M, sg).map(q => q * (1 - t)); eu += du * 0.5; ez += dz * 0.5; hu += du; hz += dz;
    beam([-0.18, sg * mx(0.3, 0.34), 1.36], [eu + 0.02, ev, ez], 0.07, 0.08, C.PLAID); beam([eu - 0.02, ev, ez], [hu - 0.03, ev, hz - 0.01], 0.06, 0.07, C.PLAID);
    for (let i = i0; i < parts.length; i++) parts[i].k += k0 + 0.1 + (i - i0) * 0.004;
    box(hu - 0.05, hu + 0.05, hv - 0.055, hv + 0.055, hz - 0.05, hz + 0.05, C.SKIN, k0 + 0.14 + Math.max(0, -du) * 1.6);
  }
  box(-0.32, -0.04, -0.24, 0.24, 0.9, 1.44, C.PLAID, k0);
  { const kt = parts[parts.length - 1].k, S = RSC, U0 = -0.325, U1 = -0.035, V = 0.245, lo = 0.92, hi = 1.43;     // flanellin ruudut: raidat vain katsojaan päin oleviin sivuihin
    const line = (f, a0, a1, w0, w1, col, i) => { const pt = (a, w) => f[0] === 'u' ? KF.W(f[1] * S, a * S, w * S) : KF.W(a * S, f[1] * S, w * S); KF.plate([pt(a0, w0), pt(a1, w0), pt(a1, w1), pt(a0, w1)], col, 0, f[2]); if (vis(f[2])) parts[parts.length - 1].k = kt + 0.01 + i * 0.001; };
    for (const f of [['u', U0, KF.Dv(-1, 0, 0), -V, V], ['u', U1, KF.Dv(1, 0, 0), -V, V], ['v', V, KF.Dv(0, 1, 0), U0, U1], ['v', -V, KF.Dv(0, -1, 0), U0, U1]]) {
      const [a0, a1] = [f[3], f[4]], n = f[0] === 'u' ? 3 : 2;
      for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + 0.5) / n; line(f, a - 0.012, a + 0.012, lo, hi, C.PL2, 0); }
      for (const w of [1.0, 1.16, 1.32]) line(f, a0, a1, w, w + 0.02, C.PL1, 1);
    } }
  const kh = k0 + 0.06;
  box(-0.26, -0.1, -0.09, 0.09, 1.44, 1.5, C.SKIN, kh); box(-0.29, -0.03, -0.13, 0.13, 1.48, 1.74, C.SKIN, kh);
  box(-0.31, -0.2, -0.145, 0.145, 1.52, 1.72, C.HAIR, kh + 0.01); for (const sg of [1, -1]) box(-0.24, -0.12, ...sv(0.12, 0.142, sg), 1.6, 1.72, C.HAIR, kh + 0.02);
  box(-0.32, 0.0, -0.155, 0.155, 1.72, 1.84, C.CAP, kh + 0.03); box(-0.02, 0.15, -0.125, 0.125, 1.71, 1.755, C.CAP, kh + 0.04);
  headphones(box, -0.16, 0.155, [1.62, 1.84], kh + 0.06);
}
function drawReinoGround() {
  const R = reino; ctx.fillStyle = 'rgba(20,40,34,0.3)'; drawShadow(R, -1.4, 0.1, 0.72); drawShadow({ x: R.x, y: R.y, h: R.h + R.steer }, -0.1, 2.0, 1.0); drawShadow(murray, -1.0, 1.4, 0.76);
}

/* ---- multakasojen, kukkien ja kohderenkaiden piirto ---- */
/* kasa piirretään pikselin tarkkuudella korkeuskentästä: hieno rae, pieniä paakkuja ja kuivia muruja, epätasainen reuna. Kuva tehdään kerran kokoa kohti */
const HEAPSPR = {}, vnoise = (x, y, s) => { const ix = Math.floor(x), iy = Math.floor(y), u = x - ix, v = y - iy, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (i, j) => hh(ix + i + s * 57, iy + j + s * 31); return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b; };
function heapSprite(R, H, seed) {
  const key = R.toFixed(2) + '|' + H.toFixed(2) + '|' + seed; if (HEAPSPR[key]) return HEAPSPR[key];
  const ex = R * 1.35, w = Math.ceil(ex * 2 * TW / 2 * 1.42) + 6, up = Math.ceil(H * ZH + ex * TH / 2) + 8, h = up + Math.ceil(ex * TH / 2 * 1.42) + 6, ox = w >> 1;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), id = g.createImageData(w, h), D = id.data;
  const rim = a => 1 + 0.07 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 5 + seed * 2.3) + 0.03 * Math.sin(a * 11 + seed);
  const Z = (x, y) => {                                        // korkeus: loiva kartio, pyöristetty laki, valumia ja paakkuja
    const r = Math.hypot(x, y) / (R * rim(Math.atan2(y, x))); if (r >= 1) return 0;
    const e = Math.min(1, (1 - r) * 4), base = 0.55 * (1 - Math.sqrt(r * r + 0.012)) + 0.45 * (0.5 + 0.5 * Math.cos(Math.PI * r));
    return Math.max(0.005, H * base + e * ((vnoise(x * 2.4 + 9, y * 2.4 + 9, seed) - 0.5) * 0.2 + (vnoise(x * 7 + 40, y * 7 + 40, seed + 1) - 0.5) * 0.11 + (vnoise(x * 17 + 80, y * 17 + 80, seed + 2) - 0.5) * 0.05));
  };
  const put = (px, py, k, tone) => {                           // sävyt: tumma kostea multa -> kuiva harmaanruskea
    if (px < 0 || py < 0 || px >= w || py >= h) return; const i = (py * w + px) * 4, q = Math.max(0, Math.min(6, Math.round(k * 6))), P7 = [[34, 26, 21], [45, 35, 28], [57, 44, 35], [70, 55, 43], [84, 67, 53], [100, 82, 65], [120, 101, 82]][q];
    D[i] = P7[0] + tone; D[i + 1] = P7[1] + tone; D[i + 2] = P7[2] + tone; D[i + 3] = 255;
  };
  const st = 0.022, n = Math.ceil(ex / st);
  for (let s = -2 * n; s <= 2 * n; s++) for (let a = Math.max(-n, s - n); a <= Math.min(n, s + n); a++) {      // takaa eteen
    const x = a * st, y = (s - a) * st, z = Z(x, y); if (!z) continue;
    const d = 0.045, gx = (Z(x + d, y) - Z(x - d, y)) / (2 * d), gy = (Z(x, y + d) - Z(x, y - d)) / (2 * d), l = Math.hypot(gx, gy, 1), li = Math.max(0, (-gx * LX - gy * LY + LZ) / l);
    const px = ox + Math.round((y - x) * TW / 2), py = up + Math.round((x + y) * TH / 2 - z * ZH), gr = hh(px * 3 + seed, py * 7 + seed);
    put(px, py, 0.42 + (li - 0.72) * 1.05 + (gr - 0.5) * 0.3 + (gr > 0.965 ? 0.3 : gr < 0.05 ? -0.25 : 0), (hh(px + 77, py + 13) * 7 | 0) - 3);
  }
  for (let i = 0; i < 95 * R; i++) {                           // irtomuruja reunan ympärillä
    const a = hh(i, seed + 3) * 6.283, r = R * (0.94 + 0.3 * hh(i, seed + 4) ** 2), x = Math.cos(a) * r, y = Math.sin(a) * r, px = ox + Math.round((y - x) * TW / 2), py = up + Math.round((x + y) * TH / 2);
    put(px, py, 0.3 + 0.4 * hh(i, 8), 0); if (hh(i, 9) > 0.6) { put(px + 1, py, 0.25, 0); put(px, py - 1, 0.65, 0); }
  }
  g.putImageData(id, 0, 0); return HEAPSPR[key] = { c, ox, up };
}
function heapParts(parts, x, y, R, H, seed) {
  const q = P([x, y, 0]); if (H < 0.05 || q[0] < -140 || q[0] > IW + 140 || q[1] < -90 || q[1] > IH + 130) return;
  const s = heapSprite(R, H, seed); parts.push({ k: x + y + 0.35 * H, deco: { p: [x, y], spr: s.c, ax: s.ox, ay: s.up, sc: 1 } });
}
function summerParts(parts) {
  PILES.forEach((m, i) => heapParts(parts, m.x, m.y, m.r, m.h, 1 + i * 4));
  SOIL.forEach((z, i) => { if (z.amt > 0) { const f = Math.ceil(Math.cbrt(Math.min(1.2, z.amt / z.cap)) * 14) / 14; heapParts(parts, z.x, z.y, 1.5 * f, 1.05 * f, 20 + i * 9); } });
  insectParts(parts);
  const grow = SOIL[1].done ? 1.25 : 1;                          // penkki kukoistaa kun se on saanut mullan
  for (const b of BLOOMS) {
    const q = P([b.x, b.y, b.z]); if (q[0] < -20 || q[0] > IW + 20 || q[1] < -10 || q[1] > IH + 30) continue;
    const sc = b.sc * (b.bed ? grow : 1); const spr = b.spr || FLOWER[b.s]; parts.push({ k: b.k, deco: { p: [b.x, b.y], z: b.z, spr, ax: spr.width / 2 * sc, ay: spr.height * sc - (b.spr ? 4 : 0), sc } });
  }
}
const soilLoaded = () => tractor.load > 12 || TL.trailer.own === tractor && TL.trailer.load > 12;
function drawSoilGround() {
  drawSwiftShadows();
  ctx.fillStyle = 'rgba(20,40,34,0.26)'; for (const m of PILES) hullShadow(m.x - 1.2, m.y - 1.2, m.x + 1.2, m.y + 1.2, 0, 1.3);
  if (active !== tractor) return;
  if (tractor.load < LMAX * 0.9) for (const m of PILES) drawRing(m.x, m.y, atPile() === m, 2.6);
  ctx.save(); ctx.lineJoin = 'round';
  for (const z of SOIL) {                                        // kohde: punainen katkoviivaympyrä -> vihreä kun multaa on tarpeeksi
    ctx.beginPath(); for (let i = 0; i <= 28; i++) { const an = i / 28 * 6.283, q = P([z.x + Math.cos(an) * 1.9, z.y + Math.sin(an) * 1.9, 0.03]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
    ctx.fillStyle = z.done ? 'rgba(56,200,80,0.3)' : 'rgba(229,53,43,0.2)'; ctx.fill();
    ctx.setLineDash([7, 5]); ctx.lineDashOffset = -time * 12; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(28,16,22,0.5)'; ctx.stroke();
    ctx.lineWidth = 2.5; ctx.strokeStyle = z.done ? '#38c850' : '#e5352b'; ctx.stroke();
  }
  ctx.restore();
}
function drawSoilGuide() {                                       // nuoli: tyhjänä multakasalle, kuorman kanssa kasvihuoneelle (sitten kukkapenkille)
  if (active !== tractor || RT.win >= 0) return;
  const z = SOIL.find(q => !q.done); if (!z) return;
  const near = PILES.reduce((a, b) => Math.hypot(b.x - tractor.x, b.y - tractor.y) < Math.hypot(a.x - tractor.x, a.y - tractor.y) ? b : a);      // lähempi kasa
  const t = soilLoaded() ? z : near; if (Math.hypot(t.x - tractor.x, t.y - tractor.y) > 5) guideArrow(tractor, t.x, t.y);
}
const summerHint = () => '<b>← → ↑ ↓</b> ajaminen · <b>välilyönti</b> ' + (active === murray ? 'töötti' : active === reino ? 'leikkuupöytä ylös / alas' : 'kauha' + (tractor.rr ? ' / kärry · <b>pidä pohjassa</b> irrota' : '')) + ' · <b class="num">1 2 3</b> kone · ' + (active !== reino ? '<b>M</b> valikko' : '<b>M</b> musiikki · <b>Esc</b> valikko');

/* ---- Murray: vanha, likaisen punainen; vain ajoa, nappi on töötti. 4 s pysähdyksen jälkeen moottori sammuu itsestään ja 2 s siitä poksahtaa; ajonappi käynnistää ja peruu poksahduksen ---- */
const BANG = { n: 0, STILL: 4, T: 2 };                         // n = poksahduksia, STILL = pysähdyksestä sammumiseen (s), T = sammumisesta poksahdukseen (s)
const HORN = { n: 0, src: null };
function murrayHorn() {                                        // uusi painallus katkaisee edellisen töötin, etteivät äänet kasaannu
  HORN.n++; murray.handT = 0.35; if (!AC || !TB.tootti) return;
  if (HORN.src) { try { HORN.src.stop(); } catch (_) {} }
  const s = HORN.src = AC.createBufferSource(), g = AC.createGain(); s.buffer = TB.tootti; g.gain.value = 0.4; s.connect(g).connect(master); s.start(AC.currentTime);
}
function murrayEngine(dt) {                                    // sammuminen ja käynnistyminen itsestään; ajastin alkaa vasta kun koneella on ajettu
  const M = murray;
  if (active !== M) { M.off = M.drove = false; M.still = M.pop = 0; return; }      // toisella koneella ajettaessa Murray ei poksahtele
  if (keys.up || keys.down) { if (M.off) { M.off = false; crank(); } M.pop = M.still = 0; M.drove = true; return; }
  if (M.off || !M.drove || Math.abs(M.speed) > 0.06) return;
  M.still += dt; if (M.still >= BANG.STILL) { M.off = true; M.drove = false; M.still = 0; M.pop = BANG.T; }
}
function bangSnd() { oneShot('poks', 0.9); }                   // jälkisytytys: small-explosion-103931 (snd_tool.js)
function murrayStep(dt) {
  murrayEngine(dt);
  const M = murray, c = Math.cos(M.h), s = Math.sin(M.h), px = M.x + 0.95 * c + 0.52 * s, py = M.y + 0.95 * s - 0.52 * c, sp = Math.abs(M.speed);     // pakoputki keulan oikealla kyljellä
  const smk = (k, z) => { if (smoke.length < 160) smoke.push({ x: px, y: py, z, vx: s * 0.5 * k + (Math.random() - 0.5) * 0.4 * k, vy: -c * 0.5 * k + (Math.random() - 0.5) * 0.4 * k, vz: 0.35 + Math.random() * 0.4 * k, age: 0, life: 0.8 + Math.random() * 0.7 * k, sz: 1.5 + 2 * k, a: 0.35 + 0.25 * k }); };
  M.smk += (M.off ? 0 : sp > 0.1 ? 4.5 : active === M ? 1.4 : 0) * dt; if (M.smk >= 1) { M.smk = 0; smk(0.7, 0.55); }
  if (M.pop > 0 && (M.pop -= dt) <= 0) { M.pop = 0; BANG.n++; M.jolt = 0.25; bangSnd(); for (let i = 0; i < 9; i++) smk(1.8, 0.45 + Math.random() * 0.3); }
  M.jolt = Math.max(0, (M.jolt || 0) - dt);
}
const MCOL = { RED: [138, 40, 34], RED2: [112, 34, 30], DIRT: [104, 58, 44], BLK: [44, 42, 44], GRL: [62, 52, 50], CRM: [214, 190, 120], RIM: [186, 172, 152], HOOD: [178, 166, 154], HOOD2: [150, 139, 128], PANT: [100, 88, 86], SHOE: [52, 44, 40], SKIN: [230, 180, 152], BEARD: [150, 104, 72], CAP: [58, 64, 184], CAP2: [36, 38, 122], CAPF: [128, 140, 222] };
function buildMurray(parts) {
  const M = murray, C = MCOL, FT = Object.create(M), sv = (a, b, sg) => sg > 0 ? [a, b] : [-b, -a]; FT.roll = M.roll * M.R / 0.3;
  PJ[1] = M.jolt > 0 ? (Math.floor(time * 40) % 2 ? -1 : 1) : 0;          // poksahdus tärisyttää
  const K = kit(M, parts), FK = kit(FT, parts), { W, Dv, box, beam, wheel, plate, lamp } = K;
  for (const sg of [1, -1]) { wheel(-0.58, sg * 0.6, 0, sg, M.R, C.RIM, 0.18, 16); FK.wheel(1.02, sg * 0.6, M.steer, sg, 0.3, C.RIM, 0.12, 14); }
  box(-0.9, 1.3, -0.24, 0.24, 0.28, 0.42, C.BLK);                          // runko
  box(0.95, 1.09, -0.56, 0.56, 0.24, 0.32, C.BLK);                         // etuakseli
  for (const sg of [1, -1]) box(-0.18, 0.62, ...sv(0.22, 0.62, sg), 0.34, 0.4, C.DIRT, 0.05);   // jalkalaudat
  box(-1.02, -0.12, -0.4, 0.4, 0.42, 0.76, C.RED2);                        // perä
  for (const sg of [1, -1]) box(-1.02, -0.14, ...sv(0.38, 0.8, sg), 0.76, 0.83, C.RED, 0.14);     // takalokasuojat
  box(0.42, 1.38, -0.36, 0.36, 0.4, 0.8, C.RED);                           // konepelti
  box(0.4, 1.36, -0.33, 0.33, 0.8, 0.98, C.RED, 0.04);
  const near = parts[parts.length - 1].k;
  const dec = (pts, col, out, n = 0) => { const v = vis(out); if (!v) return; plate(pts, col, 0, out); parts[parts.length - 1].k = near + 0.08 + n * 0.01; };
  for (const sg of [1, -1]) {                                               // keltainen ja musta raita, moottorin aukko, likaa kyljissä
    const o = Dv(0, sg, 0), v = sg * 0.365, q = (a, b, z0, z1, col, n) => dec([W(a, v, z0), W(b, v, z0), W(b, v, z1), W(a, v, z1)], col, o, n);
    q(0.46, 1.36, 0.74, 0.79, C.CRM, 1); q(0.46, 1.36, 0.67, 0.73, C.BLK, 1); q(0.5, 0.82, 0.43, 0.6, C.BLK, 1); q(0.92, 1.3, 0.42, 0.5, C.DIRT, 1);
  }
  { const o = Dv(1, 0, 0), q = (a, b, z0, z1, col, n, u = 1.385) => dec([W(u, a, z0), W(u, b, z0), W(u, b, z1), W(u, a, z1)], col, o, n);     // musta säleikkö
    q(-0.33, 0.33, 0.5, 0.94, C.GRL, 2); for (const z of [0.54, 0.6, 0.66]) q(-0.29, 0.29, z, z + 0.02, C.BLK, 3); }
  { const o = [0, 0, 1], q = (a, b, v0, v1, col) => dec([W(a, v0, 0.985), W(b, v0, 0.985), W(b, v1, 0.985), W(a, v1, 0.985)], col, o, 1); q(1.02, 1.22, -0.2, -0.06, C.BLK); q(1.02, 1.22, 0.06, 0.2, C.BLK); q(0.5, 0.8, -0.28, 0.06, C.RED2); }     // ilmaraot ja kulunut kohta
  { const i0 = parts.length; for (const v of [0.23, -0.23]) if (M.off) box(1.36, 1.42, v - 0.1, v + 0.1, 0.76, 0.88, [150, 142, 112], 0.03); else lamp(1.39, v, 0.76); for (let i = i0; i < parts.length; i++) parts[i].k = Math.max(parts[i].k, near + 0.12); }
  box(0.88, 1.02, -0.56, -0.36, 0.44, 0.54, C.BLK, 0.02);                   // pakoputki oikealla
  beam([0.5, 0, 0.92], [0.28, 0, 1.12], 0.045, 0.05, C.BLK); box(0.14, 0.34, -0.2, 0.2, 1.1, 1.15, C.BLK, 0.3);   // ohjauspylväs ja ratti
  box(-0.62, -0.12, -0.25, 0.25, 0.78, 0.9, COL.DK2, 0.12); box(-0.72, -0.6, -0.25, 0.25, 0.86, 1.22, COL.DK2, 0.12);   // istuin
  if (active !== M) { PJ[1] = 0; return; }                          // kuljettaja näkyy vain ajettavassa koneessa
  // kuljettaja: harmaanbeige huppari, ruskeanharmaat housut, sininen lippalakki, parta
  const k0 = 0.3;
  for (const sg of [1, -1]) {
    box(-0.5, 0.12, ...sv(0.08, 0.27, sg), 0.9, 1.08, C.PANT, k0 - 0.04); box(0.0, 0.19, ...sv(0.14, 0.33, sg), 0.5, 1.06, C.PANT, k0); box(0.0, 0.34, ...sv(0.14, 0.33, sg), 0.4, 0.51, C.SHOE, k0);
    const i0 = parts.length;
    const t = sg < 0 ? smooth01(M.arm || 0) : 0, mx = (a, b) => a + (b - a) * t; let eu = mx(-0.16, -0.06), ez = mx(1.205, 1.1), hu = mx(0.185, 0.4), hz = mx(1.185, 1.03);      // t = 1: käsi ratin alla töötin napilla
    const [du, dz] = wheelHand(M, sg).map(q => q * (1 - t)); eu += du * 0.5; ez += dz * 0.5; hu += du; hz += dz;
    beam([-0.42, sg * 0.31, 1.5], [eu + 0.02, sg * 0.34, ez], 0.08, 0.09, C.HOOD); beam([eu - 0.02, sg * 0.34, ez], [hu - 0.045, sg * 0.3, hz - 0.015], 0.07, 0.08, C.HOOD);
    for (let i = i0; i < parts.length; i++) parts[i].k += k0 + 0.1;
    box(hu - 0.055, hu + 0.055, ...sv(0.13, 0.25, sg), hz - 0.055, hz + 0.055, C.SKIN, k0 + 0.14 + Math.max(0, -du) * 1.6);
  }
  box(-0.6, -0.28, -0.26, 0.26, 1.04, 1.58, C.HOOD, k0); box(-0.605, -0.275, -0.265, 0.265, 1.02, 1.08, C.HOOD2, k0 + 0.1);   // huppari ja resori
  box(-0.66, -0.5, -0.2, 0.2, 1.46, 1.64, C.HOOD2, k0 + 0.04);             // huppu niskassa
  const kh = k0 + 0.08;
  box(-0.55, -0.27, -0.135, 0.135, 1.6, 1.88, C.SKIN, kh); box(-0.42, -0.255, -0.14, 0.14, 1.6, 1.7, C.BEARD, kh + 0.04);
  for (const sg of [1, -1]) box(-0.56, -0.44, ...sv(0.125, 0.145, sg), 1.74, 1.86, C.BEARD, kh + 0.02); box(-0.565, -0.52, -0.13, 0.13, 1.7, 1.86, C.BEARD, kh + 0.01);
  // lippalakki: pyöristyvä kupu kahdessa kerroksessa, vaaleampi etupaneeli, nappi ja pitkä tummempi lippa
  box(-0.58, -0.25, -0.16, 0.16, 1.85, 1.96, C.CAP, kh + 0.03); box(-0.54, -0.29, -0.125, 0.125, 1.96, 2.04, C.CAP, kh + 0.05); box(-0.44, -0.39, -0.025, 0.025, 2.04, 2.065, C.CAP2, kh + 0.07);
  box(-0.26, -0.235, -0.09, 0.09, 1.89, 1.98, C.CAPF, kh + 0.05); box(-0.27, 0.02, -0.135, 0.135, 1.835, 1.87, C.CAP2, kh + 0.06);
  PJ[1] = 0;
}

/* ---- terassi: valkoinen penkki seinän vieressä, pöytä ja kaksi tuolia eteläpäässä, kukkaruukkuja portailla ---- */
{
  const ya = gY(510) + 0.05, yb = gY(527), sa = gX(160), sb = gX(176), xs = gX(203), zt = 0.505, WH = [246, 246, 242], BR = [122, 66, 44], BR2 = [98, 52, 36], POT = [192, 100, 62], POT2 = [166, 82, 50];
  let kg = 0, kn = 0; const at = k => { kg = k; kn = 0; }, b = (x0, x1, y0, y1, z0, z1, col) => wbox(x0, y0, zt + z0, x1, y1, zt + z1, col, kg + 0.002 * kn++, 1.4, 's');
  const bloom = (x, y, z, s, sc) => BLOOMS.push({ x, y, z, s, sc, k: kg + 0.002 * kn++ });
  const pot = (x, y, z, r, h, s, sc) => { b(x - r * 0.8, x + r * 0.8, y - r * 0.8, y + r * 0.8, z, z + h * 0.7, POT2); b(x - r, x + r, y - r, y + r, z + h * 0.66, z + h, POT); bloom(x, y, zt + z + h - 0.04, s, sc); };
  // penkki: koristeellinen valkoinen metallipenkki oven eteläpuolella
  { const x0 = 77.75, x1 = 79.75, y0 = ya + 0.1, y1 = y0 + 0.62, n = 10; at(x1 + yb + 0.3);
    const px = i => x0 + 0.06 + (x1 - x0 - 0.12) * i / n, hump = i => 0.98 + 0.26 * Math.sin(Math.PI * i / n);
    MPARTS.push({ on: 's', k: kg + 0.002 * kn++, wp: true, c: [79, y0, 1.2], rad: 2, polys: Array.from({ length: n }, (_, i) => pw([[px(i), y0 + 0.05, zt + 0.5], [px(i + 1), y0 + 0.05, zt + 0.5], [px(i + 1), y0 + 0.05, zt + hump(i + 1)], [px(i), y0 + 0.05, zt + hump(i)]], 'rgb(226,206,202)')) });   // verkkoselkä
    for (let i = 0; i <= n; i++) b(px(i) - 0.02, px(i) + 0.02, y0 + 0.03, y0 + 0.08, 0.46, hump(i), WH);
    for (let i = 0; i < n; i++) b(px(i), px(i + 1), y0 + 0.02, y0 + 0.1, (hump(i) + hump(i + 1)) / 2 - 0.02, (hump(i) + hump(i + 1)) / 2 + 0.06, WH);
    b(x0, x0 + 0.07, y0, y0 + 0.07, 0, 0.9, WH); b(x1 - 0.07, x1, y0, y0 + 0.07, 0, 0.9, WH);
    b(x0, x1, y0, y1, 0.4, 0.47, WH);
    for (const x of [x0, x1 - 0.07]) { b(x, x + 0.07, y1 - 0.07, y1, 0, 0.72, WH); b(x, x + 0.07, y0, y1 + 0.03, 0.7, 0.77, WH); } }
  // ruskea pöytä ja kaksi tuolia eteläpäässä
  const tx = xs - 1.05, ty = ya + 1.95;
  {                                                             // avaimet: laudan viipaleen (0,97 yks.) jälkeen, etukaiteen eteen jäävien pienojen alle
    const chair = (x, y, dx) => {                               // dx: istuu kohti +x:ää, muuten kohti +y:tä; korkea säleselkä
      const w = 0.3; for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b(x + a * (w - 0.05) - 0.04, x + a * (w - 0.05) + 0.04, y + c * (w - 0.05) - 0.04, y + c * (w - 0.05) + 0.04, 0, 0.42, BR2);
      for (let i = 0; i < 5; i++) { const t = -w + 0.06 + i * (2 * w - 0.12) / 4; if (dx) b(x - w - 0.03, x - w + 0.04, y + t - 0.045, y + t + 0.045, 0.42, 1.25, BR); else b(x + t - 0.045, x + t + 0.045, y - w - 0.03, y - w + 0.04, 0.42, 1.25, BR); }
      if (dx) b(x - w - 0.04, x - w + 0.05, y - w, y + w, 1.2, 1.3, BR); else b(x - w, x + w, y - w - 0.04, y - w + 0.05, 1.2, 1.3, BR);
      b(x - w, x + w, y - w, y + w, 0.42, 0.49, BR); };
    at(tx - 0.5 + yb); chair(tx - 1.1, ty + 0.05, true); at(tx + 0.38 + yb); chair(tx + 0.05, ty - 1.05, false); at(tx + 0.42 + yb);
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b(tx + a * 0.38 - 0.05, tx + a * 0.38 + 0.05, ty + c * 0.38 - 0.05, ty + c * 0.38 + 0.05, 0, 0.7, BR2);
    for (let i = 0; i < 5; i++) b(tx - 0.5 + i * 0.2, tx - 0.31 + i * 0.2, ty - 0.5, ty + 0.5, 0.7, 0.77, i & 1 ? [168, 108, 72] : [154, 96, 64]);
    pot(tx, ty, 0.77, 0.11, 0.17, 3, 0.9); }
  // ruukut portaiden reunoilla, keskellä jää kulkutila
  const ks = (sa + sb) / 2 + yb;
  for (const [st, zz] of [[0, -0.17], [1, -0.34], [2, -0.5]]) {
    at(ks + 0.5 * st + 0.36);
    pot(sa + 0.32, yb + 0.5 * st + 0.25, zz, [0.18, 0.23, 0.2][st], [0.3, 0.38, 0.32][st], [2, 4, 0][st], [1.2, 1.6, 1.3][st]);
    at(sb + yb + 0.5 + 0.5 * st); pot(sb - 0.32, yb + 0.5 * st + 0.25, zz, [0.2, 0.18, 0.24][st], [0.32, 0.3, 0.4][st], [0, 2, 3][st], [1.3, 1.2, 1.6][st]);
  }
}

/* ---- tervapääskyt: pesä Puojin katon reunan alla; parvi lähtee, kiertelee pihan yllä ja palaa. Lentävät kattojen yläpuolella eivätkä vaikuta koneisiin ---- */
const SWIFTS = Array.from({ length: 7 }, (_, i) => ({ i, st: 'home', t: 0, x: 0, y: 0, z: 0, h: 0, roll: 0, fl: 0, flT: 0, tx: 0, ty: 0, tz: 9, trips: 0 }));
const swiftHome = i => [gX(134) + 0.22, gY(576.5 + i * 7.2), HB[6].e - 0.25];                          // eteläräystäs, joka näkyy kameraan
function swiftReset() { SWIFTS.forEach((b, i) => { [b.x, b.y, b.z] = swiftHome(i); Object.assign(b, { st: 'home', t: 2 + i * 0.45, h: 0, roll: 0, trips: 0 }); }); }
function swiftAim(b) {                                         // seuraava kaarron kohta: usein ajettavan koneen lähellä, jotta linnut näkyvät, muuten pihan yllä
  const near = Math.random() < 0.6, a = Math.random() * 6.283, r = near ? 5 + Math.random() * 8 : 8 + Math.random() * 22, c = near ? active : { x: 58, y: 60 };
  b.tx = Math.max(12, Math.min(108, c.x + Math.cos(a) * r)); b.ty = Math.max(10, Math.min(110, c.y + Math.sin(a) * r)); b.tz = 8.6 + Math.random() * 3.4; b.aimT = 4;
}
function swiftStep(dt) {
  swiftSndStep(dt);
  for (const b of SWIFTS) {
    b.t -= dt; const H = swiftHome(b.i);
    if (b.st === 'home') { if (b.t <= 0) { b.st = 'out'; b.t = 22 + Math.random() * 14; b.h = (Math.random() - 0.5) * 1.2; swiftAim(b); b.tz = 9.5; } continue; }
    if (b.st === 'out' && b.t <= 0) b.st = 'back';
    const back = b.st === 'back';
    if (back) { b.tx = H[0] + 3; b.ty = H[1]; b.tz = 8.6; if (Math.hypot(b.tx - b.x, b.ty - b.y) < 4) b.st = 'land'; }
    if (b.st === 'land') {                                     // viimeinen liuku suoraan räystään alle
      const dx = H[0] - b.x, dy = H[1] - b.y, dz = H[2] - b.z, d = Math.hypot(dx, dy, dz), m = Math.min(d, (2.2 + d) * dt);
      if (d < 0.12) { [b.x, b.y, b.z] = H; b.st = 'home'; b.t = 4 + Math.random() * 7; b.trips++; continue; }
      b.x += dx / d * m; b.y += dy / d * m; b.z += dz / d * m; b.h += wrapA(Math.atan2(dy, dx) - b.h) * Math.min(1, 6 * dt); b.roll *= 1 - 4 * dt; b.fl += 34 * dt; b.flT = 1; continue;
    }
    b.aimT -= dt; if (!back && (Math.hypot(b.tx - b.x, b.ty - b.y) < 3 || b.aimT <= 0)) swiftAim(b);
    const e = wrapA(Math.atan2(b.ty - b.y, b.tx - b.x) - b.h), w = Math.max(-2.3, Math.min(2.3, e * 2.6)), v = back ? 5.5 : 7.4;
    b.h = wrapA(b.h + w * dt); b.roll += (-w * 0.4 - b.roll) * Math.min(1, 5 * dt);
    b.x += Math.cos(b.h) * v * dt; b.y += Math.sin(b.h) * v * dt; b.z += Math.max(-2.2, Math.min(3.2, (b.tz - b.z) * 1.4)) * dt;
    b.flT -= dt; if (b.flT < -0.9 - (b.i % 3) * 0.25) b.flT = 0.5 + Math.random() * 0.6;          // nopeita siiveniskuja ja liitoa vuorotellen
    if (b.flT > 0) b.fl += 34 * dt;
  }
}
/* kirkuna lentäessä: viisi leikettä, satunnainen korkeus; hiljaisempi kaukana, tulee linnun puolelta. Pidetään taustaäänenä */
const SWSND = { n: 0, t: 2.5, last: 0, MAX: 0.2 };
function swiftCry(b) {
  const d = Math.hypot(b.x - active.x, b.y - active.y), vol = SWSND.MAX * Math.max(0, 1 - d / 38) ** 1.5; if (vol < 0.012) return false;
  let k = 1 + Math.floor(Math.random() * 4); if (k >= SWSND.last) k++; SWSND.last = k; SWSND.n++;          // ei samaa leikettä kahdesti peräkkäin
  if (!AC || !TB['paasky' + k]) return true;
  const t = AC.currentTime, s = AC.createBufferSource(), g = AC.createGain(); s.buffer = TB['paasky' + k]; s.playbackRate.value = 0.93 + Math.random() * 0.14; g.gain.value = vol;
  let e = s.connect(g); if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, ((b.y - active.y) - (b.x - active.x)) / 24)); e = e.connect(p); }
  e.connect(master); s.start(t); return true;
}
function swiftSndStep(dt) {
  SWSND.t -= dt; if (SWSND.t > 0) return;
  const out = SWIFTS.filter(b => b.st !== 'home').sort((p, q) => Math.hypot(p.x - active.x, p.y - active.y) - Math.hypot(q.x - active.x, q.y - active.y));
  SWSND.t = out.length && swiftCry(out[Math.floor(Math.random() * Math.min(3, out.length))]) ? 3 + Math.random() * 6 : 1;      // lähimmistä linnuista joku
}
function drawSwifts() {
  const S = 0.58;
  for (const b of SWIFTS) {
    if (b.st === 'home') continue; const q = P([b.x, b.y, b.z]); if (q[0] < -40 || q[0] > IW + 40 || q[1] < -40 || q[1] > IH + 40) continue;
    const c = Math.cos(b.h), s = Math.sin(b.h), f = b.flT > 0 ? Math.sin(b.fl) * 0.55 + 0.1 : 0.16;
    const W = (u, v) => { u *= S; v *= S; const z = Math.abs(v) * f + v * Math.sin(b.roll), k = v * Math.cos(b.roll); return P([b.x + u * c - k * s, b.y + u * s + k * c, b.z + z]); };
    const poly = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); pts.forEach(([u, v], i) => { const p = W(u, v); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.closePath(); ctx.fill(); };
    for (const g of [1, -1]) {                                 // sirppimäiset siivet: tumma etureuna, ruskeampi takareuna
      poly([[0.26, 0.08 * g], [0.3, 0.5 * g], [0.02, 1.02 * g], [-0.5, 1.45 * g], [-0.2, 0.92 * g], [-0.02, 0.45 * g], [-0.1, 0.08 * g]], '#31261f');
      poly([[0.06, 0.12 * g], [0.1, 0.5 * g], [-0.12, 0.94 * g], [-0.2, 0.92 * g], [-0.02, 0.45 * g], [-0.1, 0.08 * g]], '#5c463a');
    }
    poly([[0.78, 0], [0.66, 0.16], [0.4, 0.27], [0.05, 0.31], [-0.35, 0.21], [-0.62, 0.15], [-1.05, 0.3], [-0.74, 0], [-1.05, -0.3], [-0.62, -0.15], [-0.35, -0.21], [0.05, -0.31], [0.4, -0.27], [0.66, -0.16]], '#241b17');     // vartalo ja haarapyrstö
    const t = W(0.58, 0); ctx.fillStyle = '#a89686'; ctx.fillRect(t[0], t[1], 1, 1);                  // vaalea kurkku
  }
}
function drawSwiftShadows() {
  ctx.fillStyle = 'rgba(20,40,34,0.22)';
  for (const b of SWIFTS) { if (b.st === 'home' || b.z < 6) continue; const x = b.x - 0.16 * b.z, y = b.y + 0.45 * b.z; if (inBld(x, y)) continue; const q = P([x, y, 0]); ctx.beginPath(); ctx.ellipse(q[0], q[1], 7, 2.5, 0, 0, 6.283); ctx.fill(); }
}

/* ---- perhosia ja pieniä hyönteisiä ajettavan koneen ympärillä: pelkkää eloa, eivät vaikuta mihinkään ---- */
const BFLY = [['#ffe45c', '#d9b52e'], ['#ffffff', '#c9d2dc'], ['#ff9440', '#5a3020'], ['#8fc0ff', '#4f7fd0']].map(([a, b]) => [
  pix(['aa...aa', 'aabdbaa', '.abdba.', '.ba.ab.'], { a, b, d: '#3a2c26' }), pix(['..aa.', '.aab.', '.dab.', '..d..'], { a, b, d: '#3a2c26' })]);      // siivet auki / ylhäällä
const BUG = [pix(['d'], { d: '#2a2420' }), pix(['wd'], { d: '#2a2420', w: '#dfe8ee' }), pix(['yd'], { d: '#3a2a18', y: '#f0bc2c' })];
const INSECTS = Array.from({ length: 24 }, (_, i) => ({ b: i < 9, c: i % (i < 9 ? 4 : 3), x: 0, y: 0, z: 1, h: 0, t: 0, st: 'fly', f: i * 1.7, cx: 0, cy: 0 }));
/* hyönteiset pysyvät ulkona: rakennusten ympärillä on väli, joka on leveämpi katsojan puolella (x1, y1), koska siellä ilmassa oleva hyönteinen näyttäisi muuten olevan oviaukon sisällä; e = lisäväli */
const insectFree = (x, y, e) => { for (const f of footU) if (x > f[0] - 0.4 - e && x < f[2] + 1.5 + e && y > f[1] - 0.4 - e && y < f[3] + 1.5 + e) return false; return true; };
function insectPlace(o, first) {                               // uusi hyönteinen ilmestyy ruudun ulkopuolelle ja lentelee kuvaan (kentän alussa minne vain ulos)
  let ok = false;
  for (let k = 0; k < 30 && !ok; k++) {
    const a = Math.random() * 6.283, r = first ? 2 + Math.random() * 14 : 12 + Math.random() * 10; o.x = active.x + Math.cos(a) * r; o.y = active.y + Math.sin(a) * r;
    const q = P([o.x, o.y, 1]); ok = insectFree(o.x, o.y, 0.8) && (first || q[0] < -5 || q[0] > IW + 5 || q[1] < -5 || q[1] > IH + 5);
  }
  if (!ok) { o.st = 'wait'; o.x = active.x; o.y = active.y; return; }      // ei vapaata paikkaa: ei näy, yritetään uudelleen seuraavassa kehyksessä
  o.h = Math.atan2(active.y - o.y, active.x - o.x) + (Math.random() - 0.5) * 1.6; o.cx = o.x; o.cy = o.y; o.z = 0.5 + Math.random(); o.st = 'fly'; o.t = 2 + Math.random() * 6;
}
function insectReset() { for (const o of INSECTS) o.st = 'new'; }
function insectStep(dt) {
  for (const o of INSECTS) {
    if (o.st === 'new') { insectPlace(o, true); continue; }
    if (o.st === 'wait') { insectPlace(o, false); continue; }
    const dx = o.x - active.x, dy = o.y - active.y, d = Math.hypot(dx, dy); if (d > 24) { insectPlace(o, false); continue; }
    o.t -= dt; const scare = d < 2.4;
    if (o.b) {
      if (o.st === 'sit') { o.f += 3 * dt; if (scare || o.t <= 0) { o.st = 'fly'; o.t = 4 + Math.random() * 7; } continue; }                 // lepää ruohikossa
      o.f += 17 * dt; o.h += (Math.random() - 0.5) * 9 * dt; if (scare) o.h += wrapA(Math.atan2(dy, dx) - o.h) * Math.min(1, 6 * dt);
      const v = (scare ? 3.2 : 1.15) * dt, nx = o.x + Math.cos(o.h) * v, ny = o.y + Math.sin(o.h) * v;
      if (!insectFree(nx, ny, 0)) o.h += Math.PI * 0.6; else { o.x = nx; o.y = ny; }
      const land = o.t <= 0, tz = land ? 0.12 : 0.95 + 0.4 * Math.sin(o.f * 0.21) + 0.12 * Math.sin(o.f); o.z += (tz - o.z) * Math.min(1, 3 * dt);
      if (land && o.z < 0.2) { if (o.x < riverEdge(o.y) - 0.3) { o.st = 'sit'; o.t = 1.5 + Math.random() * 4; } else o.t = 3; }
    } else {                                                   // kärpäset ja mehiläiset: nopeaa pyörimistä hitaasti ajelehtivan pisteen ympärillä
      o.f += dt; if (o.t <= 0) { o.h = Math.random() * 6.283; o.t = 1 + Math.random() * 3; }
      const nx = o.cx + Math.cos(o.h) * 0.8 * dt, ny = o.cy + Math.sin(o.h) * 0.8 * dt; if (!insectFree(nx, ny, 0.7)) o.h += 2; else { o.cx = nx; o.cy = ny; }
      o.x = o.cx + 0.5 * Math.sin(o.f * 3.1 + o.c) + 0.18 * Math.sin(o.f * 11.3); o.y = o.cy + 0.5 * Math.cos(o.f * 2.3) + 0.18 * Math.cos(o.f * 9.1 + o.c); o.z = 0.9 + 0.4 * Math.sin(o.f * 2.7 + o.c) + 0.12 * Math.sin(o.f * 13);
    }
  }
}
/* rakennuksen takana oleva hyönteinen jää seinän taakse: kuljetaan pisteestä katsojaa kohti ja katsotaan, osuuko seinään (takaseinät piirretään ennen muita osia, joten syvyysjärjestys ei riitä) */
function behindHouse(x, y, z) {
  for (const b of HB) {
    const tx = b.x0 - x, ty = b.y0 - y, t0 = Math.max(tx, ty, 0), t1 = Math.min(b.x1 - x, b.y1 - y); if (t1 <= t0) continue;
    const zt = z + t0 * TH / ZH; if (zt < wallTop(b, tx > ty ? 'x' : 'y', tx > ty ? y + t0 : x + t0) + 0.25) return true;
  }
  return false;
}
function insectParts(parts) {
  for (const o of INSECTS) {
    if (o.st === 'new' || o.st === 'wait' || behindHouse(o.x, o.y, o.z)) continue; const q = P([o.x, o.y, o.z]); if (q[0] < -8 || q[0] > IW + 8 || q[1] < -8 || q[1] > IH + 8) continue;
    const spr = o.b ? BFLY[o.c][Math.sin(o.f) > -0.1 ? 0 : 1] : BUG[o.c]; parts.push({ k: o.x + o.y + 0.8 * o.z + 0.3, deco: { p: [o.x, o.y], z: o.z, spr, ax: spr.width >> 1, ay: spr.height >> 1, sc: 1 } });
  }
}
