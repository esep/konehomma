
/* ================= AUTOMAATTINEN TRIMMAUS (Mikkolan kesä, Reino) =================
   Reino ei yllä esteiden juureen, joten jäljelle jäävä ruoho siistitään itsestään. Kaksi sääntöä:
   1) YMPYRÄ: leikkaamattoman ruohon yhtenäinen alue (tulvatäyttö ruuduittain leikkuupöydän vierestä) on suljettu, jos täyttö loppuu ennen rajaa.
      Suljettu alue trimmataan, jos sen sisällä on puu, mansikkarivi, kukkapenkki tai multakasa eikä mikään alueen kohta ole kauempana sen reunasta kuin TRIM.FAR
      (= Reinon oma pituus, Esko 27.12.) ja ala on enintään TRIM.RING. Väljä tai vino kierros ei siis trimmaa.
           seinän viereinen tasku enintään TRIM.NOOK ja pelkkä irtotupsu enintään TRIM.TUFT.
   2) SEINÄ: jos leikkuupöydän sivulla tai edessä on seinä enintään TRIM.WALL:n päässä, väli leikataan seinään asti.
   3) PUU JA MULTAKASA vierestä (Esko 28.12.): sama väli leikataan myös puuhun tai multakasaan asti, ja ohitetun puun tyvi siistitään ympäriinsä (TRIM.HUG).
      Näin myös tiheät kuusirivit ja seinän viereinen kasa siistiytyvät, vaikka niitä ei mahdu kiertämään.
   Alat neliöyksiköitä, etäisyys pelin yksiköitä. Säädöt TRIM; TRIM.on = false ottaa koko toiminnon pois. */
const TRIM = { on: true, FAR: RD_U1 + 1.18 * RSC, RING: 95, NOOK: 12, TUFT: 1.6, WALL: 1.6, HUG: 0.55, EVERY: 0.2 };
const TCW = 4, TCH = 2, TNW = Math.ceil(SCW / TCW), TNH = Math.ceil(SCH / TCH), TCA = TCW * TCH / 100;      // ruutu 4 x 2 pikseliä; TCA = sen ala neliöyksikköinä
let trimO = null, trimS = null, trimT = 0, trimN = 0; const trimQ = [], trimHug = new Set();
const pxw = (px, py) => { const a = (px + 0.5 - SOX) / (TW * SRS / 2), b = (py + 0.5) / (TH * SRS / 2); return [(b - a) / 2, (a + b) / 2]; };
let trimR = [];                                                 // kierrettävät esteet
function trimDist(x, y) {                                       // etäisyys lähimmän kierrettävän esteen reunaan
  let m = 1e9;
  for (const o of trimR) {
    const dx = Math.abs(x - o.x), dy = Math.abs(y - o.y); let d;
    if (o.pile) d = Math.max(0, Math.hypot(dx, dy) - o.pile);                                  // multakasa: ruoho alkaa kasan juuresta
    else if (o.x === BED.x && o.y === BED.y) { const k = Math.hypot(dx / BED.rx, dy / BED.ry); d = k <= 1 ? 0 : Math.hypot(dx, dy) * (1 - 1 / k); }      // soikea penkki
    else d = Math.hypot(Math.max(0, dx - o.rect[1]), Math.max(0, dy - o.rect[2]));
    if (d < m) m = d;
  }
  return m;
}
function trimMap() {                                            // esteruudut: 1 = mansikat tai kukkapenkki, 3 = puu tai multakasa (parittomat = kierrettäviä), 2 = seinä, terassi tai muu suora este
  trimO = new Uint8Array(TNW * TNH); trimS = new Uint8Array(TNW * TNH);
  const round = new Set(TREES.map(t => t.ob).filter(Boolean)); for (const o of SUM_OBST) if (o.soft) round.add(o);
  trimR = [...round, ...PILES.map(m => ({ x: m.x, y: m.y, pile: 2.35 }))];
  for (const m of PILES) { const [gx, gy] = gpr(m.x, m.y); for (let cy = Math.floor(gy / TCH) - 18; cy <= gy / TCH + 18; cy++) for (let cx = Math.floor(gx / TCW) - 18; cx <= gx / TCW + 18; cx++) { const [x, y] = pxw(cx * TCW + 1.5, cy * TCH + 0.5); if (Math.hypot(x - m.x, y - m.y) < 2.3) trimO[cy * TNW + cx] = 3; } }
  for (const o of SNOW_OBST) {
    if (o === TRL_OBST || o === BLW_OBST) continue;
    const c = Math.cos(o.h), s = Math.sin(o.h), r = Math.max(-o.rect[0], o.rect[1], o.rect[2]) * 1.42, [gx, gy] = gpr(o.x, o.y), kind = round.has(o) ? o.soft ? 1 : 3 : 2;
    for (let cy = Math.max(0, Math.floor((gy - r * 10) / TCH)); cy <= Math.min(TNH - 1, (gy + r * 10) / TCH); cy++) for (let cx = Math.max(0, Math.floor((gx - r * 20) / TCW)); cx <= Math.min(TNW - 1, (gx + r * 20) / TCW); cx++) {
      const [x, y] = pxw(cx * TCW + 1.5, cy * TCH + 0.5), u = (x - o.x) * c + (y - o.y) * s, v = -(x - o.x) * s + (y - o.y) * c;
      if (u >= o.rect[0] && u <= o.rect[1] && Math.abs(v) <= o.rect[2]) trimO[cy * TNW + cx] = Math.max(trimO[cy * TNW + cx], kind);
    }
  }
}
function trimCell(k) {                                          // montako ruudun 8 pikselistä on leikkaamatta
  const cx = k % TNW, x0 = cx * TCW, y0 = (k - cx) / TNW * TCH, T = snowTop.data; let n = 0;
  for (let y = y0; y < y0 + TCH; y++) for (let x = x0; x < x0 + TCW; x++) if (T[(y * SCW + x) * 4 + 3]) n++;
  return n;
}
function trimFlood(k0, max, pass) {                             // yhtenäinen alue ruudusta k0; null = alue jatkuu yli rajan (avoin)
  const L = [k0], seen = trimS; seen[k0] = 1; let open = false;
  for (let i = 0; i < L.length && !open; i++) for (const d of [1, -1, TNW, -TNW]) {
    const k = L[i] + d; if (k < 0 || k >= seen.length || seen[k] === 1) continue;
    if (seen[k] === 2) { open = true; break; }                    // sama alue todettiin jo avoimeksi
    if (!pass(k)) continue;
    seen[k] = 1; L.push(k); if (L.length > max) { open = true; break; }
  }
  if (open) { for (const k of L) seen[k] = 2; }
  return [open ? null : L, L];
}
function trimRings(x, y) {                                      // sääntö 1: suljetut alueet leikkuupöydän ympärillä
  if (!trimO) trimMap();
  const [gx, gy] = gpr(x, y), cx = Math.round(gx / TCW), cy = Math.round(gy / TCH), used = [], cut = new Set();
  const seeds = []; for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) { const k = (cy + j) * TNW + cx + i; if (cx + i > 0 && cx + i < TNW - 1 && cy + j > 0 && cy + j < TNH - 1 && trimCell(k)) seeds.push(k); }
  // a) puun, rivin tai penkin ympäri ajettu alue: vajaa ruutu (alle 5/8 ruohoa) on jo raja, joten pieni rako ympyrässä ei haittaa
  const full = k => !trimO[k] && trimCell(k) >= 5;
  for (const k0 of seeds) {
    if (trimS[k0] || !full(k0)) continue;
    const [L, all] = trimFlood(k0, TRIM.RING / TCA, full); used.push(...all); if (!L) continue;
    let ob = 0; for (const k of L) { for (let j = -2; j <= 2 && ob !== 1; j++) for (let i = -2; i <= 2; i++) { const o = trimO[k + j * TNW + i]; if (o & 1) { ob = 1; break; } if (o) ob = 2; } if (ob === 1) break; }
    if (!ob || L.length * TCA > (ob === 1 ? TRIM.RING : TRIM.NOOK)) continue;
    if (ob === 1 && L.some(k => trimDist(...pxw(k % TNW * TCW + 1.5, Math.floor(k / TNW) * TCH + 0.5)) > TRIM.FAR)) continue;      // jokin kohta kierroksesta kävi liian kaukana
    let edge = L; for (const k of L) cut.add(k);
    for (let r = 0; r < 14 && edge.length; r++) { const nx = []; for (const k of edge) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = k + j * TNW + i; if (!cut.has(q) && (trimO[q] ? trimO[q] & 1 : r < 3 && !full(q)) && trimCell(q)) { cut.add(q); nx.push(q); } } edge = nx; }      // rosoinen reuna ja puun tyvi mukaan
  }
  for (const k of used) trimS[k] = 0; used.length = 0;
  // b) irtotupsut
  const any = k => !cut.has(k) && trimCell(k) > 0;
  for (const k0 of seeds) { if (trimS[k0] || cut.has(k0)) continue; const [L, all] = trimFlood(k0, TRIM.TUFT / TCA, any); used.push(...all); if (L) for (const k of L) cut.add(k); }
  for (const k of used) trimS[k] = 0;
  for (const k of cut) { const a = k % TNW * TCW, b = Math.floor(k / TNW) * TCH; for (let j = 0; j < TCH; j++) for (let i = 0; i < TCW; i++) trimQ.push((b + j) * SCW + a + i); }
}
function trimTrunk(x, y) {                                      // ohitetun puun tyvi siistitään kerralla joka puolelta
  const o = trimR.find(o => !o.soft && !o.pile && Math.abs(x - o.x) < o.rect[1] + 0.3 && Math.abs(y - o.y) < o.rect[2] + 0.3); if (!o || trimHug.has(o)) return;
  trimHug.add(o); const [gx, gy] = gpr(o.x, o.y), T = snowTop.data;
  for (let py = Math.max(0, Math.floor(gy - 22)); py <= Math.min(SCH - 1, gy + 22); py++) for (let px = Math.max(0, Math.floor(gx - 44)); px <= Math.min(SCW - 1, gx + 44); px++) {
    const k = py * SCW + px; if (!T[k * 4 + 3]) continue; const [a, b] = pxw(px, py); if (Math.hypot(a - o.x, b - o.y) < o.rect[1] + TRIM.HUG + mowEdge(px, py)) trimQ.push(k);
  }
}
function trimWall(at) {                                         // sääntö 2: säteet pöydän sivuilta ja edestä; vain seinä, puu tai multakasa pysäyttää, muuten väliin ei kosketa
  if (!trimO) trimMap();
  const T = snowTop.data, st = 0.07, ray = f => {
    const got = []; let wall = 0;
    for (let d = 0; d <= TRIM.WALL + 0.3; d += st) {
      const [x, y] = f(d), [px, py] = gpr(x, y), a = Math.floor(px), b = Math.floor(py), k = b * SCW + a; if (a < 4 || b < 8 || a > SCW - 5 || b > SCH - 6) return;
      if (T[k * 4 + 3]) got.push(k);
      const o = trimO[(b >> 1) * TNW + (a >> 2)]; if (o === 3 && !wall && d <= TRIM.WALL) trimTrunk(x, y);
      if (o >= 2 || inBld(x, y)) { if (!wall) { if (d > TRIM.WALL) return; wall = d + 0.25; } } 
      if (wall && d >= wall) break;
    }
    if (wall) for (const k of got) trimQ.push(k);
  };
  for (let u = RD_U0; u <= RD_U1; u += st) for (const sg of [1, -1]) ray(d => at(u, sg * (RD_HW - 0.1 + d)));
  for (let v = -RD_HW; v <= RD_HW; v += st) ray(d => at(RD_U1 - 0.1 + d, v));
}
function trimStep(dt, mown, at, c, s) {
  if (!TRIM.on) return;
  if (mown) { trimWall(at); trimN = 1; }
  trimT -= dt; if (trimN && trimT <= 0) { trimT = TRIM.EVERY; trimN = 0; trimRings(...at((RD_U0 + RD_U1) / 2, 0)); }
  if (!trimQ.length) return;
  const T = snowTop.data, S = snowSide.data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = Math.max(500, Math.ceil(trimQ.length * 0.1)), last = -1;      // alue siistiytyy nopeana aaltona, ei yhdellä välähdyksellä
  for (const k of trimQ.splice(0, n)) {
    if (!T[k * 4 + 3]) continue;
    const px = k % SCW, py = (k - px) / SCW, [x, y] = pxw(px, py); if (!inPlot(x, y)) continue;
    mowMark(px, py, c, s, 1); T[k * 4 + 3] = S[k * 4 + 3] = 0; last = k;
    if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
  }
  if (last < 0) return;
  x0 = Math.max(0, x0 - 4); y0 = Math.max(0, y0 - 4); x1 = Math.min(SCW - 1, x1 + 4); y1 = Math.min(SCH - 1, y1 + 4);
  mowPaint(x0, y0, x1, y1); grassUpload(x0, y0, x1, y1);
  if (flakes.length < 250) for (let i = 0; i < 2; i++) { const [x, y] = pxw(last % SCW, Math.floor(last / SCW)); flakes.push({ x, y, z: 0.15, vx: (Math.random() - 0.5) * 1.2, vy: (Math.random() - 0.5) * 1.2, vz: 1 + Math.random(), d: true, g: true, c: Math.random() < 0.5 }); }
}
