
/* ================= LUMEN SYVYYSKENTTÄ (Mikkolan talvi) =================
   Yksi totuus: snH = lumen syvyys pikseliä kohti (lumikerroksen tarkkuus). Kuva (topC, banksC), ajovastus, pito (snowAt), lingon ja levyn lumimäärä lasketaan siitä.
   Kesä ei käytä tätä: ruoho, leikkuujälki ja multa ovat entisellään (p6.js, psummer.js). */
const SNW = { DEEP: 48, ROAD: 41, LOOSE: 20, PACK: 12, BARE: 10, CAP: 160, STEP: 16, SLOPE: 24, LUMP: 146, BIG: 440, KEEP: 1.35, GRAIN: 13 };     // syvyydet; KEEP = heitetty lumi on kuohkeampaa kuin koskematon; STEP = syvyys / yksi kuvapikseli; LUMP/BIG = yhden heitetyn paakun / kauhallisen osan lumimäärä
const LK = { VOID: 128, ROAD: 64, BLD: 32 };                       // snB: alaosa = pinnan sävy (0-5), ylhäällä: ei lunta, tie, rakennus
let snH = null, snB = null, snK = null, snDirty = null, snDN = 0, bkN = null, bkF = null, bkS = null, snShade = null;     // snK: 0 irtolumi, 1 polanne (aurattu), 2 renkaan painama; + sävy << 2
const TLW = 32, TLH = 16, TNX = Math.ceil(SCW / TLW), TNY = Math.ceil(SCH / TLH), BKH = 4, BNY = Math.ceil(SCH / BKH);
const SN_BASE = [SN1, SN2, SN3, SND, SNL], SN_FACE = [178, 192, 214], SN_BFACE = [209, 216, 226], SN_LIT = [255, 251, 240], SN_SH = [219, 223, 228], SN_SH2 = [200, 208, 220], SUNSH = [34, 82, 172];
const PACKC = [[190, 209, 232], [182, 203, 229], [197, 214, 235], [186, 206, 230], [177, 199, 227], [193, 211, 233], [184, 204, 229], [160, 184, 217]];     // polanteen juovat, viimeinen = renkaan painama

function snowLayerInit(under) {
  const N = SCW * SCH;
  snH = new Uint8Array(N); snB = new Uint8Array(N); snK = new Uint8Array(N); snDirty = new Uint8Array(TNX * TNY); bkN = new Uint16Array(TNX * BNY); bkF = new Uint8Array(TNX * BNY); bkS = new Uint16Array(TNX * BNY); snShade = null;
  const G = under.data;
  for (let py = 0, i = 0; py < SCH; py++) for (let px = 0; px < SCW; px++, i++) {
    const a = (px + 0.5 - SOX) / (TW * SRS / 2), b = (py + 0.5) / (TH * SRS / 2), x = (b - a) / 2, y = (a + b) / 2, o = i * 4;
    if (x < 0 || y < 0 || x >= MS || y >= MSY) { snB[i] = LK.VOID; continue; }
    const n = hh(px, py), c = mikGround(x, y, n); G[o] = c[0]; G[o + 1] = c[1]; G[o + 2] = c[2]; G[o + 3] = 255;
    if (inBld(x, y)) { snB[i] = LK.VOID | LK.BLD; continue; }
    if (x > riverEdge(y)) { snB[i] = LK.VOID; continue; }
    const pch = hh(Math.floor(x * 1.5) + 555, Math.floor(y * 1.5) + 77);
    const jx = (hh((px >> 3) + 71, (py >> 2) + 19) - 0.5) * 0.9 + (hh((px >> 1) + 9, py + 41) - 0.5) * 0.9, jy = (hh((px >> 3) + 23, (py >> 2) + 67) - 0.5) * 0.9 + (hh((px >> 1) + 57, py + 11) - 0.5) * 0.9;      // tien reuna hajoaa hankeen laikkuina ja rakeina, ei viivana
    const road = x > 2 && x < MS - 2 && y > 2 && y < MSY && mikRoad(mwx(y + jy), mwy(x + jx)) > 0.5;
    snB[i] = (n < 0.06 ? 3 : n > 0.955 ? 4 : pch < 0.33 ? 0 : pch < 0.66 ? 1 : 2) | (road ? LK.ROAD : 0);
  }
  for (const t of TREES) { const [px, py] = gpr(t.x, t.y); for (let r = Math.floor((py - 3) / BKH); r <= (py + 6) / BKH; r++) for (const d of [-3, 3]) { const k = r * TNX + Math.floor((px + d) / TLW); if (k >= 0 && k < bkF.length) bkF[k] = 2; } }     // puun tyvi: edessä oleva penkka peittää sen
  for (const t of BUSHES) { const [px, py] = gpr(t.x, t.y); for (let r = Math.floor((py - 6) / BKH); r <= (py + 8) / BKH; r++) for (const d of [-14, 0, 14]) { const k = r * TNX + Math.floor((px + d) / TLW); if (k >= 0 && k < bkF.length) bkF[k] = 2; } }      // samoin marjapensaat
  snowFresh();
}
function snowFresh() {                                             // koskematon lumi: piha syvä, tie ohuempi
  for (let i = 0; i < snH.length; i++) { const b = snB[i]; snH[i] = b & LK.VOID ? 0 : b & LK.ROAD ? SNW.ROAD : SNW.DEEP; snK[i] = 0; }
  for (let ty = 0; ty < TNY; ty++) for (let tx = 0; tx < TNX; tx++) snowTile(tx, ty);
  snDirty.fill(0); snDN = 0; WS.length = 0;
}
function snowMark(x0, y0, x1, y1) {                                // muuttunut alue: ruudut lasketaan uudelleen kerran kehyksessä
  const a = Math.max(0, (x0 - 2) >> 5), b = Math.min(TNX - 1, (x1 + 8) >> 5), c = Math.max(0, (y0 - 8) >> 4), d = Math.min(TNY - 1, (y1 + 4) >> 4);
  for (let ty = c; ty <= d; ty++) for (let tx = a; tx <= b; tx++) { const k = ty * TNX + tx; if (!snDirty[k]) { snDirty[k] = 1; snDN++; } }
}
let bkCh = false;                                                  // muuttuiko penkkakuva: tasaisessa hangessa sitä ei tarvitse lähettää uudelleen
function snowFlush() {
  if (!snDN) return; bkCh = false;
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let ty = 0; ty < TNY; ty++) for (let tx = 0; tx < TNX; tx++) if (snDirty[ty * TNX + tx]) { snDirty[ty * TNX + tx] = 0; snowTile(tx, ty); x0 = Math.min(x0, tx); x1 = Math.max(x1, tx); y0 = Math.min(y0, ty); y1 = Math.max(y1, ty); }
  snDN = 0;
  x0 *= TLW; y0 *= TLH; const w = Math.min(SCW, (x1 + 1) * TLW) - x0, h = Math.min(SCH, (y1 + 1) * TLH) - y0;
  for (const [cv2, g, d] of bkCh ? [[topC, topX, snowTop], [banksC, bctx, snowSide]] : [[topC, topX, snowTop]])
    if (!(ctx.glRaw && !/[?&]glraw=0\b/.test(location.search) && ctx.glRaw(cv2, d.data, SCW, x0, y0, w, h))) { g.putImageData(d, 0, 0, x0, y0, w, h); glDirty(cv2, x0, y0, w, h); }
}
/* Yhden ruudun kuva: sarake kerrallaan edestä taakse. Syvä lumi on tasossa 0, matalampi pinta painuu alas ja penkka nousee ylös, väliin jää lumen leikkauspinta.
   T = maan kuva, S = vain koholla olevat pikselit (penkat), jotka piirretään myös koneiden ja seinien eteen. */
const snTop = [0, 0, 0], ROADC = [158, 126, 90], ROADS = [232, 226, 214], ROADV = 0.17;      // tien hiekka ja sen päälle jäävä lumi; ROADV = kuinka paljon hiekka kuultaa auraamattoman lumen läpi (0,30 oli liikaa, 0 ei erotu)
/* reunan leikkauspinta: epätasaisia paakkuja kermanvaaleasta haaleaan siniharmaaseen, ei yhtenäistä viivaa */
const SN_EDGE = [[240, 238, 231], [231, 231, 229], [220, 224, 228], [207, 214, 223]];
const edgeTone = (px, y) => { const a = hh((px >> 2) + 91, (y >> 1) + 13), n = hh(px + 5, y + 9); return SN_EDGE[Math.min(3, Math.floor(a * 3 + n * 1.2))]; };
const snowDrop = (h, kind) => { const d = Math.round((SNW.DEEP - h) / SNW.STEP); return kind === 1 && d > 2 ? 2 : d; };      // pinnan korkeus kuvassa (pikseliä alas); polanne on aina samassa tasossa, kuluneenakin
function snowColor(i, px, py, h) {
  const b = snB[i], k = snK[i], kind = k & 3, road = b & LK.ROAD, n = hh(px, py), G = groundD.data, o = i * 4; let c;
  if (kind === 1 && road) {                                        // aurattu tie: ruskea sora, johon jää vaaleita lumilaikkuja (ei sinistä jäätä)
    const a = hh((px >> 3) + 31, (py >> 2) + 7) * 0.4 + hh((px >> 1) + 3, py + 7) * 0.6, w = a > 0.7 ? 0.62 : a > 0.56 ? 0.34 : 0.1, t = k >> 2 === 7 ? 0.9 : 0.96 + 0.02 * ((k >> 2) % 4);      // w = lunta soran päällä, t = levyn juovat
    for (let q = 0; q < 3; q++) { const g = (G[o + q] * 0.45 + ROADC[q] * 0.55) * t; snTop[q] = g + (ROADS[q] - g) * w; }
  } else if (kind === 1) {
    const bare = h < SNW.PACK && hh((px >> 1) + 5, py + 3) < (SNW.PACK - h) * 0.035, m = n < 0.07 ? 0.95 : n > 0.95 ? 1.05 : 1;     // pihalla nurmi paljastuu vasta kun samasta kohdasta ajetaan monta kertaa
    c = PACKC[k >> 2]; for (let q = 0; q < 3; q++) snTop[q] = bare ? G[o + q] * 0.5 + c[q] * 0.5 : c[q] * m;
  } else {
    c = SN_BASE[b & 7]; snTop[0] = c[0]; snTop[1] = c[1]; snTop[2] = c[2];
    if (road && h <= SNW.ROAD) { const a = hh((px >> 2) + 13, (py >> 1) + 5) * 0.5 + n * 0.5, s = kind === 2 ? 0.5 : ROADV * (a < 0.22 ? 1.9 : a < 0.45 ? 1.35 : 0.9); for (let q = 0; q < 3; q++) snTop[q] += (ROADC[q] - snTop[q]) * s; }      // ohut lumi tiellä: hiekka kuultaa läpi
    else if (kind === 2) { snTop[0] = snTop[0] * 0.5 + 72; snTop[1] = snTop[1] * 0.5 + 84; snTop[2] = snTop[2] * 0.5 + 106; }
  }
  const H = (j, w) => j < 0 || j >= snH.length || snB[j] & LK.VOID ? w : snH[j];
  const l = H(i - 1, h) + H(i - 2, h) + H(i - 2 + SCW, h) + H(i - 2 - SCW, h), r = H(i + 1, h) + H(i + 2, h) + H(i + 2 + SCW, h) + H(i + 2 - SCW, h), u = H(i - SCW, h) + H(i - 2 * SCW, h), d = H(i + SCW, h) + H(i + 2 * SCW, h);
  if (kind === 1 && Math.max(snH[i - 3] || 0, snH[i + 3] || 0, snH[i - 2 * SCW] || 0, snH[i + 2 * SCW] || 0) > SNW.LOOSE && hh((px >> 1) + 83, py + 29) < 0.38) {      // palteesta varissut lumi rikkoo polanteen reunaviivan
    const e = SN_EDGE[(n * 3) | 0]; for (let q = 0; q < 3; q++) snTop[q] += (e[q] - snTop[q]) * 0.75;
  }
  const bank = kind === 0 && h > SNW.DEEP + 6;
  if (bank) { const f = Math.min(0.75, (h - SNW.DEEP) / 50); for (let q = 0; q < 3; q++) snTop[q] += (SN_LIT[q] - snTop[q]) * f; }      // tuore lumi on puhtaampaa kuin hanki
  const sl = (r - l) * 0.28 + (d - u) * 0.3 + (n - 0.5) * 7;       // valo ylhäältä vasemmalta (kuten rakennuksilla)
  if (sl > 13) { const f = sl > 30 ? 0.65 : 0.4; for (let q = 0; q < 3; q++) snTop[q] += (SN_LIT[q] - snTop[q]) * f; }
  else if (sl < -15) { const t = sl < -38 ? SN_SH2 : SN_SH, f = kind === 1 ? 0.35 : 0.8; for (let q = 0; q < 3; q++) snTop[q] += (t[q] - snTop[q]) * f; }
  if (Math.max(H(i - 2, h) - 22, H(i - 4, h) - 44, H(i - 7, h) - 74) > h) for (let q = 0; q < 3; q++) snTop[q] += (SUNSH[q] - snTop[q]) * (kind === 1 ? 0.07 : 0.1);      // penkan ja uran reunan oma varjo osuu oikealle
}
function snowTile(tx, ty) {
  const X0 = tx * TLW, X1 = Math.min(SCW, X0 + TLW), Y0 = ty * TLH, Y1 = Math.min(SCH, Y0 + TLH), T = snowTop.data, S = snowSide.data, k0 = ty * (TLH / BKH) * TNX + tx;
  for (let r = 0; r < TLH / BKH; r++) { const k = k0 + r * TNX; if (bkN[k]) bkCh = true; bkN[k] = 0; bkF[k] &= 2; bkS[k] = 0; }
  for (let px = X0; px < X1; px++) {
    let minY = Y1;
    for (let py = Math.min(SCH - 1, Y1 + 7); py >= Y0 - 3 && minY > Y0; py--) {
      const i = Math.max(0, py) * SCW + px, vd = snB[i] & LK.VOID, h = snH[i], top = py + (vd ? snB[i] & LK.BLD ? 0 : 3 : snowDrop(h, snK[i] & 3));
      if (top >= minY) continue;
      const up = !vd && h > SNW.DEEP + SNW.STEP / 2;
      let back = false; if (up) for (let d = 1; d <= 10 && !back; d++) back = (snB[i + d * SCW] & LK.BLD) > 0;      // penkka rakennuksen takana: jää seinän taakse, ei koskaan seinän eteen piirrettävään kuvaan (Esko 29.12.)
      if (!vd) snowColor(i, px, Math.max(0, py), h);
      for (let y = Math.max(Y0, top); y < minY; y++) {
        const o = (y * SCW + px) * 4;
        if (vd) { T[o + 3] = 0; S[o + 3] = 0; continue; }
        if (y === top) { T[o] = snTop[0]; T[o + 1] = snTop[1]; T[o + 2] = snTop[2]; }
        else { const f = up ? SN_BFACE : edgeTone(px, y), m = up ? 0.95 + 0.1 * hh(px + 5, y + 9) : 1 - 0.025 * (y - top - 1); T[o] = f[0] * m; T[o + 1] = f[1] * m; T[o + 2] = f[2] * m; }
        T[o + 3] = 255;
        if (up && !back) {
          const a = shadeAt(y * SCW + px), k = (y >> 2) * TNX + tx; bkN[k]++; bkCh = true; if (py > bkS[k]) bkS[k] = py; if (snB[y * SCW + px] & LK.BLD) bkF[k] |= 1;      // penkka seinän edessä
          for (let q = 0; q < 3; q++) S[o + q] = T[o + q] * (1 - a) + SUNSH[q] * a; S[o + 3] = 255;      // sama varjo kuin maalla
        } else S[o + 3] = 0;
      }
      minY = top;
    }
  }
}
function shadeAt(i) {                                              // rakennusten ja puiden paistettu varjo penkan kohdalla
  if (!snShade) { if (!shadC) return 0; const d = shadC.getContext('2d').getImageData(0, 0, SCW, SCH).data; snShade = new Uint8Array(SCW * SCH); for (let k = 0; k < snShade.length; k++) snShade[k] = d[k * 4 + 3]; }
  return snShade[i] / 255;
}

const EDG = { GAP: 0.5, TRK: 2.3, FWD: 1.1, BERM: 95 };                      // kannaksen leveys, matka jolta vanhat renkaanjäljet siistiytyvät (sivulle ja eteen: tiukassa kaarteessa sisärengas kulkee lähellä kääntökeskiötä), reunavallin lumimäärä
const snowPacked = (x, y) => { const [px, py] = gpr(x, y), i = Math.floor(py) * SCW + Math.floor(px); return i >= 0 && i < snK.length && (snK[i] & 3) === 1; };
/* mode 0: leikkaa lumen polanteeksi (tiellä sora esiin) ja palauttaa irronneen lumen määrän (osa jää epätasaiseksi reunavalliksi); uusi ura siistii vanhan jäljen vierestään (kapea kannas pois, renkaan ura umpeen); mode 1: rengas painaa lunta kasaan */
function snowPress(cx, cy, h, u0, u1, v0, v1, mode) {
  const M = mode ? 0 : EDG.TRK, U1 = mode ? u1 : u1 + EDG.FWD, c = Math.cos(h), s = Math.sin(h); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, vol = 0, hit = false;
  for (const [u, v] of [[u0, v0 - M], [U1, v0 - M], [U1, v1 + M], [u0, v1 + M]]) { const [px, py] = gpr(cx + u * c - v * s, cy + u * s + v * c); x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
  x0 = Math.max(1, Math.floor(x0) - 1); y0 = Math.max(1, Math.floor(y0) - 1); x1 = Math.min(SCW - 2, Math.ceil(x1) + 1); y1 = Math.min(SCH - 2, Math.ceil(y1) + 1);
  for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
    const i = py * SCW + px; if (snB[i] & LK.VOID) continue;
    const a = (px + 0.5 - SOX) / (TW * SRS / 2), b = (py + 0.5) / (TH * SRS / 2), dx = (b - a) / 2 - cx, dy = (a + b) / 2 - cy, u = dx * c + dy * s, v = -dx * s + dy * c;
    if (u < u0 || u > U1) continue;
    const nz = mode ? 0 : (hh(px >> 2, py >> 1) - 0.5) * 0.2 + (hh(px, py) - 0.5) * 0.08, H = snH[i], kind = snK[i] & 3;
    if (!mode && u < u0 + 0.35 * hh((px >> 2) + 5, (py >> 1) + 61) && kind !== 1) continue;      // uran alkupääkin on rosoinen
    if (u > u1 && v > v0 + nz && v < v1 + nz) continue;
    if (v < v0 + nz || v > v1 + nz) {
      if (mode || kind === 1) continue;
      const out = v < v0 + nz ? v0 + nz - v : v - v1 - nz, sg = v < v0 + nz ? -1 : 1;
      if (u <= u1 && out < EDG.GAP && snowPacked(dx + cx - s * sg * (EDG.GAP + 0.1 - out), dy + cy + c * sg * (EDG.GAP + 0.1 - out))) { /* kapea kannas vanhan uran vieressä: leikataan mukaan */ }
      else { const full = snB[i] & LK.ROAD ? SNW.ROAD : SNW.DEEP; if (kind === 2 || H < full) { snH[i] = Math.max(H, full); snK[i] = 0; hit = true; } continue; }      // renkaan jälki uuden uran vieressä peittyy
    }
    if (mode === 0) {
      if (!inPlot(dx + cx, dy + cy)) continue;
      const t = snB[i] & LK.ROAD ? SNW.BARE : SNW.PACK; if (H <= t && kind === 1) continue;
      vol += Math.max(0, H - t); snH[i] = Math.min(H, t); snK[i] = 1 | Math.floor(hh(Math.round(v * 7) + 40, 5) * 7) << 2; hit = true;      // juovat levyn suunnassa
    } else if (kind === 1 && H <= SNW.LOOSE) { if (Math.random() < 0.3 && H > 2) snH[i] = H - 1; snK[i] = 1 | 7 << 2; hit = true; }              // polanne kuluu hitaasti
    else { const lo = snB[i] & LK.ROAD ? 22 : 30; snH[i] = H > lo + 24 ? H - 24 : Math.max(SNW.LOOSE + 2, Math.min(lo, H - 1)); snK[i] = 2; hit = true; }                 // penkka painuu vähitellen, koskematon lumi urille
  }
  if (hit) snowMark(x0, y0, x1, y1);
  if (mode === 0 && vol > 60) for (const sg of [-1, 1]) {           // reunaan jää matala, katkonainen valli
    const e = sg < 0 ? v0 : v1, u = u0 + Math.random() * (u1 - u0), v = e + sg * (0.06 + Math.random() * Math.random() * 0.6), x = cx + u * c - v * s, y = cy + u * s + v * c, n = hh(Math.floor(x * 2.3) + 7, Math.floor(y * 2.3) + 3);
    if (n < 0.3 || snowDepth(x, y) <= SNW.LOOSE) continue;
    const m = Math.min(vol * 0.2, EDG.BERM * (n > 0.82 ? 2 : n)); vol -= m; snowAdd(x, y, m);
  }
  return vol;
}
function snowAdd(x, y, mass) {                                     // lunta putoaa maahan: rakeet vierivät alemmas, kunnes rinne on loiva -> penkka levenee ja nousee itsestään
  const [cx, cy] = gpr(x, y); let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let n = Math.max(1, Math.round(mass * SNW.KEEP / SNW.GRAIN)); n > 0; n--) {
    let px = Math.round(cx + (Math.random() + Math.random() - 1) * 4), py = Math.round(cy + (Math.random() + Math.random() - 1) * 2);
    if (px < 2 || py < 2 || px > SCW - 3 || py > SCH - 3) continue;
    let i = py * SCW + px; if (snB[i] & LK.VOID) continue;
    for (let k = 0; k < 14; k++) {
      let best = i, bh = snH[i] >= SNW.CAP ? 999 : snH[i] - SNW.SLOPE;
      for (const d of Math.random() < 0.5 ? [1, SCW, -1, -SCW] : [-1, -SCW, 1, SCW]) { const j = i + d; if (!(snB[j] & LK.VOID) && snH[j] < bh) { bh = snH[j]; best = j; } }
      if (best === i) break; i = best;
    }
    if (snH[i] >= SNW.CAP) continue;
    snH[i] = Math.min(SNW.CAP, snH[i] + SNW.GRAIN); if (snH[i] > SNW.LOOSE) snK[i] = 0;
    const qx = i % SCW, qy = (i - qx) / SCW; if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
  }
  if (x1 >= 0) snowMark(x0, y0, x1, y1);
}
function snowDepth(x, y) { const [px, py] = gpr(x, y), a = Math.floor(px), b = Math.floor(py); return a < 0 || b < 0 || a >= SCW || b >= SCH ? 0 : snH[b * SCW + a]; }
function snowDrag(m, dt) {                                         // syvä lumi ja penkat hidastavat hieman, polanne ei; kone ei koskaan jää kiinni
  if (summer || !snH) return 1;
  const c = Math.cos(m.h), s = Math.sin(m.h); let d = 0;
  for (const [u, v] of m.wheels) d += snowDepth(m.x + u * c - v * s, m.y + u * s + v * c);
  m.dep = approach(m.dep || 0, Math.max(0, d / m.wheels.length - SNW.PACK) / 36, 5 * dt);
  return 1 - Math.min(0.35, m.dep * 0.09);
}

/* kimallus: harvat yksittäiset kiteet avoimella hangella ja harvakseltaan polanteella. Vaihe riippuu kameran paikasta, joten kiteet syttyvät kun kone liikkuu; välähdys on lyhyt ja himmeä.
   Ei varjossa eikä minkään reunan lähellä (ura, valli, tien reuna, seinä, joki). */
const SPK = { CX: 23, CY: 17, W: 0.045, on: true }; let spkN = 0;
function spkFlat(i) {                                              // ympäristö samaa pintaa: ei reunapikseli
  const h = snH[i], k = snK[i] & 3;
  for (const d of [6, -6, 5 * SCW, -5 * SCW, 3 + 3 * SCW, 3 - 3 * SCW, -3 + 3 * SCW, -3 - 3 * SCW]) { const j = i + d; if (j < 0 || j >= snH.length || snB[j] & LK.VOID || (snK[j] & 3) !== k || Math.abs(snH[j] - h) > 3) return false; }
  return true;
}
function drawSparkles() {
  spkN = 0; if (!SPK.on) return;
  const x0 = -OX * SRS, y0 = -OY * SRS, a0 = Math.max(0, Math.floor(x0 / SPK.CX)), a1 = Math.min(SCW / SPK.CX - 1, (x0 + IW * SRS) / SPK.CX), b0 = Math.max(0, Math.floor(y0 / SPK.CY)), b1 = Math.min(SCH / SPK.CY - 1, (y0 + IH * SRS) / SPK.CY);
  ctx.fillStyle = '#fffdf6';
  for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
    const r = hh(a + 311, b + 97), f = r * 53 + camX * (0.002 + 0.004 * hh(a, b + 5)) + camY * (0.003 + 0.005 * hh(a + 5, b)) + time * (0.08 + 0.1 * r), p = f - Math.floor(f); if (p > SPK.W) continue;
    const px = Math.floor((a + hh(a + 17, b)) * SPK.CX), py = Math.floor((b + hh(a, b + 29)) * SPK.CY), i = py * SCW + px, kind = snK[i] & 3, ice = kind === 1;
    if (snB[i] & LK.VOID || kind === 2 || ice && snB[i] & LK.ROAD || ice && r > 0.6 || shadeAt(i) > 0.02 || !spkFlat(i)) continue;
    const k = Math.sin(p / SPK.W * Math.PI), x = OX + px / SRS, y = OY + (py + (ice ? 2 : 0)) / SRS; spkN++;
    ctx.globalAlpha = k * (ice ? 0.7 : 0.9); ctx.fillRect(x, y, 2, 2);
    if (hh(a + 3, b + 71) > 0.8) { ctx.globalAlpha = k * 0.35; ctx.fillRect(x - 2, y, 6, 2); ctx.fillRect(x, y - 2, 2, 6); }      // joka viides kide on vähän isompi
  }
  ctx.globalAlpha = 1;
}
const inSun = (x, y) => { const [px, py] = gpr(x, y), i = Math.floor(py) * SCW + Math.floor(px); return !(i >= 0 && i < SCW * SCH) || shadeAt(i) < 0.02; };      // auringossa vai rakennuksen varjossa
const boxHull = (m, ...a) => castHull(m, boxPts(...a));
function winterShadows() {                                         // koneiden pitkät siniset varjot
  ctx.fillStyle = 'rgba(34,82,172,0.33)'; ctx.beginPath();
  const T = tractor, D = david, R = TL.trailer, B = TL.blower, blw = m => { boxHull(m, -3.0, -2.3, -1.25, 1.25, 0, 0.9); boxHull(m, -3.7, -2.9, -0.35, 0.35, 0.2, 1.6); boxHull(m, -2.4, -1.5, -0.2, 0.2, 0.3, 0.7); };
  boxHull(T, -1.5, 1.6, -0.95, 0.95, 0, 1.25); boxHull(T, -1.5, 0.1, -0.85, 0.85, 1.2, 2.4);
  { const G = loaderGeo(T.bl); for (const v of [-0.58, 0.58]) { castHull(T, [...boxPts(LD_P0[0] - 0.05, LD_P0[0] + 0.05, v - 0.06, v + 0.06, LD_P0[1] - 0.1, LD_P0[1]), ...boxPts(G.E[0] - 0.05, G.E[0] + 0.05, v - 0.06, v + 0.06, G.E[1] - 0.1, G.E[1])]); castHull(T, [...boxPts(G.E[0] - 0.05, G.E[0] + 0.05, v - 0.06, v + 0.06, G.E[1] - 0.1, G.E[1]), ...boxPts(G.F[0] - 0.05, G.F[0] + 0.05, v - 0.06, v + 0.06, G.F[1] - 0.1, G.F[1])]); }
    const z = Math.max(0, G.F[1] - 0.5); boxHull(T, G.F[0] - 0.12, G.F[0] + (T.fr === 'bucket' ? 0.8 : 0.1), -1, 1, z, z + 0.6); }
  boxHull(D, -2.0, 1.9, -0.9, 0.9, 0, 1.2); boxHull(D, -1.5, 0.1, -0.8, 0.8, 1.1, 2.3);
  boxHull(quad, -1.0, 1.05, -0.6, 0.6, 0, 0.8); if (active === quad) boxHull(quad, -0.5, 0.1, -0.25, 0.25, 0.8, 1.7);
  boxHull(R, -1.2, 1.2, -0.92, 0.92, 0, 0.85); boxHull(R, 1.2, 2.0, -0.08, 0.08, 0.2, 0.4);
  if (T.rr === 'blower') blw(T); else if (D.rr === 'blower') blw({ x: D.x + Math.cos(D.h) * REARD.david.boff, y: D.y + Math.sin(D.h) * REARD.david.boff, h: D.h }); else if (!B.on) blw(B);
  for (const n of ['plate', 'bucket']) if (!TL[n].on) boxHull(TL[n], -0.1, n === 'bucket' ? 0.9 : 0.2, -0.95, 0.95, 0, 0.6);
  ctx.fill();
}

/* penkat seinien ja puiden kanssa samassa syvyysjärjestyksessä: 32×4-palat (bkF) piirretään niiden eteen */
function bankParts(parts) {
  const c0 = Math.max(0, Math.floor(-OX * SRS / TLW)), c1 = Math.min(TNX - 1, Math.floor((IW - OX) * SRS / TLW)), r0 = Math.max(0, Math.floor(-OY * SRS / BKH)), r1 = Math.min(BNY - 1, Math.floor((IH - OY) * SRS / BKH));
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const k = r * TNX + c; if (!bkN[k] || !bkF[k]) continue;
    parts.push({ k: Math.round((bkS[k] / (TH * SRS / 2) + 0.5) * 2.5) / 2.5, bank: [c * TLW, r * BKH, TLW, BKH] });      // pyöristetty syvyys: vierekkäiset palat menevät samaan piirtoerään
  }
}
/* renkaan uppoama: rengas leikataan lumen pinnan kohdalta (kit.wheel, p5.js), mitään ei maalata sen päälle -> maa, jälki ja varjo näkyvät ehjinä eikä piirtokutsuja tule lisää.
   Syvyys lumikentästä: hanki eniten, tie ja vanha renkaanjälki vähemmän, polanne ei yhtään; penkassa lisäksi penkan korkeus renkaan katsojan puolella. */
const WSINK = 0.27, SKC = new Map();
function wheelSink(x, y, a, sd, R, hw) {                           // x, y = renkaan paikka, a = renkaan suunta, sd = kyljen puoli
  const c = Math.cos(a), s = Math.sin(a), [cx, cy] = gpr(x, y), i = Math.floor(cy) * SCW + Math.floor(cx);
  if (!(i > 8 * SCW && i < SCW * (SCH - 24)) || snB[i] & LK.VOID) return 0;
  let flat = 0, bank = 0; const o = sd * (hw + 0.3);
  if ((snK[i] & 3) !== 1) { let h = 0; for (const d of [-0.4, 0, 0.4]) h += snowDepth(x + d * c - o * s, y + d * s + o * c) / 3; flat = Math.min(WSINK, R * 0.5) * Math.max(0, Math.min(1, (h - SNW.LOOSE) / (SNW.DEEP - SNW.LOOSE))); }      // renkaan vieressä, oman jäljen ulkopuolella
  for (const e of [0.15, 0.4, 0.65]) { let h = 0; for (const d of [-0.3, 0, 0.3]) h += snowDepth(x + d * c + e, y + d * s + e) / 3; bank = Math.max(bank, (h - SNW.DEEP) / SNW.STEP / (SRS * ZH) - e * TH / ZH * 0.5); }
  return Math.min(R * 0.95, flat + bank);
}
function wheelCut(key, x, y, a, sd, R, hw) {                       // pehmennetty uppoama: rengas nousee ja laskee liukuen
  if (scene !== 'snow' || summer || !snH) return 0;
  const to = wheelSink(x, y, a, sd, R, hw), was = SKC.get(key), v = was === undefined ? to : was + (to - was) * 0.15; SKC.set(key, v); return v < 0.03 ? 0 : v;
}
const cutEdge = (x, y) => (hh(Math.floor(x * 6) + 5, Math.floor(y * 6) + 9) - 0.5) * 0.08;      // lumen reuna renkaassa ei ole viivasuora

/* ---- seinään tarttuva lumi: pienet paakut, jotka kasvavat, valuvat ja putoavat ---- */
const WS = [], WSN = 70;                             // WMASK: ikkunat, oviaukot, valot { f: 'x1'|'y1', pl, a0, a1, z0, z1 } (p6m.js); niihin ei tartu
const wsMasked = (face, pl, al, z) => WMASK.some(w => w.f === face && Math.abs(w.pl - pl) < 0.05 && al > w.a0 - 0.18 && al < w.a1 + 0.18 && z > w.z0 - 0.12 && z < w.z1 + 0.3);
function wallStick(b, face, al, z, mass) {                         // true = paakku jäi seinään
  const pl = face === 'x1' ? b.x1 : b.y1;
  for (const w of WS) if (w.b === b && w.f === face && Math.abs(w.al - al) < 0.28 && Math.abs(w.z - z) < 0.24) { if (w.n > 11 || w.age > w.life * 0.6) return false; w.n++; w.m += mass; return true; }
  if (WS.length >= WSN) return false;
  al += (Math.random() - 0.5) * 0.7; z += (Math.random() - 0.5) * 1.5;
  const lo = face === 'x1' ? b.y0 : b.x0, hi = face === 'x1' ? b.y1 : b.x1;
  if (al < lo + 0.25 || al > hi - 0.25 || z < 0.35 || z > wallTop(b, face[0], al) - 0.25 || wsMasked(face, pl, al, z)) return false;
  WS.push({ b, f: face, pl, al, z, z0: z, n: 1 + (Math.random() * 3 | 0), m: mass, age: 0, life: 2.5 + Math.random() * 6, v: 0, s: (Math.random() * 1000) | 0 });
  return true;
}
function wallSnowStep(dt) {
  for (let i = WS.length - 1; i >= 0; i--) {
    const w = WS[i]; w.age += dt;
    if (w.age > w.life * 0.7) { w.v = Math.min(0.5, w.v + 0.35 * dt); w.z -= w.v * dt; }      // alkaa valua
    if (w.age < w.life && w.z > 0.2 && !(w.v && wsMasked(w.f, w.pl, w.al, w.z))) continue;
    if (flakes.length < 420) flakes.push({ x: w.f === 'x1' ? w.pl + 0.08 : w.al, y: w.f === 'x1' ? w.al : w.pl + 0.08, z: Math.max(0.05, w.z), vx: w.f === 'x1' ? 0.4 : 0, vy: w.f === 'x1' ? 0 : 0.4, vz: -w.v, d: false, c: true, m: w.m });
    WS[i] = WS[WS.length - 1]; WS.pop();
  }
}
function wallSnowParts(parts) { for (const w of WS) if (!(w.b.enter && w.b.a > 0.5)) parts.push({ k: w.pl + w.al + 0.7, wsn: w }); }
const WSC = { x1: ['#fffaec', '#ece9e2', '#b7c6e0'], y1: ['#bccde8', '#9fb5d8', '#7f98c2'] };      // valoisa ja varjoisa seinä: yläreuna, runko, alareuna
function drawWallSnow(w) {
  const q = P(w.f === 'x1' ? [w.pl, w.al, w.z] : [w.al, w.pl, w.z]), x = Math.round(q[0]), y = Math.round(q[1]), C = WSC[w.f], dir = w.f === 'x1' ? 1 : -1;
  const f = w.age > w.life * 0.7 ? 1 - (w.age / w.life - 0.7) / 0.3 * 0.6 : 1, cols = w.n > 4 ? 4 : w.n > 1 ? 3 : 2, tr = Math.min(8, Math.round((w.z0 - w.z) * ZH));
  for (let c = 0; c < cols; c++) {                                // sarakkeet seuraavat seinän suuntaa, joten paakku on seinän pinnassa
    const hh2 = Math.max(1, Math.round((c === 0 || c === cols - 1 ? 1 : 2) * f + (w.n > 7 ? 1 : 0) + (hh(w.s, c) > 0.6 ? 1 : 0) - (hh(w.s + 9, c) > 0.75 ? 1 : 0))) * 2, cx = x + (c - cols / 2) * 2, cy = y + Math.round((c - cols / 2) * dir);
    if (tr > 1 && c > 0 && c < cols - 1) { ctx.globalAlpha = 0.3; ctx.fillStyle = C[1]; ctx.fillRect(cx, cy - hh2 - tr, 2, tr); ctx.globalAlpha = 1; }      // valumajälki
    ctx.fillStyle = C[1]; ctx.fillRect(cx, cy - hh2, 2, hh2); ctx.fillStyle = C[0]; ctx.fillRect(cx, cy - hh2, 2, 1); ctx.fillStyle = C[2]; ctx.fillRect(cx, cy - 1, 2, 1);
  }
}
