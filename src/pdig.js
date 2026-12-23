/* ================= MAAN KAIVUU (Tietyö): kaivuri kaivaa hiekkakentälle kuopan, sama kohta syvenee ================= */
// Kaivuri kaivaa maata, kun kauha laskeutuu paljaalle hiekalle (ei kivikasaan, lohkareeseen, tielle, nurmelle eikä muiden kuoppien tai koneiden päälle).
// Jokainen kauhallinen antaa multapalloja ja kasvattaa kuoppaa DIGS-portaan kerrallaan. Kuoppa täyttyy kuten muutkin: kaada siihen multaa tai soraa.
const DIGS = [{ r: 0.8, d: 0.34, cap: 14 }, { r: 1.0, d: 0.44, cap: 24 }, { r: 1.15, d: 0.52, cap: 34 }, { r: 1.28, d: 0.6, cap: 44 }];
const DIG_RM = DIGS[DIGS.length - 1].r, DIG_MAX = 10;        // suurin säde; kaivettuja kuoppia enintään (vanhin häviää)
const digPool = [];                                          // poistettujen kuoppien canvasit uusiokäyttöön (GL-atlas ei kasva)

function closeHole(H) {                                      // kuoppa umpeen: sisällä olevat pallot katoavat täytteeseen
  H.done = true; H.t = time;
  balls = balls.filter(b => !(b.st === 'rest' && Math.hypot(b.x - H.x, b.y - H.y) < H.r + 0.05));
}
function dropHole(H) { if (!H.done) closeHole(H); HOLES.splice(HOLES.indexOf(H), 1); digPool.push(H); }
function digReset() { for (const H of HOLES.filter(q => q.dug)) dropHole(H); }
function digFree(x, y, r, self) {                            // mahtuuko r-säteinen kuoppa tähän
  roadAt(x, y); if (RD < HW + r * 1.15 + 0.1 || gEdge(x, y) < r + 0.3) return false;
  if (Math.hypot(x - PILE.x, y - PILE.y) < 1.7 + r || Math.hypot(x - CR_DROP[0], y - CR_DROP[1]) < 1.9 + r) return false;
  for (const H of HOLES) if (H !== self && !H.done && Math.hypot(x - H.x, y - H.y) < H.r + r + 0.15) return false;
  const k = r * 0.45 + 0.12, q = { x, y, h: 0, rect: [-k, k, k] };
  for (const m of machines) if (hits(q, m)) return false;    // ei koneen alle
  return !hits(q, { x: CR.x, y: CR.y, h: CR.h, rect: [-3.0, 4.9, 1.0] });
}
function eraseTracks(H) {                                    // renkaanjäljet pois kuopan kohdalta
  const [cx, cy] = gp(H.x, H.y), rx = H.r * 28.3, ry = H.r * 14.15;
  tctx.save(); tctx.globalCompositeOperation = 'destination-out'; tctx.fillStyle = '#000'; tctx.beginPath(); tctx.ellipse(cx, cy, rx, ry, 0, 0, 6.2832); tctx.fill(); tctx.restore();
  glDirty(tracks, cx - rx - 1, cy - ry - 1, rx * 2 + 2, ry * 2 + 2);
}
function digAt(x, y) {                                       // kaivaa kohdan auki tai syventää; palauttaa kuopan, josta multa otetaan, tai null
  let H = null, bd = 1e9;
  for (const q of HOLES) if (!q.done && !q.road) { const d = Math.hypot(x - q.x, y - q.y) - q.r; if (d < 0.45 && d < bd) { bd = d; H = q; } }
  if (H) {
    const n = H.dug ? DIGS[H.lv + 1] : null;
    if (n && digFree(H.x, H.y, n.r, H)) { H.lv++; Object.assign(H, n); paintHole(H); eraseTracks(H); }
    return H;
  }
  if (!digFree(x, y, DIGS[0].r)) return null;
  const dug = HOLES.filter(q => q.dug); if (dug.length >= DIG_MAX) dropHole(dug.find(q => q.done) || dug[0]);
  const s = DIGS[0]; H = makeHole(x, y, s.r, s.d, s.cap, false, DIG_RM, digPool.pop() || null); H.dug = true; H.lv = 0; eraseTracks(H);
  return H;
}
function digStart(E, G) {                                    // kauha on alhaalla: päätetään kaivetaanko maata
  E.dig = 0; const [x, y] = G.loc(EX_BL, 0.05, 0);
  let n = 0; for (const b of balls) if (b.st === 'rest' && Math.hypot(b.x - x, b.y - y) < 0.8) n++;
  if (n >= 8 || rocks.some(r => r.st === 'rest' && Math.hypot(r.x - x, r.y - y) < 1.0)) return;   // kasa tai lohkare: kauhaistaan se
  const H = digAt(x, y); if (!H) return;
  E.dig = EXSLOTS.length; E.digX = x; E.digY = y; rockSnd('small', 0.8);
  for (let i = 0; i < 9; i++) { const a = Math.random() * 6.283; puff(x + Math.cos(a) * 0.4, y + Math.sin(a) * 0.4, 0.1, Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.4 + Math.random() * 0.4, 2.5 + Math.random() * 2, 0.8 + Math.random() * 0.5, 0.7, 0); }
}
function digStep(E, G) {                                     // multa nousee kauhaan pallo kerrallaan
  if (E.state !== 2 || !(E.dig > 0)) return;
  const slot = E.slots.indexOf(null); if (slot < 0 || !ballRoom()) { E.dig = 0; return; }
  E.dig--; const x = E.digX + (Math.random() - 0.5) * 0.7, y = E.digY + (Math.random() - 0.5) * 0.7, z = gz(x, y) + BR;
  const b = { x, y, z, sx: x, sy: y, sz: z, lt: 0, st: 'ebkt', v: slot % 3, vx: 0, vy: 0, vz: 0 };
  E.slots[slot] = b; balls.push(b);
}
function trapped(m) {                                        // tukossa sekä eteen että taakse samassa paikassa: lähin kaivettu kuoppa sortuu umpeen, muuten kone pääsee hetken esteen läpi
  if (m !== active || keys.up === keys.down) return;
  const me = { t: time, x: m.x, y: m.y }, ot = keys.up ? m.trapB : m.trapF; m[keys.up ? 'trapF' : 'trapB'] = me;
  if (!ot || time - ot.t > 5 || Math.hypot(ot.x - m.x, ot.y - m.y) > 0.7) return;
  m.trapF = m.trapB = null;
  let H = null, bd = 4.2; for (const q of HOLES) if (q.dug && !q.done) { const d = Math.hypot(q.x - m.x, q.y - m.y); if (d < bd) { bd = d; H = q; } }
  if (!H) { m.ghost = 1.2; return; }
  closeHole(H);
  for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283; puff(H.x + Math.cos(a) * H.r * 0.6, H.y + Math.sin(a) * H.r * 0.6, 0.1, Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.4, 3, 1, 0.75, 0); }
}
