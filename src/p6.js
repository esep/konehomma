
/* ================= SNOW YARD ================= */
const BL_U0 = -2.85, BL_U1 = -2.4, BL_HW = 1.3, PL_U0 = 2.05, PL_U1 = 2.45, PL_HW = 0.97, CH_MIN = Math.PI / 2, CH_MAX = Math.PI * 1.5, CH_U = -3.55;
const LD_P0 = [-0.2, 1.35], LD_B = 1.9, LD_S = 1.1;   // loader boom pivot, boom length, stick length
function loaderGeo(L) {                          // boom and stick with a bend between them; L: 0 = plate on the ground, 1 = raised
  const tb = 0.05 + 0.23 * L, ts = tb - 1.05;
  const E = [LD_P0[0] + LD_B * Math.cos(tb), LD_P0[1] + LD_B * Math.sin(tb)];
  return { E, F: [E[0] + LD_S * Math.cos(ts), E[1] + LD_S * Math.sin(ts)], tb, ts };
}
const SRS = 0.5, SCW = MS * TW * SRS, SCH = MS * TH * SRS;     // the snow layers are drawn at half resolution: the world is twice as wide
const gpr = (x, y) => [SCW / 2 + (y - x) * TW * SRS / 2, (x + y) * TH * SRS / 2];
const BKC = 0.3, BKN = Math.ceil(MS / BKC); let bankN = null;
const SNOW_BG = '#e2e9f3';
const SN1 = [233, 239, 247], SN2 = [227, 234, 244], SN3 = [239, 244, 251], SND = [208, 219, 236], SNL = [252, 253, 255];
const flakes = [];
let snowReady = false, snowTop, snowSide, topC, sideC, groundS, banksC, topX, sideX, bctx;
let groundD = null, mowM = null;                 // vain kesä: maan pikselit ja leikkuujäljen tila (mowPaint, psummer.js)
const inPlot = (x, y) => x >= PX0 && y >= PY0 && y <= PY1 && x <= riverEdge(y) - 0.05 && !inBld(x, y);
const SNOWB = pix(['..www..', '.wWWWw.', 'wWWWWWw', 'wWWWWsw', '.sssss.'], { w: '#f2f6fc', W: '#ffffff', s: '#a9bbd9' });
const SPRUCE = pix([
  '......www......', '.....wgggw.....', '......ggg......', '.....wgGgw.....', '....wgggggw....', '.....gggGg.....', '....wgggggw....',
  '...wgggGgggw...', '....ggggggg....', '...wgggggggw...', '..wgggGggggGw..', '...ggggggggg...', '..wgggggggggw..', '.wgggGgggggGgw.',
  '..ggggggggggg..', '.wgggggggggggw.', 'wgggGgggggGgggw', '.ggggggggggggg.', '.sssssssssssss.', '......ttt......', '......ttt......', '.....kkkkk.....'],
  { g: '#31603f', G: '#264d33', s: '#1b3a27', w: '#eef4fb', t: '#5a3d28', k: '#b9c6dc' });
function mkCanvas() { const c = document.createElement('canvas'); c.width = SCW; c.height = SCH; return c; }
function bakeSnow(under) {                      // kesällä sama kerros on pitkä ruoho (bakeGrass, psummer.js)
  if (summer) { bakeGrass(under); return; }
  const T = snowTop.data, S = snowSide.data, G = under ? under.data : null;
  let o = 0;
  for (let py = 0; py < SCH; py++) for (let px = 0; px < SCW; px++, o += 4) {
    const a = (px + 0.5 - SCW / 2) / (TW * SRS / 2), b = (py + 0.5) / (TH * SRS / 2), x = (b - a) / 2, y = (a + b) / 2;
    if (x < 0 || y < 0 || x >= MS || y >= MS) { T[o + 3] = 0; S[o + 3] = 0; if (G) G[o + 3] = 0; continue; }
    const n = hh(px, py);
    if (x > riverEdge(y) || inBld(x, y)) { T[o + 3] = 0; S[o + 3] = 0; }
    else {
      const pch = hh(Math.floor(x * 1.5) + 555, Math.floor(y * 1.5) + 77);
      let col = pch < 0.33 ? SN1 : pch < 0.66 ? SN2 : SN3;
      if (n < 0.06) col = SND; else if (n > 0.955) col = SNL;
      let r = col[0], g = col[1], bl = col[2];
      const road = x > 2 && x < MS - 2 && y > 2 && y < MS - 2 && mikRoad(mwx(y), mwy(x)) > 0.5;      // the road is kept open: gravel shows, with a few specks of snow
      T[o] = r; T[o + 1] = g; T[o + 2] = bl; T[o + 3] = road ? (n < 0.15 ? 150 : 225) : 255;     // a layer of snow on the road, deeper snow beside it
      const k = 0.94 + 0.1 * hh(px + 5, py + 9);
      S[o] = 150 * k; S[o + 1] = 170 * k; S[o + 2] = 204 * k; S[o + 3] = 255;
    }
    if (G) { const c = mikGround(x, y, n); G[o] = c[0]; G[o + 1] = c[1]; G[o + 2] = c[2]; G[o + 3] = 255; }
  }
}
function initSnow() {
  bankN = new Uint8Array(BKN * BKN); shadC = null;
  groundS = mkCanvas(); topC = mkCanvas(); sideC = mkCanvas(); banksC = mkCanvas();
  topC.id = 'top'; sideC.id = 'side'; banksC.id = 'banks'; groundS.id = 'gs';
  topX = topC.getContext('2d'); sideX = sideC.getContext('2d'); bctx = banksC.getContext('2d', { willReadFrequently: true });
  const gx = groundS.getContext('2d'), under = gx.createImageData(SCW, SCH);
  snowTop = topX.createImageData(SCW, SCH); snowSide = sideX.createImageData(SCW, SCH);
  groundD = mowM = null; if (summer) { groundD = under; mowM = new Uint8Array(SCW * SCH); }
  bakeSnow(under); gx.putImageData(under, 0, 0);
  snowReady = true;
  resetSnow(true);
}
function glRestored() { if (snowReady) { stashLayers(); for (const L of Object.values(LAYERS)) { L.topX.putImageData(L.snowTop, 0, 0); L.sideX.putImageData(L.snowSide, 0, 0); if (L.groundD) L.groundS.getContext('2d').putImageData(L.groundD, 0, 0); } } }   // GL-konteksti palautui: auratut kohdat ovat vain taulukoissa
function resetSnow(first) {
  if (!first) { bakeSnow(groundD); if (groundD) { mowM.fill(0); groundS.getContext('2d').putImageData(groundD, 0, 0); glDirty(groundS); } }
  topX.putImageData(snowTop, 0, 0); sideX.putImageData(snowSide, 0, 0);
  bctx.clearRect(0, 0, SCW, SCH); bankN.fill(0); glDirty(topC); glDirty(sideC); glDirty(banksC);
  flakes.length = 0; smoke.length = 0; dustP.length = 0;
  resetMachine(tractor, START_S);
  Object.assign(tractor, { state: 0, bl: 1, bw: 1, rpm: 0, aug: 0, chute: Math.PI / 2, clr: 0, pclr: 0, pile: 0, em: 0, smk: 0 });
  toolsReset();
  davidReset(); quadReset(); if (summer) summerReset();
  camInit = false;
  routeReset(); foxReset(); stagReset();
}

/* cut a rectangle (in the frame of centre cx,cy and heading h) out of the snow (mode 0), or press a tyre track into it (mode 1) */
function snowCut(cx, cy, h, u0, u1, v0, v1, mode) {
  const c = Math.cos(h), s = Math.sin(h);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) {
    const [px, py] = gpr(cx + u * c - v * s, cy + u * s + v * c);
    x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
  }
  x0 = Math.max(0, Math.floor(x0) - 1); y0 = Math.max(0, Math.floor(y0) - 1);
  x1 = Math.min(SCW - 1, Math.ceil(x1) + 1); y1 = Math.min(SCH - 1, Math.ceil(y1) + 1);
  if (x1 < x0 || y1 < y0) return;
  const T = snowTop.data, S = snowSide.data, mow = summer && mode === 0;
  for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
    const a = (px + 0.5 - SCW / 2) / (TW * SRS / 2), b = (py + 0.5) / (TH * SRS / 2), x = (b - a) / 2, y = (a + b) / 2;
    const dx = x - cx, dy = y - cy, u = dx * c + dy * s, v = -dx * s + dy * c, nz = mode ? 0 : mow ? mowEdge(px, py) : (hh(px, py) - 0.5) * 0.08;
    if (u < u0 || u > u1 || v < v0 + nz || v > v1 + nz) continue;
    const i = (py * SCW + px) * 4;
    if (mode === 0) { if (!inPlot(x, y)) continue; if (mow && (T[i + 3] || mowM[i >> 2])) mowMark(px, py, c, s, Math.min(v - v0, v1 - v)); T[i + 3] = 0; S[i + 3] = 0; }
    else if (T[i + 3]) { if (summer) { T[i] = T[i] * 0.8 + 11; T[i + 1] = T[i + 1] * 0.8 + 19; T[i + 2] = T[i + 2] * 0.8 + 8; }     // painunut ruoho: vähän tummempi
      else { T[i] = T[i] * 0.55 + 146 * 0.45; T[i + 1] = T[i + 1] * 0.55 + 162 * 0.45; T[i + 2] = T[i + 2] * 0.55 + 192 * 0.45; } }
  }
  if (mow) mowPaint(x0, y0, x1, y1);
  const w = x1 - x0 + 1, hgt = y1 - y0 + 1;
  if (ctx.glRaw && !/[?&]glraw=0\b/.test(location.search)) { ctx.glRaw(topC, snowTop.data, SCW, x0, y0, w, hgt); if (mode === 0) ctx.glRaw(sideC, snowSide.data, SCW, x0, y0, w, hgt); }   // GL: suoraan taulukosta tekstuuriin
  else {
  topX.putImageData(snowTop, 0, 0, x0, y0, w, hgt); glDirty(topC, x0, y0, w, hgt);
  if (mode === 0) { sideX.putImageData(snowSide, 0, 0, x0, y0, w, hgt); glDirty(sideC, x0, y0, w, hgt); }
  }
}
function stampSnowTracks(m) {
  if (m === reino) { for (const [u, v, fr, hw] of m.wheels) { const a = m.h + (fr ? m.steer : 0), c = Math.cos(a), s = Math.sin(a); snowCut(m.x + u * c - v * s, m.y + u * s + v * c, a, -0.07, 0.07, -hw, hw, 1); if (summer && !fr) mowTrack(m.x + u * c - v * s, m.y + u * s + v * c, a, hw); } return; }
  const c = Math.cos(m.h), s = Math.sin(m.h);
  for (const [u, v, st, hw] of m.wheels) snowCut(m.x + u * c - v * s, m.y + u * s + v * c, m.h + (st ? m.steer : 0), -0.07, 0.07, -hw, hw, 1);
}
function clearBanks(cx, cy, h, u0, u1, v0, v1) {
  const c = Math.cos(h), s = Math.sin(h);
  const q = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [cx + u * c - v * s, cy + u * s + v * c]);
  { const xs0 = q.map(p => p[0]), ys0 = q.map(p => p[1]); let any = false;          // ei penkkaa alueella (eikä naapurisoluissa): ei piirretä eikä päivitetä tekstuuria
    for (let gy = Math.floor(Math.min(...ys0) / BKC) - 1, ey = Math.floor(Math.max(...ys0) / BKC) + 1; gy <= ey && !any; gy++)
      for (let gx = Math.floor(Math.min(...xs0) / BKC) - 1, ex = Math.floor(Math.max(...xs0) / BKC) + 1; gx <= ex; gx++) if (gx >= 0 && gy >= 0 && gx < BKN && gy < BKN && bankN[gy * BKN + gx]) { any = true; break; }
    if (!any) return; }
  bctx.save(); bctx.globalCompositeOperation = 'destination-out'; bctx.fillStyle = '#000';
  for (const dy of [0, -2, -4, -6]) {
    bctx.beginPath();
    q.forEach(([x, y], i) => { const [px, py] = gpr(x, y); i ? bctx.lineTo(px, py + dy) : bctx.moveTo(px, py + dy); });
    bctx.closePath(); bctx.fill();
  }
  bctx.restore();
  { const gp2 = q.map(([x, y]) => gpr(x, y)), bx = gp2.map(p => p[0]), by = gp2.map(p => p[1]), gx0 = Math.min(...bx) - 1, gy0 = Math.min(...by) - 7; glDirty(banksC, gx0, gy0, Math.max(...bx) - gx0 + 2, Math.max(...by) - gy0 + 2); }
  const xs = q.map(p => p[0]), ys = q.map(p => p[1]);
  for (let gy = Math.floor(Math.min(...ys) / BKC); gy <= Math.floor(Math.max(...ys) / BKC); gy++)
    for (let gx = Math.floor(Math.min(...xs) / BKC); gx <= Math.floor(Math.max(...xs) / BKC); gx++) {
      if (gx < 0 || gy < 0 || gx >= BKN || gy >= BKN) continue;
      const dx = (gx + 0.5) * BKC - cx, dy = (gy + 0.5) * BKC - cy, u = dx * c + dy * s, v = -dx * s + dy * c;
      if (u > u0 - 0.15 && u < u1 + 0.15 && v > v0 - 0.15 && v < v1 + 0.15) bankN[gy * BKN + gx] = 0;
    }
}
function addBank(x, y) {                       // a lump of thrown snow lands: the more land in one place, the higher the bank
  const gx = Math.floor(x / BKC), gy = Math.floor(y / BKC);
  if (gx < 0 || gy < 0 || gx >= BKN || gy >= BKN || inBld(x, y) || x > RIVER - 0.3) return;
  if (summer && soilLand(x, y)) return;         // multa putosi kohdekasaan
  const k = gy * BKN + gx, n = bankN[k] = Math.min(255, bankN[k] + 1), lift = Math.min(12, Math.floor(n * 0.4));
  const [sx, sy] = gpr(x + (Math.random() - 0.5) * 0.14, y + (Math.random() - 0.5) * 0.14), px = Math.round(sx), py = Math.round(sy), lf = Math.round(lift * SRS);
  if (lift > 1) { bctx.fillStyle = summer ? 'rgba(40,26,14,0.55)' : 'rgba(86,108,150,0.55)'; bctx.fillRect(px - 2, py - 1, 4, 2); }
  bctx.drawImage(summer ? SOILB : SNOWB, px - 2, py - 3 - lf, 5, 4); glDirty(banksC, px - 2, py - 4 - lf, 5, lf + 7);
}
function snowAt(x, y) {
  if (!inPlot(x, y)) return false;
  const [px, py] = gpr(x, y);
  if (snowTop.data[(Math.round(py) * SCW + Math.round(px)) * 4 + 3]) return true;
  const gx = Math.floor(x / BKC), gy = Math.floor(y / BKC);
  return gx >= 0 && gy >= 0 && gx < BKN && gy < BKN && bankN[gy * BKN + gx] > 2;
}
function chuteOut(T = tractor) {               // where the snow leaves the chute: [x, y, z, throw direction]
  const c = Math.cos(T.h), s = Math.sin(T.h), a = T.chute, d = 0.85, bo = rd(T).boff;
  const u = CH_U + Math.cos(a) * d + bo, v = Math.sin(a) * d;
  return [T.x + u * c - v * s, T.y + u * s + v * c, 1.4, T.h + a];
}

function wallTop(b, face, a) {                 // height of the wall at coordinate a along it (the gable end is higher in the middle)
  if (face === 'x') return b.ax === 'x' ? b.e + (b.r - b.e) * (1 - Math.abs(a - (b.y0 + b.y1) / 2) / ((b.y1 - b.y0) / 2)) : b.e;
  return b.ax === 'y' ? b.e + (b.r - b.e) * (1 - Math.abs(a - (b.x0 + b.x1) / 2) / ((b.x1 - b.x0) / 2)) : b.e;
}
let HBW = null;
function flakeWall(f, ox, oy) {                // a thrown flake hits a wall: on the walls we can see (x1, y1) 40 % of the flakes stick for a while, the rest drop down to a pile
  for (const b of HBW || (HBW = HB.concat(GLH))) {
    if (!(f.x > b.x0 && f.x < b.x1 && f.y > b.y0 && f.y < b.y1) || (ox > b.x0 && ox < b.x1 && oy > b.y0 && oy < b.y1)) continue;
    const face = ox >= b.x1 ? 'x1' : oy >= b.y1 ? 'y1' : ox <= b.x0 ? 'x0' : 'y0';
    if (f.z > wallTop(b, face[0], face[0] === 'x' ? f.y : f.x)) continue;     // above the wall: flies over
    const al = face[0] === 'x' ? f.y : f.x, pl = face === 'x1' ? b.x1 - 0.18 : face === 'x0' ? b.x0 + 0.18 : face === 'y1' ? b.y1 - 0.18 : b.y0 + 0.18;
    if (DOORS.some(d => d.horiz === (face[0] === 'y') && Math.abs(d.plane - pl) < 0.03 && al > d.a0 && al < d.a1 && f.z < d.z1)) continue;     // a doorway the tractor can drive through: the snow flies in
    const vis = (face === 'x1' || face === 'y1') && !b.glass, out = 0.3 + Math.random() * 0.5;
    if (vis && !f.d && !summer && Math.random() < 0.25) {
      f.vx = f.vy = f.vz = 0; f.n = face; f.s = 2.5 + Math.random() * 7.5;
      const j = (Math.random() - 0.5) * 0.7; f.z = Math.max(0.15, Math.min(wallTop(b, face[0], face[0] === 'x' ? f.y : f.x) - 0.15, f.z + (Math.random() - 0.5) * 1.8));   // the lump splats a little
      if (face === 'x1') f.y = Math.min(b.y1 - 0.05, Math.max(b.y0 + 0.05, f.y + j)); else f.x = Math.min(b.x1 - 0.05, Math.max(b.x0 + 0.05, f.x + j));
      if (face === 'x1') { f.x = b.x1 + 0.03; f.sk = b.x1 + f.y + 0.7; } else { f.y = b.y1 + 0.03; f.sk = b.y1 + f.x + 0.7; }
    } else {
      f.vz = Math.min(f.vz, 0);
      if (face === 'x1') { f.x = b.x1 + 0.05; f.vx = out; f.vy *= 0.2; }
      else if (face === 'y1') { f.y = b.y1 + 0.05; f.vy = out; f.vx *= 0.2; }
      else if (face === 'x0') { f.x = b.x0 - 0.05; f.vx = -out; f.vy *= 0.2; }
      else { f.y = b.y0 - 0.05; f.vy = -out; f.vx *= 0.2; }
    }
    return;
  }
}
function blowStep(T, dt) {                      // rear blower cuts the snow behind the machine and throws it (T = tractor or david)
  const c = Math.cos(T.h), s = Math.sin(T.h), bo = rd(T).boff, ox = T.x + c * bo, oy = T.y + s * bo, L2W = (u, v) => [ox + u * c - v * s, oy + u * s + v * c];
  if (T.rpm > 0.5 && T.speed > 0.05) {         // rear blower cuts the snow behind the tractor and throws it
    let sn = 0;
    for (const v of [-0.9, 0, 0.9]) if (snowAt(...L2W(-1.9, v))) sn++;
    T.clr += T.speed * dt;
    while (T.clr >= 0.1) {
      T.clr -= 0.1;
      snowCut(ox, oy, T.h, BL_U0, BL_U1, -BL_HW, BL_HW, 0);
      clearBanks(ox, oy, T.h, BL_U0, BL_U1, -BL_HW, BL_HW);
    }
    T.em = Math.min(4, T.em + sn / 3 * T.speed * 80 * dt);
    const out = chuteOut(T);
    while (T.em >= 1 && flakes.length < 420) {
      T.em -= 1;
      const dust = Math.random() < 0.2, sp = dust ? 0.8 + Math.random() : 6.4 + Math.random() * 1.6, an = out[3] + (Math.random() - 0.5) * 0.22;
      flakes.push({ x: out[0], y: out[1], z: out[2], vx: Math.cos(an) * sp + c * T.speed * 0.6, vy: Math.sin(an) * sp + s * T.speed * 0.6,
        vz: dust ? 0.8 + Math.random() * 1.2 : 3.0 + Math.random() * 0.9, d: dust, c: Math.random() < 0.5 });
      if (!dust && Math.random() < 0.55) { const f = flakes[flakes.length - 1]; puff(f.x, f.y, f.z, f.vx * (0.95 + Math.random() * 0.1), f.vy * (0.95 + Math.random() * 0.1), f.vz * (0.95 + Math.random() * 0.1), 2.4 + Math.random(), 0.4 + Math.random() * 0.3, 0.85, 1, 8, 3, 1.9); }   // pöllyävä lumi seuraa heitetyn lumen kaarta ja haihtuu nopeasti
    }
    if (sn && Math.random() < 0.4) {           // a puff of loose snow at the blower
      const [x, y] = L2W(-3.0, (Math.random() - 0.5) * 1.6);
      flakes.push({ x, y, z: 0.4, vx: (Math.random() - 0.5) * 0.6, vy: (Math.random() - 0.5) * 0.6, vz: 0.8 + Math.random() * 0.8, d: true, c: true });
    }
  } else { T.clr = 0; T.em = 0; }
}

function updateSnow(dt) {
  aniFrameStart();
  time += dt;
  const T = tractor, D = summer ? tractor : david, TA = active === T;      // kesällä Davidia ei ole
  const QS = smallMachines(), Q3 = QS.includes(active) ? active : QS[0];                     // mönkijä tai kesällä Reino / Murray
  const hideFor = (b, M) => { const m = 2.4, inside = M.x > b.x0 - m && M.x < b.x1 + m && M.y > b.y0 - m && M.y < b.y1 + m;
    const cc = Math.cos(M.h), ss = Math.sin(M.h);
    let hid = inside; if (!hid) for (const u of [-3.4, -1.5, 0, 1.6]) for (const z of [0.4, 1.2, 2.4, 3.4]) if (occByB(b, M.x + u * cc, M.y + u * ss, z)) { hid = true; break; }
    if (!hid && M.x < b.x1 + 1 && M.y < b.y1 + 1) { const nx = Math.max(b.x0 - M.x, 0, M.x - b.x1), ny = Math.max(b.y0 - M.y, 0, M.y - b.y1); if (Math.hypot(nx, ny) < 8) hid = true; }   // rakennuksen takana (kameraan nähden) lähellä: katto pois, jotta kone ja reitti näkyvät
    return hid; };
  for (const b of HB) if (b.enter) b.a = approach(b.a, hideFor(b, T) || hideFor(b, D) || (active === Q3 && hideFor(b, Q3)) ? 1 : 0, 5 * dt);   // the roof and the near walls give way when a tractor is inside or hidden behind the building
  for (const b of HB) if (!b.enter) {                // ei-sisäänajettavien rakennusten katto läpinäkyväksi kun traktori on lähellä: näkee traktorin ja reitin
    const dx = Math.min(Math.max(b.x0 - T.x, 0, T.x - b.x1), Math.max(b.x0 - D.x, 0, D.x - b.x1)), dy = Math.min(Math.max(b.y0 - T.y, 0, T.y - b.y1), Math.max(b.y0 - D.y, 0, D.y - b.y1));
    const qd = active === Q3 ? Math.hypot(Math.max(b.x0 - Q3.x, 0, Q3.x - b.x1), Math.max(b.y0 - Q3.y, 0, Q3.y - b.y1)) : 99;
    b.fa = approach(b.fa || 0, Math.min(qd, Math.hypot(dx, dy)) < 20 ? 1 : 0, 4 * dt); }
  drive(T, dt, TA); if (!summer) drive(D, dt, active === D); for (const m of QS) drive(m, dt, active === m && !m.off); if (summer) summerStep(dt); else quadStep(dt);
  chimStep(dt); routeStep(dt);
  foxStep(dt); stagStep(dt);
  const ch0 = T.chute;
  toolStep(dt); aniFrameEnd();                                                  // peräkärry seuraa, kytkentä, välilyönnin pito
  const tm = toolTargets(dt);                                    // etutyökalun varret (1 = levy ylhäällä), kauhan kallistus, linko (1 = alhaalla), kärryn kippaus
  if (TA && T.rr === 'blower' && (keys.swl !== keys.swr || keys.swAxis)) T.chute = Math.max(CH_MIN, Math.min(CH_MAX, T.chute + (keys.swl !== keys.swr ? (keys.swl ? 1 : -1) : -keys.swAxis) * 1.1 * dt));      // only the rear half circle: never towards the front
  if (active === D && D.rr === 'blower' && (keys.swl !== keys.swr || keys.swAxis)) D.chute = Math.max(CH_MIN, Math.min(CH_MAX, D.chute + (keys.swl !== keys.swr ? (keys.swl ? 1 : -1) : -keys.swAxis) * 1.1 * dt));   // Davidilla käännön napit kääntävät lingon suuntaa kun perässä on linko
  const moving = tm || T.chute !== ch0;
  const indoors = inBld(T.x, T.y) || inBld(T.x - 3 * Math.cos(T.h), T.y - 3 * Math.sin(T.h));   // no blowing inside a building
  T.rpm = approach(T.rpm, T.rr === 'blower' && T.fr === 'plate' && T.bl > 0.7 && T.bw > 0.7 && !indoors ? 1 : 0, 4 * dt);   // the blower only runs lowered and with the plate up
  T.aug += T.rpm * 14 * dt;
  { const indD = inBld(D.x, D.y) || inBld(D.x - 3 * Math.cos(D.h), D.y - 3 * Math.sin(D.h)); D.rpm = approach(D.rpm, D.rr === 'blower' && !indD ? 1 : 0, 4 * dt); D.aug += D.rpm * 14 * dt; }   // Davidin linko on aina alhaalla ja käy ulkona
  const c = Math.cos(T.h), s = Math.sin(T.h), L2W = (u, v) => [T.x + u * c - v * s, T.y + u * s + v * c];
  toolWork(dt, L2W);                                               // kauhan kauhaisu ja kippaus, kärryn kippaus

  blowStep(T, dt); blowStep(D, dt);            // takalingot (oranssi traktori ja David Brown)

  if (T.fr === 'plate' && T.bl < 0.15 && T.speed > 0.05) {         // plate lowered: it pushes the snow ahead of it, the blower stays quiet
    T.pclr += T.speed * dt;
    const front = snowAt(...L2W(PL_U1 + 0.2, 0)) || snowAt(...L2W(PL_U1 + 0.2, 0.7)) || snowAt(...L2W(PL_U1 + 0.2, -0.7));
    while (T.pclr >= 0.1) {
      T.pclr -= 0.1;
      snowCut(T.x, T.y, T.h, PL_U0, PL_U1, -PL_HW, PL_HW, 0);
      clearBanks(T.x, T.y, T.h, PL_U0, PL_U1, -PL_HW, PL_HW);
      if (front) {
        T.pile = Math.min(90, T.pile + 1.6);                                           // the pile in front of the plate grows
        if (T.pile > 40) for (const sg of [1, -1]) if (Math.random() < 0.5) addBank(...L2W(2.2 + Math.random() * 0.4, sg * (1.0 + Math.random() * 0.4)));   // and spills over the ends
      }
    }
  } else T.pclr = 0;
  if (T.pile > 0 && (T.bl > 0.3 || T.speed < -0.05)) {   // plate lifted or reversing: the pile is left where it is
    const n = Math.floor(T.pile * 0.9);
    for (let i = 0; i < n; i++) addBank(...L2W(2.3 + Math.random() * (0.3 + T.pile * 0.008), (Math.random() - 0.5) * 1.8));
    T.pile = 0; thud(0.5);
  }
  for (let i = flakes.length - 1; i >= 0; i--) {
    const f = flakes[i];
    if (f.s !== undefined) {                   // stuck on a wall: waits a random time, then lets go and drops to the ground
      f.s -= dt;
      if (f.s > 0) continue;
      delete f.s; delete f.sk; f.vz = 0; if (f.n === 'x1') f.vx = 0.4; else f.vy = 0.4;
    }
    const ox = f.x, oy = f.y;
    f.vz -= 8 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
    if (bedHit(f)) { flakes[i] = flakes[flakes.length - 1]; flakes.pop(); continue; }     // lumi putosi kärryn lavalle
    if (f.z > 0) flakeWall(f, ox, oy);
    if (f.z <= 0) { if (!f.d) { addBank(f.x, f.y); if (Math.random() < 0.12) puff(f.x, f.y, 0.2, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, 0.4, 3.5, 0.4, 0.5, summer ? 0 : 1); } flakes[i] = flakes[flakes.length - 1]; flakes.pop(); }
  }

  // exhaust smoke
  const drv = Math.abs(T.speed) > 0.1, work = T.rpm > 0.5, rate = work ? 9 : drv ? 6 : 1.6, big = work || drv;
  T.smk = (T.smk || 0) + rate * dt;
  while (T.smk >= 1 && smoke.length < 160) {
    T.smk -= 1;
    smoke.push({ x: T.x + 1.05 * c - 0.35 * s, y: T.y + 1.05 * s + 0.35 * c, z: 2.25, vx: (Math.random() - 0.5) * 0.25 + 0.12, vy: (Math.random() - 0.5) * 0.25 - 0.08,
      vz: 0.45 + Math.random() * 0.35 + (big ? 0.2 : 0), age: 0, life: 1.4 + Math.random() * 1.1, sz: big ? 4.5 : 3, a: big ? 0.85 : 0.6 });
  }
  if (T.smk >= 1) T.smk = 0;
  smokeStep(dt);
  const dMoving = summer ? false : updateDavid(dt);
  if (active === reino) soundStep(dt, reino.lift > 0.02 && reino.lift < 0.98, reino.deck ? 0.22 : 0);      // terien humina kun pöytä on alhaalla
  else if (active === quad || active === murray) soundStep(dt, false, 0);
  else soundStep(dt, TA ? moving : dMoving, (TA ? T : D).rpm * (0.4 + 0.6 * Math.min(1, Math.abs((TA ? T : D).speed) / 2.2)));
  if (!summer) snowfallStep(dt);
  followCam(dt);
}

function buildTractor(parts) {
  const T = tractor, K = kit(T, parts), { W, Dv, addBox, box, plate, beam, wheel, beacon, lamp } = K;
  const FT = Object.create(T); FT.roll = T.roll * T.R / 0.45;     // the smaller front wheels turn faster
  const FK = kit(FT, parts);
  const sv = (a, b, sg) => sg > 0 ? [a, b] : [-b, -a];
  for (const sg of [1, -1]) { wheel(-0.85, sg * 1.02, 0, sg, T.R, COL.RIM, 0.2, 16); FK.wheel(1.0, sg * 0.8, T.steer, sg, 0.45, COL.RIM, 0.14, 14); }
  box(-0.4, 1.55, -0.42, 0.42, 0.45, 0.75, COL.CH);               // chassis
  box(0.9, 1.1, -0.8, 0.8, 0.38, 0.5, COL.DK);                    // front axle
  box(0.05, 1.5, -0.42, 0.42, 0.75, 1.28, COL.ORG);               // hood
  box(0.1, 1.4, -0.3, 0.3, 1.28, 1.34, COL.ORG);
  box(1.5, 1.56, -0.36, 0.36, 0.78, 1.2, COL.DK);                 // grille
  for (const v of [-0.22, -0.07, 0.08, 0.23]) box(1.55, 1.58, v - 0.03, v + 0.03, 0.82, 1.16, COL.SIL, 0.02);
  lamp(1.57, 0.3, 0.88); lamp(1.57, -0.3, 0.88);
  box(-1.5, 0.1, -0.82, 0.82, 0.62, 0.8, COL.DK2);                // cab deck
  box(-1.45, 0.05, -0.78, 0.78, 0.8, 1.2, COL.ORG);               // cab base
  box(-1.38, -0.02, -0.74, 0.74, 1.2, 2.25, COL.GL);              // cab glass
  for (const [a, b] of [[-1.45, -1.33], [-0.07, 0.05]]) for (const sg of [1, -1]) box(a, b, ...sv(0.7, 0.78, sg), 1.2, 2.25, COL.ORG);   // pillars
  // side skin, door and windows: the door ends just ahead of the rear wheel, the glass is a trapezoid and a triangle over the wheel
  const skinK = {};
  for (const sg of [1, -1]) {                                    // one part per side, so the glass can never sort behind the skin
    const out = Dv(0, sg, 0); if (!vis(out)) continue;
    const polys = [], sp = (pts, col, v) => {
      const p3 = pts.map(([u, z]) => W(u, sg * v, z)); let n = cross(add3(p3[1], p3[0], -1), add3(p3[2], p3[0], -1)); if (!vis(n)) n = [-n[0], -n[1], -n[2]];
      polys.push({ pts: p3.map(P), col: lit(col, n) });
    };
    sp([[-1.45, 1.2], [0.05, 1.2], [0.05, 2.25], [-1.45, 2.25]], COL.ORG, 0.79);
    sp([[-0.74, 0.84], [-0.7, 0.84], [-0.7, 2.25], [-0.74, 2.25]], COL.DK2, 0.795);          // door seam (rear edge)
    sp([[-0.74, 0.84], [0.05, 0.84], [0.05, 0.88], [-0.74, 0.88]], COL.DK2, 0.795);           // door seam (lower edge)
    sp([[0.0, 1.42], [-0.62, 1.42], [-0.5, 2.18], [-0.17, 2.18]], COL.GL, 0.8);              // door glass
    sp([[-0.82, 1.5], [-0.82, 2.18], [-1.38, 2.18]], COL.GL, 0.8);                           // quarter window over the rear wheel
    sp([[-0.66, 1.26], [-0.46, 1.26], [-0.46, 1.32], [-0.66, 1.32]], COL.DK2, 0.8);          // door handle
    parts.push({ k: skinK[sg] = depth(W(-0.7, sg * 0.79, 1.7)) + 0.1, polys });
  }
  const rf0 = parts.length;
  box(-1.55, 0.1, -0.86, 0.86, 2.25, 2.38, COL.ROOF);             // roof
  const rf1 = parts.length;
  box(-1.2, -0.6, -0.3, 0.3, 2.38, 2.44, COL.DK2);                // roof vent
  { let rk = -1e9; for (let i = rf0; i < rf1; i++) rk = Math.max(rk, parts[i].k); for (let i = rf1; i < parts.length; i++) parts[i].k = Math.max(parts[i].k, rk + 0.05); }   // luukku näkyy aina katon päällä
  for (const sg of [1, -1]) {                                      // mudguards: the near one is drawn over the cab side skin
    const m0 = parts.length;
    box(-1.6, -0.1, ...sv(0.84, 1.24, sg), 1.34, 1.42, COL.FEND, 0.05);
    if (skinK[sg] !== undefined) for (let i = m0; i < parts.length; i++) parts[i].k = Math.max(parts[i].k, skinK[sg] + 0.05);
  }
  box(-1.7, -1.5, -0.6, 0.6, 0.5, 0.9, COL.DK);                   // rear weight
  const rev = T.speed < -0.03 || (active === T && keys.down && T.speed < 0.2);
  plate([W(-1.705, -0.4, 0.58), W(-1.705, -0.1, 0.58), W(-1.705, -0.25, 0.82)], rev ? [255, 70, 60] : [232, 36, 40], 0.5, Dv(-1, 0, 0));
  if (rev) lamps.push({ col: 'rgba(255,40,30,0.16)', dot: 'rgba(255,90,70,0.7)', r: 5, p: W(-1.72, -0.25, 0.68), g0: W(-1.8, -0.25, 0), g1: W(-3.7, 0.35, 0), g2: W(-3.7, -0.85, 0) });
  const sk0 = parts.length;
  box(1.0, 1.1, 0.3, 0.4, 1.34, 2.25, COL.DK); box(0.98, 1.12, 0.28, 0.42, 2.25, 2.31, COL.CH);   // exhaust stack
  const stackK = Math.max(parts[sk0].k, parts[sk0 + 1].k);
  beacon(-0.4, 0.45, 2.44);
  lamp(0.05, 0.45, 2.38); lamp(0.05, -0.45, 2.38);
  // front loader: posts, boom and stick with a bend between them, the push plate
  const G = loaderGeo(T.bl), pz = Math.max(0, G.F[1] - 0.5), pu = G.F[0] - 0.1;
  const onB = k => [LD_P0[0] + (G.E[0] - LD_P0[0]) * k, LD_P0[1] + (G.E[1] - LD_P0[1]) * k];
  const onS = k => [G.E[0] + (G.F[0] - G.E[0]) * k, G.E[1] + (G.F[1] - G.E[1]) * k];
  for (const sg of [1, -1]) {
    const lp0 = parts.length;
    box(-0.45, -0.05, ...sv(0.5, 0.64, sg), 0.7, 1.5, COL.LDR);
    beam([LD_P0[0], sg * 0.58, LD_P0[1]], [G.E[0], sg * 0.58, G.E[1]], 0.06, 0.1, COL.LDR);            // boom
    beam([G.E[0], sg * 0.58, G.E[1]], [G.F[0], sg * 0.58, G.F[1]], 0.06, 0.09, COL.LDR);              // stick
    const lpArm1 = parts.length;                                                                      // pomo + varsi päättyvät tähän
    box(G.E[0] - 0.12, G.E[0] + 0.12, ...sv(0.52, 0.66, sg), G.E[1] - 0.12, G.E[1] + 0.12, COL.LDR);   // knee joint
    const cyl0 = parts.length, a = onB(0.2), b = onS(0.5);
    beam([0.1, sg * 0.5, 0.8], [a[0], sg * 0.5, a[1] - 0.12], 0.04, 0.05, COL.CYL);                    // boom cylinder
    beam([a[0], sg * 0.5, a[1] - 0.12], [b[0], sg * 0.5, b[1] + 0.05], 0.03, 0.04, COL.CYL);          // plate cylinder
    // the loader arm on the side nearer to the viewer lies in front of the exhaust stack
    const near = depth(W(1.0, sg * 0.58, 1.8)) > depth(W(1.05, 0.35, 1.8));
    if (near) for (let i = lp0 + 1; i < parts.length; i++) parts[i].k = Math.max(parts[i].k, stackK + 0.05);
    if (near) { let ak = 1e9; for (let i = lp0 + 1; i < lpArm1; i++) ak = Math.min(ak, parts[i].k); for (let i = cyl0; i < parts.length; i++) parts[i].k = Math.min(parts[i].k, ak - 0.02); }   // lähempi harmaa sylinteri jää mustan pomon/varren alle (päättyy siihen)
  }
  frontToolParts(K, parts, T.fr, T.bl, T.bb, T.load, T.pile);      // puskulevy tai kauha (ptool.js)
  if (T.rr === 'blower') blowerParts(K, T.bw, T.chute);            // rear blower
  else box(-1.95, -1.7, -0.1, 0.1, 0.45, 0.6, COL.DK);              // vetokoukku (peräkärrylle)
}
