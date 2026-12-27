/* valokeila: kirkas kärki (lamppu) häipyy sileästi kaukaiseen reunaan. GL: kärkikohtaiset värit; 2D: lineaarigradientti */
const BGLOW = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,175,60,1)'); gr.addColorStop(0.25, 'rgba(255,160,45,0.62)'); gr.addColorStop(0.6, 'rgba(255,140,30,0.18)'); gr.addColorStop(1, 'rgba(255,140,30,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c; })();                // vilkun pehmeä halo
const WLIT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,222,130,1)'); gr.addColorStop(0.2, 'rgba(255,204,100,0.6)'); gr.addColorStop(0.5, 'rgba(255,176,70,0.2)'); gr.addColorStop(0.8, 'rgba(255,160,60,0.05)'); gr.addColorStop(1, 'rgba(255,160,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c; })();                // ikkunan/lampun pehmeä lämmin hehku
function lightTri(a, b, c, css) {
  const m = /rgba?\(([^)]+)\)/.exec(css)[1].split(','), al = +m[3], rgb = m.slice(0, 3).join(','), s0 = `rgba(${rgb},${Math.min(1, al * 2.6)})`, s1 = `rgba(${rgb},0)`;
  if (ctx.fillTriGrad) { ctx.fillTriGrad([a[0], a[1], b[0], b[1], c[0], c[1]], [s0, s1, s1]); return; }
  const g = ctx.createLinearGradient(a[0], a[1], (b[0] + c[0]) / 2, (b[1] + c[1]) / 2); g.addColorStop(0, s0); g.addColorStop(1, s1);
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath(); ctx.fill();
}
/* varjo maahan: pohjan ja valonsuuntaan (dx -0.16·z, dy 0.45·z) siirretyn pohjan kupera kuori; z0..z1 = esineen alareuna ja yläreuna */
function hullShadow(a0, b0, a1, b1, z0, z1) {
  const pts = [], sk = sunK();
  for (const [x, y] of [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]) for (const z of [z0, z1]) pts.push(P([x - 0.16 * sk * z, y + 0.45 * sk * z, 0]));
  const h = hull2(pts);
  ctx.beginPath(); h.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.fill();
}
/* staattiset varjot (rakennukset, puut, lippu) piirretään kerran omaan canvasiin: ei laskentaa joka kehyksessä */
let shadC = null;
function bakeShadows() {
  shadC = mkCanvas(); const ctx = shadC.getContext('2d', { willReadFrequently: !summer }), sx1 = 0.16 * sunK(), sy1 = 0.45 * sunK(), ox = OX, oy = OY; OX = 0; OY = 0; ctx.scale(SRS, SRS);
    ctx.fillStyle = summer ? 'rgba(20,40,34,0.26)' : 'rgb(34,82,172)';
    for (const s of SHAD) {
      if (s.on === (summer ? 'w' : 's')) continue;          // building shadows: hull of the footprint and the footprint shifted away from the light
      if (s.rings) {                                       // puun varjo: kehät eri korkeuksilla ja latvan kärki, näiden ympäri vedetty kupera kuori
        const q0 = P([s.x, s.y, 0]); if (q0[0] < -260 || q0[0] > SCW / SRS + 260 || q0[1] < -200 || q0[1] > SCH / SRS + 200) continue;   /* leivotaan koko kartan kokoiselle kankaalle: karsinta kartan, ei ruudun, mukaan */
        const pts = []; for (const [z, r] of s.rings) for (let k = 0; k < 10; k++) { const t = k / 10 * 6.283; pts.push(P([s.x + Math.cos(t) * r - sx1 * z, s.y + Math.sin(t) * r + sy1 * z, 0])); }
        if (s.tip != null) pts.push(P([s.x - sx1 * s.tip, s.y + sy1 * s.tip, 0]));
        const hull = hull2(pts);
        ctx.globalAlpha = s.al || 1; ctx.beginPath(); hull.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; continue;
      }
      if (s.poly) { if (s.al) ctx.globalAlpha = s.al; ctx.beginPath(); s.poly.forEach(([x, y, z], i) => { const q = P([x - sx1 * z, y + sy1 * z, 0]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; continue; }
      const [a0, b0, a1, b1] = s.u, dx = -sx1 * s.h, dy = sy1 * s.h, pts = [];
      for (const [x, y] of [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]) { pts.push(P([x, y, 0]), P([x + dx, y + dy, 0])); }
      const hull = hull2(pts);
      ctx.beginPath(); hull.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.fill();
    }
    if (!summer) { ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = 'rgba(0,0,0,0.33)'; ctx.fillRect(0, 0, SCW / SRS, SCH / SRS);
      ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,0.65)'; for (const [a, b, c, d] of footU) { ctx.beginPath(); [[a, b], [c, b], [c, d], [a, d]].forEach(([x, y], k) => { const q = P([x, y, 0]); k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath(); ctx.fill(); }      // sisälattiat eivät sinerry
      ctx.globalCompositeOperation = 'source-over'; }      // talvella varjot yhtenä kerroksena: päällekkäiset pitkät varjot eivät tummene
    // ambient occlusion: a soft dark rim on the ground around every building (nested rings, darkest at the wall)
    ctx.fillStyle = summer ? 'rgba(18,26,66,0.16)' : 'rgba(34,72,150,0.12)';
    for (const s of SHAD) {
      if (s.poly || s.rings || s.ao === false || s.on === (summer ? 'w' : 's')) continue;
      const [a0, b0, a1, b1] = s.u;
      for (let i = 0; i < 7; i++) {
        const d = 0.04 + (6 - i) * 0.09, rr = [[a0 - d, b0 - d], [a1 + d, b0 - d], [a1 + d, b1 + d], [a0 - d, b1 + d]], ii = [[a0, b0], [a0, b1], [a1, b1], [a1, b0]];
        ctx.beginPath(); rr.forEach(([x, y], k) => { const q = P([x, y, 0]); k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath();
        ii.forEach(([x, y], k) => { const q = P([x, y, 0]); k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath();
        ctx.fill('evenodd');
      }
    }
  OX = ox; OY = oy;
}
let beltMach = [], bktBump = 0, LKC = -1e9, EKC = -1e9, camTX = 0, camTY = 0;
/* ennuste: minne kauhan sisältö putoaa, kun kippaus painetaan (sama polku kuin p4.js:n tiputus: vapautuu kun aukko katsoo alas, putoaa lapaa pitkin) */
function dropPred() {
  const E = exc, a = E.j, b = EXP[4], ec = Math.cos(E.h + E.swing), es = Math.sin(E.h + E.swing);
  let x = 0, y = 0, z = 0;
  for (let i = 0; i <= 40; i++) {
    const k = i / 40, G = excGeo(Object.assign({}, E, { j: a.map((v, n) => v + (b[n] - v) * k) }));
    if (G.n[1] < -0.3 || i === 40) { [x, y, z] = G.loc(0.3, 0.2, 0); break; }
  }
  let vx = ec * 0.5, vy = es * 0.5, vz = -0.4;
  const tc = Math.cos(truck.h), ts = Math.sin(truck.h);
  for (let t = 0; t < 4; t += 0.02) {
    vz -= 9 * 0.02; x += vx * 0.02; y += vy * 0.02; z += vz * 0.02;
    if (inHopper(x, y, z)) return { x, y, rz: 2.0, kind: 'hopper' };
    if (truck.tilt < 0.12 && z < BED_HW + 0.35 && z > BED_HW - 0.1) {
      const lu = (x - truck.x) * tc + (y - truck.y) * ts - BED_HU, lv = -(x - truck.x) * ts + (y - truck.y) * tc;
      if (lu > 0.02 && lu < BED_LEN && Math.abs(lv) < BED_V + 0.12) return { x, y, rz: BED_HW + 0.08, kind: 'bed' };
    }
    if (z <= 0) break;
  }
  return { x, y, rz: 0.02, kind: 'ground' };
}
function render() {
  hintStep();
  const snowy = scene === 'snow', winter = snowy && !summer, off = winter ? 's' : 'w', bg0 = winter ? SNOW_BG : snowy ? SUMMER_BG : '#6c8f3e';      // snowy = Mikkola (molemmat vuodenajat)
  ctx.fillStyle = bg0; ctx.fillRect(0, 0, IW, IH);
  OX = Math.round(IW / 2 - camX); OY = Math.round(IH / 2 - camY);
  {                                              // osapikselikamera: kuva piirretään kokonaisilla pisteillä, jäännös siirretään koko canvasta CSS-transformilla (laitteen pikselin tarkkuudella) -> hidas liike ei tökkää
    const d = window.devicePixelRatio || 1, tx = Math.round((IW / 2 - camX - OX) * SC * d) / d, ty = Math.round((IH / 2 - camY - OY) * SC * d) / d, bgc = bg0;
    if (tx !== camTX || ty !== camTY) { camTX = tx; camTY = ty; cv.style.transform = `translate(${tx}px,${ty}px)`; }
    if (stage._bg !== bgc) { stage._bg = bgc; stage.style.backgroundColor = bgc; }
  }
  if (snowy) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(groundS, OX, OY, GW, GH);
    if (summer) drawRiver();
    if (summer) { ctx.drawImage(sideC, OX, OY + 4, GW, GH); ctx.drawImage(sideC, OX, OY + 2, GW, GH); } else snowFlush();      // talvella lumen leikkauspinta ja penkat ovat samassa kuvassa (psnow.js)
    ctx.drawImage(topC, OX, OY, GW, GH);
    if (summer) ctx.drawImage(banksC, OX, OY, GW, GH);
    if (!shadC) bakeShadows();
    ctx.imageSmoothingEnabled = true; ctx.drawImage(shadC, OX, OY, GW, GH); ctx.imageSmoothingEnabled = false;   // rakennusten ja puiden varjot: paistettu kerran
    if (winter) drawSparkles();
    ctx.fillStyle = winter ? 'rgba(34,82,172,0.33)' : 'rgba(30,44,90,0.3)';
    drawStoneShadows();
    drawToolsGround();                                      // traktori, työkalut, peräkärry: varjot ja oranssit/vihreät renkaat
    if (summer) drawReinoGround();
    drawFoxGround(); drawStagGround(); drawTikkaShadows();
    drawRoute();
    if (summer) drawSoilGround();
    drawDavidGround();
  } else {
  ctx.drawImage(ground, OX, OY);
  for (const H of HOLES) ctx.drawImage(H.done ? H.patch : H.spr, OX + H.bx, OY + H.by);
  ctx.drawImage(tracks, OX, OY);

  yardShadows();
  if (active === exc && !(exc.state === 3 && (exc.rock || exc.slots.some(Boolean)))) {      // dashed guide (hidden while the red drop circle is shown) on the ground: where the bucket points
    const a = exc.h + exc.swing, c = Math.cos(a), s = Math.sin(a), q0 = P([exc.x + c * 3.3, exc.y + s * 3.3, 0]), q1 = P([exc.x + c * 7.5, exc.y + s * 7.5, 0]);
    ctx.save(); ctx.strokeStyle = 'rgba(255,250,225,0.9)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.stroke(); ctx.restore();
  }
  ctx.fillStyle = 'rgba(40,30,20,0.3)';
  for (const b of balls) if (b.st === 'fall' && b.z > 0.4) { const q = P([b.x, b.y, 0]); ctx.fillRect(q[0] - 2, q[1] - 1, 5, 2); }
  for (const r of rocks) if (r.st === 'rest' || r.st === 'fall') {
    const q = P([r.x, r.y, 0]), k = r.st === 'rest' ? 1 : 0.7;
    ctx.beginPath(); ctx.ellipse(q[0] + 1, q[1] + 2, 10 * k, 4.5 * k, 0, 0, 6.283); ctx.fill();
  }
  }

  const parts = [];
  beacons = []; lamps = [];
  let tp = null, dp = null, qp = null, mp4 = null, mrI;
  if (snowy) {
    buildTractor(parts); tp = parts.slice();
    if (winter) buildDavid(parts); dp = parts.slice(tp.length); if (winter) buildQuad(parts); else { buildReino(parts); mrI = parts.length; buildMurray(parts); } qp = parts.slice(tp.length + dp.length, mrI); mp4 = mrI ? parts.slice(mrI) : null; if (summer) summerParts(parts); bagParts(parts); foxParts(parts); stagParts(parts); toolParts(parts);
    treeBitParts(parts); tikkaParts(parts);
    for (const t of TREES) {
      const q = P([t.x, t.y, 0]); if (q[0] < -50 || q[0] > IW + 50 || q[1] < -10 || q[1] > IH + 300) continue;
      const b = t.t === 'b';
      { const spr = summer ? summerTree(t) : b ? BARE_L : spruceFor(t), sc = t.s * (b ? 1.0 : 1.05); parts.push({ k: depth([t.x, t.y, 0.2]), deco: { p: [t.x, t.y], spr, ax: spr.width * sc / 2, ay: (spr.height - 4) * sc, sc, fa: t.fa, sway: treeSways(t) ? t : null } }); }
    }
    for (const st of STONES) { if (st.only === 'g' || st.on === off) continue; const q = P([st.x, st.y, 0]); if (q[0] < -180 || q[0] > IW + 180 || q[1] < -120 || q[1] > IH + 120) continue; const s = stoneSprite(st, winter); parts.push({ k: st.x + st.y + 0.3, deco: { p: [st.x, st.y], spr: s.c, ax: s.ox, ay: s.oy, sc: 1 } }); }
    for (const list of [MINT, MPARTS]) for (const mp of list) {
      if (mp.on === off || mp.chim && CHIM.a < 0.02) continue;
      if (mp.bi !== undefined) { const ca = HB[mp.bi].a; if (mp.vis === 'full' || mp.vis === 'roof' ? ca > 0.5 : ca <= 0.5) continue; mp._fa = mp.side === 'W' && active.x < HB[mp.bi].x0 || mp.side === 'N' && active.y < HB[mp.bi].y0; }   // a far wall is see-through when the tractor is outside it
      const q = P(mp.c), r = mp.rad * TW + 20;
      if (q[0] > -r && q[0] < IW + r && q[1] > -r - 90 && q[1] < IH + r + 90) parts.push(mp);
    }
  } else {
    const mr = [];
    for (const [m, f] of [[loader, buildLoader], [truck, buildTruck], [exc, buildExc]]) { const i0 = parts.length; f(parts); mr.push([m, i0, parts.length]); }
    PJ[1] = CR.shake > 0 ? Math.round(Math.sin(time * 70) * Math.min(1, CR.shake) * 1.4) : 0;
    const cr0 = parts.length;
    buildCrusher(parts);
    PJ[1] = 0;
    beltMach = mr.filter(([m]) => { const c = Math.cos(CR.h), sn = Math.sin(CR.h), dx = m.x - CR.x, dy = m.y - CR.y, u = dx * c + dy * sn, v = -dx * sn + dy * c; return u > 1.9 && u < 7.4 && Math.abs(v) < 2.6; });
    // bucket parts nearer to the viewer than the bucket centre are drawn after the rocks inside it, the rest before them
    const roles = flag => { const ps = parts.filter(q => q[flag]); if (!ps.length) return -1e9; let kc = 0; for (const q of ps) kc += q.k; kc /= ps.length;
      for (const q of ps) { if (q.flr) q.k = Math.min(q.k, kc - 0.3); else if (q.k > kc + 0.02) q.k = Math.max(q.k, kc + 0.1); else q.k = Math.min(q.k, kc - 0.1); } return kc; };
    LKC = roles('bkt'); EKC = roles('ebk');
    // the excavator bucket over the feed hopper is drawn on top of the hopper walls, so the open shaft stays visible
    { let hk = -1e9, hkAll = -1e9, ek = 1e9, ekMax = -1e9;
      for (const q of parts) { if (q.hop) { hkAll = Math.max(hkAll, q.k); if (!q.nw) hk = Math.max(hk, q.k); } if (q.ebk) { ek = Math.min(ek, q.k); ekMax = Math.max(ekMax, q.k); } }
      const c = Math.cos(CR.h), sn = Math.sin(CR.h), G = excGeo(exc), loc = (a, b) => { const p = G.loc(a, b, 0), dx = p[0] - CR.x, dy = p[1] - CR.y; return [dx * c + dy * sn, -dx * sn + dy * c, p[2]]; };
      const tp = loc(EX_BL, 0), md = loc(0.3, 0.2), near = hu => hu > -3.6 && hu < -0.8;
      if (hk > -1e8 && ek < 1e9 && (near(tp[0]) && Math.abs(tp[1]) < 1.5 || near(md[0]) && Math.abs(md[1]) < 1.5)) {
        const inside = md[0] > -3.0 && md[0] < -1.1 && Math.abs(md[1]) < 1.0 && md[2] < 2.1;      // the bucket is in the shaft: the near wall hides its lower part
        const ref = inside ? hk : hkAll;
        if (ref + 0.02 > ek) { const bump = ref - ek + 0.02; for (const q of parts) if (q.ebk) q.k += bump; EKC += bump; ekMax += bump; }
        if (inside) for (const q of parts) if (q.nw && q.k <= ekMax) q.k = ekMax + 0.02;
      } }
    // a bucket raised towards the crusher is drawn completely on top of it (a lowered one stays behind it)
    bktBump = 0;
    if (loader.alpha > 0.3 && Math.hypot(loader.x - CR.x, loader.y - CR.y) < 10) {
      let crK = -1e9, bk = 1e9; for (let i = cr0; i < parts.length; i++) crK = Math.max(crK, parts[i].k);
      for (const q of parts) if (q.bkt) bk = Math.min(bk, q.k);
      if (bk < 1e9 && crK > bk) { bktBump = crK - bk + 0.02; for (const q of parts) if (q.bkt) q.k += bktBump; LKC += bktBump; }
    }
  }
  // headlight pools on the ground, under everything standing
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const l of lamps) {
    lightTri(P(l.g0), P(l.g1), P(l.g2), l.col || (winter ? 'rgba(255,226,140,0.07)' : 'rgba(255,236,170,0.07)'));
  }
  ctx.restore();
  if (!snowy) {
    for (const b of balls) parts.push({ k: b.st === 'bkt' && LKC > -1e8 ? LKC : b.st === 'ebkt' && EKC > -1e8 ? EKC : depth([b.x, b.y, b.z]) + 0.05, ball: b });
    for (const r of rocks) parts.push({ k: r.st === 'lbkt' && LKC > -1e8 ? LKC : r.st === 'ebkt' && EKC > -1e8 ? EKC : depth([r.x, r.y, r.z]) + (r.st === 'lbkt' || r.st === 'ebkt' ? 0.45 : 0.05), rock: r });
    { const bp = parts.filter(q => q.bedP), fl = parts.find(q => q.bedFl), sk = parts.find(q => q.stk);    // lavan pohja, kivet ja piippu oikeaan järjestykseen
      if (fl) {
        const k0 = fl.k; let wk = -Infinity; for (const q of parts) if (q.chw) wk = Math.max(wk, q.k);
        const F = Math.max(k0, wk + 0.01); fl.k = F;                          // pohja piirtyy renkaiden ja alustan päälle (niiden yläpinta ei näy lavalla)
        let ik = -Infinity;
        for (const q of parts) if ((q.rock && q.rock.st === 'bed') || (q.ball && q.ball.st === 'bed')) { q.k = Math.max(q.k, F + 0.02); ik = Math.max(ik, q.k); }
        for (const q of bp) if (q !== fl && q.k > k0) q.k = Math.max(q.k, F + 0.01, ik + 0.01);   // lähempi laita ja päätylauta piirtyvät kivien päälle
        if (sk && sk.k < k0) { let mk = Infinity; for (const q of bp) mk = Math.min(mk, q.k); sk.k = Math.min(sk.k, mk - 0.01); }   // piippu on lavan takana
      } }
    for (const d of DECO) parts.push({ k: depth([d.p[0], d.p[1], 0.2]), deco: d });
  }
  for (const k of dustP) parts.push({ k: k.x + k.y + 0.3 * k.z + 0.2, puff: k });
  if (snowy) for (const f of flakes) parts.push({ k: f.x + f.y + 0.3 * f.z, flake: f });     // thrown snow is sorted with the buildings, so roofs cover it
  if (winter) { bankParts(parts); wallSnowParts(parts); }
  // a machine parked under the conveyor never hides it: the raised part of the belt is drawn over the machine
  if (!snowy && beltMach.length) {
    let top = -1e9, lo = 1e9;
    for (const [, i0, i1] of beltMach) for (let i = i0; i < i1; i++) top = Math.max(top, parts[i].k);
    for (const q of parts) if (q.bu >= 1.9) lo = Math.min(lo, q.k);
    const c = Math.cos(CR.h), sn = Math.sin(CR.h);
    const under = o => { const dx = o.x - CR.x, dy = o.y - CR.y, u = dx * c + dy * sn, v = -dx * sn + dy * c; return u > 1.9 && u < 7.4 && Math.abs(v) < 2.6; };
    for (const q of parts) { const o = q.ball || q.rock; if (o && o.st !== 'belt' && o.st !== 'fall' && under(o)) top = Math.max(top, q.k); }
    const dk = top + 0.02 - lo;
    if (dk > 0) for (const q of parts) if (q.bu >= 1.9 || (q.ball && q.ball.st === 'belt')) q.k += dk;
  }
  parts.sort((a, b) => a.k - b.k);
  ctx.lineWidth = 1; ctx.lineJoin = 'round';
  for (const p of parts) {
    if (p.puff) { const k = p.puff, f = k.age / k.life, r = k.sz * k.sc + f * k.grow, q = P([k.x, k.y, k.z]); ctx.globalAlpha = k.a * (1 - f) * Math.min(1, k.age * 8); ctx.drawImage(dustSpr[k.kind === 1 && winter && inSun(k.x, k.y) ? 3 : k.kind], q[0] - r, q[1] - r, r * 2, r * 2); ctx.globalAlpha = 1; continue; }
    if (p.flake) { const f = p.flake, q = P([f.x, f.y, f.z]), sz = f.d ? 1 : 2; ctx.fillStyle = f.g ? f.c ? '#8fbf4a' : '#5f9434' : summer ? f.c ? '#62503f' : '#3a2c22' : inSun(f.x, f.y) ? f.c ? '#ffffff' : '#a9c4ea' : f.c ? '#c4d5ee' : '#8fabd6'; ctx.fillRect(q[0], q[1], sz, sz); continue; }
    if (p.bank) { const b = p.bank; ctx.drawImage(banksC, b[0], b[1], b[2], b[3], OX + b[0] / SRS, OY + b[1] / SRS, b[2] / SRS, b[3] / SRS); continue; }
    if (p.wsn) { drawWallSnow(p.wsn); continue; }
    if (p.wp) {
      const fa = p._fa, ra = p.chim ? CHIM.a : p.rb !== undefined ? 1 - 0.65 * (HB[p.rb].fa || 0) : 1; if (fa) ctx.globalAlpha = 0.4; else if (ra < 1) ctx.globalAlpha = ra;
      for (const pl of p.polys) {
        if (pl.on === off) continue;
        const w = pl.w; ctx.fillStyle = ctx.strokeStyle = !winter && pl.sc || pl.col; ctx.beginPath();
        for (let i = 0; i < w.length; i++) { const q = P(w[i]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
        ctx.closePath(); ctx.fill(); if (!fa && ra > 0.99) ctx.stroke();
      }
      if (fa || ra < 1) ctx.globalAlpha = 1;
      continue;
    }
    if (p.rock) { const q = P([p.rock.x, p.rock.y, p.rock.z]); ctx.drawImage(ROCKSPR[p.rock.s], q[0] - 12, q[1] - 13); continue; }
    if (p.sb) { const q = P(p.sb); ctx.drawImage(summer ? SOILB : SNOWB, q[0] - 4, q[1] - 6, 9, 7); continue; }
    if (p.tbit) { drawTreeBit(p.tbit); continue; }
    if (p.tikka) { tikat.draw(ctx, p.tikka); continue; }
    if (p.deco) { const q = P([p.deco.p[0], p.deco.p[1], p.deco.z || 0]); const sc = p.deco.sc || 1; if (p.deco.sway) { drawTreeSway(p.deco.sway, p.deco.spr, q[0] - p.deco.ax, q[1] - p.deco.ay, sc); continue; } if (p.deco.fa) ctx.globalAlpha = 1 - TSW.FADE * p.deco.fa; ctx.drawImage(p.deco.spr, q[0] - p.deco.ax, q[1] - p.deco.ay, p.deco.spr.width * sc, p.deco.spr.height * sc); ctx.globalAlpha = 1; continue; }
    if (p.ball) {
      const b = p.ball, q = P([b.x, b.y, b.z]);
      if (q[0] > -10 && q[1] > -10 && q[0] < IW + 10 && q[1] < IH + 10) {
        const H = b.z < BR - 0.01 ? holeAt(b.x, b.y) : null;
        if (H) {                                    // the near rim hides gravel deep in a hole
          ctx.save(); ctx.beginPath();
          H.rim.forEach((r, i) => { const s2 = P(r); i ? ctx.lineTo(s2[0], s2[1]) : ctx.moveTo(s2[0], s2[1]); });
          ctx.closePath(); ctx.clip(); ctx.drawImage(BALLSPR[b.v], q[0] - 3, q[1] - 3); ctx.restore();
        } else ctx.drawImage(BALLSPR[b.v], q[0] - 3, q[1] - 3);
      }
      continue;
    }
    for (const pl of p.polys) {
      const q = pl.pts; ctx.fillStyle = ctx.strokeStyle = pl.col;
      ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]);
      for (let i = 1; i < q.length; i++) ctx.lineTo(q[i][0], q[i][1]);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  for (const [m, ps] of [[tractor, tp], [david, dp], [winter ? quad : reino, qp], [murray, mp4]]) if (snowy && ps && (occludedAt(m.x, m.y, 1.2) || occludedAt(m.x, m.y, 2.4))) {   // a building is in the way: show the tractor through it
    ctx.globalAlpha = 0.55;
    for (const p of ps) if (p.polys) for (const pl of p.polys) {
      const q = pl.pts; ctx.fillStyle = ctx.strokeStyle = pl.col; ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]);
      for (let i = 1; i < q.length; i++) ctx.lineTo(q[i][0], q[i][1]);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (snowy) { foxGhost(); stagGhost(); if (summer) drawSwifts(); }
  // excavator (drawn over the ground pile): with a loaded, raised bucket the next press dumps it - show where it will land
  if (!snowy && exc.state === 3 && (exc.rock || exc.slots.some(Boolean))) {
    const R0 = 0.95, dpr = dropPred(), dp = [dpr.x, dpr.y], rz = dpr.rz;
    const okDrop = dpr.kind !== 'ground' || HOLES.some(H => !H.done && Math.hypot(dp[0] - H.x, dp[1] - H.y) < H.r + 0.3);   // lavalla, murskaimen aukossa tai kuopan päällä: vihreä
    const rc = okDrop ? '40,190,70' : '235,40,36';
    ctx.save(); ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.lineDashOffset = -time * 14; ctx.strokeStyle = `rgba(${rc},0.97)`; ctx.fillStyle = `rgba(${rc},0.2)`;
    ctx.beginPath(); for (let i = 0; i <= 28; i++) { const an = i / 28 * 6.283, q = P([dp[0] + Math.cos(an) * R0, dp[1] + Math.sin(an) * R0, rz]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  const SPC = ['#fff6b0', '#ffd866', '#ff9a3c', '#ffffff', '#d9d2c2', '#a89f8e'];
  for (const k of sparks) { const q = P([k.x, k.y, k.z]), d = k.c >= 4; ctx.globalAlpha = d ? Math.min(1, k.life * 1.4) : 1; ctx.fillStyle = SPC[k.c]; ctx.fillRect(q[0] - 1, q[1] - 1, d ? 3 : 2, d ? 3 : 2); }
  ctx.globalAlpha = 1;
  if (winter) drawSnowfall();
  // beacon light: flashing halo, then a rotating beam
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const glow = (q, r, a) => { const R = r * 1.9; ctx.globalAlpha = Math.min(1, a * 1.6); ctx.drawImage(BGLOW, q[0] - R, q[1] - R, R * 2, R * 2); ctx.globalAlpha = 1; };   // pehmeä halo: säteisgradienttisprite
  if (winter) for (const g of WGLOW) {                                        // ikkunoiden ja lamppujen hehku: leveä himmeä + tiivis kirkkaampi kerros
    const q = P(g.p), u = Math.abs(P([g.p[0], g.p[1], g.p[2] + 1])[1] - q[1]);
    if (q[0] < -40 || q[1] < -40 || q[0] > IW + 40 || q[1] > IH + 40) continue;
    const R1 = g.r * u * 4.2, R2 = g.r * u * 1.9;
    ctx.globalAlpha = 0.3 * g.a; ctx.drawImage(WLIT, q[0] - R1, q[1] - R1, R1 * 2, R1 * 2);
    ctx.globalAlpha = 0.6 * g.a; ctx.drawImage(WLIT, q[0] - R2, q[1] - R2, R2 * 2, R2 * 2);
    ctx.globalAlpha = 1;
  }
  for (const bc of beacons) {
    const q = P(bc.p);
    if (bc.mode === 'steady') { glow(q, 4, 0.3); continue; }
    if (bc.mode === 'flash') { if (bc.on) { glow(q, 9, 0.25); glow(q, 5, 0.45); } continue; }
    const a = bc.ang, Lr = 1.9, sp = 0.24, e1 = P([bc.p[0] + Math.cos(a - sp) * Lr, bc.p[1] + Math.sin(a - sp) * Lr, bc.p[2]]),
      e2 = P([bc.p[0] + Math.cos(a + sp) * Lr, bc.p[1] + Math.sin(a + sp) * Lr, bc.p[2]]);
    lightTri(q, e1, e2, 'rgba(255,150,30,0.2)');
    glow(P([bc.p[0] + Math.cos(a) * 0.08, bc.p[1] + Math.sin(a) * 0.08, bc.p[2]]), 3, 0.6);
  }
  for (const l of lamps) {
    const q = P(l.p);
    ctx.fillStyle = l.dot || 'rgba(255,240,190,0.35)'; ctx.beginPath(); ctx.arc(q[0], q[1], l.r || 3, 0, 6.283); ctx.fill();
  }
  ctx.restore();
  for (const k of smoke) {                       // pehmeä pakokaasu: säteisgradienttisprite, kasvaa ja haalenee
    const q = P([k.x, k.y, k.z]), f = k.age / k.life, r = k.sz * 1.7 + f * 10, spr = smokeSpr[Math.min(SMK_N - 1, (f * SMK_N) | 0)];
    ctx.globalAlpha = Math.min(1, k.a * 1.05) * (1 - f * f) * Math.min(1, k.age * 5);
    ctx.drawImage(spr, q[0] - r, q[1] - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
  if (snowy) drawHoldBar();                    // irroitus-palkki
  if (active !== david) drawPointer(active);   // Davidilla ei pientä osoitinnuolta (säkki- ja ovinuolet riittävät)
  if (snowy) drawDavidGuide();
  if (snowy && summer) drawSoilGuide();
  drawCelebration();
}

const dustSpr = [[232, 214, 178], [234, 242, 255], [150, 190, 90], [255, 252, 240]].map(([r, g, b]) => {      // hiekan- ja lumenvärinen pehmeä pilvi
  const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'), gr = x.createRadialGradient(24, 24, 0, 24, 24, 24);
  gr.addColorStop(0, `rgba(${r},${g},${b},0.9)`); gr.addColorStop(0.5, `rgba(${r},${g},${b},0.45)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, 48, 48); return c;
});
const SMK_N = 5, smokeSpr = [];
for (let i = 0; i < SMK_N; i++) {              // tumma -> vaaleampi harmaa, reunat pehmeät
  const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d');
  const t = i / (SMK_N - 1), v = Math.round(24 + t * 56), gr = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  gr.addColorStop(0, `rgba(${v},${v},${v + 6},0.95)`); gr.addColorStop(0.45, `rgba(${v},${v},${v + 6},0.55)`); gr.addColorStop(1, `rgba(${v},${v},${v + 6},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 48, 48); smokeSpr.push(c);
}
/* ---------- levels and the start menu ---------- */
const hint = document.getElementById('hint');
const HINT_SNOW = '<b>← → ↑ ↓</b> ajaminen · <b>välilyönti</b> työkalu / vaihto · <b>pidä pohjassa</b> irrota · <b>Del&nbsp;PgDn</b> lingon suunta · <b class="num">1 2 3</b> kone · <b>M</b> valikko';
const HINT_DAVID_RR = '<b>← → ↑ ↓</b> ajaminen · <b>välilyönti</b> kippaa · <b>pidä pohjassa</b> irrota · <b>Del&nbsp;PgDn</b> lingon suunta · <b class="num">1 2 3</b> kone · <b>M</b> valikko';
const HINT_DAVID = '<b>← → ↑ ↓</b> ajaminen · <b>välilyönti</b> poimi / laske · <b>pidä pohjassa</b> irrota · <b>Del&nbsp;PgDn</b> kääntö · <b class="num">1 2 3</b> kone · <b>M</b> valikko';
const HINT_QUAD_RR = '<b>← → ↑ ↓</b> ajaminen · <b>välilyönti</b> kippaa · <b>pidä pohjassa</b> irrota · <b class="num">1 2 3</b> vaihtaa konetta · <b>M</b> valikko';
const HINT_QUAD = '<b>← → ↑ ↓</b> ajaminen · <b>välilyönti</b> kärry kiinni · <b class="num">1 2 3</b> vaihtaa konetta · <b>M</b> valikko';
const hintYard = m => '<b>← → ↑ ↓</b> ajaminen · <b>välilyönti</b> ' + (m === truck ? 'lava' : m === exc ? 'kaiva / tiputa' : 'kauha') + (m === exc ? ' · <b>Del&nbsp;PgDn</b> tornin kääntö' : '') + ' · <b class="num">1 2 3</b> vaihtaa konetta · <b>M</b> valikko';
let hintKey = '';
function hintStep() { if (active === quad) document.body.classList.toggle('quadact', !!quad.rr || ringInfo(quad).some(r => r.near));   // toimintonappi näkyy vain kun kärry on kiinni tai lähellä
  if (scene === 'snow' && summer) { const k = 'S' + active.kind + (active.rr || ''); if (k !== hintKey) { hintKey = k; hint.innerHTML = summerHint(); } return; }
  const k = scene === 'snow' ? (active === quad ? 'snowQ' + (quad.rr || '') : active === david ? 'snowD' + (david.rr || '') : 'snow') : String(machines.indexOf(active)); if (k === hintKey) return; hintKey = k; hint.innerHTML = scene === 'snow' ? (active === quad ? (quad.rr ? HINT_QUAD_RR : HINT_QUAD) : active === david ? (david.rr ? HINT_DAVID_RR : HINT_DAVID) : HINT_SNOW) : hintYard(active); }
hint.innerHTML = hintYard(active);
let lastYard = null;
function setScene(s0) {                             // 'yard', 'snow' (Mikkolan talvi) tai 'summer' (Mikkolan kesä: scene on 'snow' ja summer true)
  const su = s0 === 'summer', s = su ? 'snow' : s0;
  if (s === scene && (s !== 'snow' || su === summer)) return;
  for (const k in keys) keys[k] = 0;
  if (MUS.on) { MUS.on = false; musicBtn(); }
  { const my = s === 'snow' ? MSY : 60; M = s === 'snow' ? MS : 60; GW = (M + my) * TW / 2; GH = (M + my) * TH / 2; GOX = M * TW / 2; }           // the Mikkola world is twice as wide as the pit
  if (s === 'snow') { if (scene === 'yard') lastYard = active; scene = 'snow'; setSeason(su); setActive(su ? reino : tractor); }      // kesällä aloitetaan Reinolla
  else { scene = 'yard'; setActive(machines.includes(lastYard) ? lastYard : loader); }
  const sn = scene === 'snow';
  document.body.classList.toggle('snowmode', sn); document.body.classList.toggle('summer', sn && summer);
  if (RT.win >= 0) { RT.win = -2; RT.sparks.length = RT.rockets.length = 0; }   // ilotulitus ei jatku toisessa kentässä
  camInit = false;
  ZOOM = sn ? 0.8 : 1; resize();
  hintKey = ''; hintStep();
  const lbl = sn ? ['Käännä puhallusta vasemmalle', 'Käännä puhallusta oikealle'] : ['Käännä tornia vasemmalle', 'Käännä tornia oikealle'];
  document.getElementById('swlb').setAttribute('aria-label', lbl[0]); document.getElementById('swrb').setAttribute('aria-label', lbl[1]);
  if (!(sn && summer)) document.getElementById('act').setAttribute('aria-label', sn ? 'Vaihda työkalu: linko, ei työkaluja tai puskulevy' : 'Kauha tai lava');
}

/* ---------- input ---------- */
let hinted = false;
function firstInput() { audio(); if (!hinted && isTouch) { hinted = true; setTimeout(() => hint.classList.add('gone'), 4000); } }
/* start screen: the first tap unlocks sound, so the engine is heard as soon as a machine can be driven */
let started = false;
const startEl = document.getElementById('start');
function crank() {
  if (!AC) return; const t = AC.currentTime;
  const o = AC.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(18, t); o.frequency.linearRampToValueAtTime(34, t + 0.5); o.frequency.exponentialRampToValueAtTime(60, t + 0.9);
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320;
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.08);
  g.gain.setValueAtTime(0.16, t + 0.75); g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
  o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + 1.25);
}
const cards = [...document.querySelectorAll('.card')];
function startLevel(lv, el) {
  if (started) return;
  firstInput();                                        // unlock the sound inside the tap itself
  const go = () => { setScene(lv); started = true; startEl.hidden = true; el && el.classList.remove('load'); crank(); };
  if (lv !== 'yard' && !LAYERS[lv]) { el && el.classList.add('load'); setTimeout(go, 50); } else go();
}
function showMenu() {
  if (!started) return;
  started = false; startEl.hidden = false; for (const k in keys) keys[k] = 0;
  if (AC) AC.suspend();                                // valikossa on hiljaista ja peli odottaa (frame)
  const c = cards[scene === 'snow' ? summer ? 2 : 1 : 0]; if (c) c.focus();
}
const cardNav = d => cards[(Math.max(0, cards.indexOf(document.activeElement)) + d + cards.length) % cards.length].focus();
cards.forEach(c => c.addEventListener('click', () => startLevel(c.dataset.lv, c)));
{ const b = document.getElementById('musbtn'), go = () => { firstInput(); musicToggle(); };      // pointerdown: toimii myös kun toinen sormi on ajonapilla
  b.addEventListener('pointerdown', e => { e.preventDefault(); go(); }); b.addEventListener('click', e => { b.blur(); if (e.detail === 0) go(); }); }
document.getElementById('menubtn').addEventListener('click', e => { e.currentTarget.blur(); showMenu(); });
cards[0].focus();
function pickMachine(i) { firstInput(); if (scene === 'snow') { if (snowMachines[i]) setActive(snowMachines[i]); return; } setActive(machines[i]); }
const KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Delete: 'swl', PageDown: 'swr' };
addEventListener('keydown', e => {
  if (!started) {
    const fi = cards.indexOf(document.activeElement);
    if (e.key === '1' || e.key === '2' || e.key === '3') { e.preventDefault(); startLevel(cards[+e.key - 1].dataset.lv, cards[+e.key - 1]); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); cardNav(e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); const c = cards[fi < 0 ? 0 : fi]; startLevel(c.dataset.lv, c); }
    return;
  }
  if ((e.key === 'm' || e.key === 'M') && mowing()) { e.preventDefault(); firstInput(); if (!e.repeat) musicToggle(); return; }      // Reinolla M = musiikki, valikko Escillä
  if (e.key === 'Escape' || e.key === 'm' || e.key === 'M') { e.preventDefault(); showMenu(); return; }
  if (KEYMAP[e.key]) { keys[KEYMAP[e.key]] = 1; e.preventDefault(); firstInput(); }
  else if (e.code === 'Space' || e.key === ' ') { e.preventDefault(); firstInput(); if (!e.repeat) actPress(); }
  else if (e.key === 'Tab' || e.key === 'Enter') { e.preventDefault(); firstInput(); if (!e.repeat) nextMachine(); }
  else if (e.key === '1' || e.key === '2' || e.key === '3') pickMachine(+e.key - 1);
});
addEventListener('keyup', e => { if (KEYMAP[e.key]) { keys[KEYMAP[e.key]] = 0; e.preventDefault(); } else if (e.code === 'Space' || e.key === ' ') actRelease(); });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; AH.on = false; AH.bar = 0; });

// tap or click a machine to drive it
cv.addEventListener('pointerdown', e => {
  firstInput();
  const r = cv.getBoundingClientRect(), ix = (e.clientX - r.left) / r.width * IW, iy = (e.clientY - r.top) / r.height * IH;
  let best = null, bd = 60;
  for (const m of scene === 'snow' ? snowMachines : machines) {
    const q = P([m.x, m.y, 1.0]), d = Math.hypot(q[0] - ix, q[1] - iy);
    if (d < bd) { bd = d; best = m; }
  }
  if (best) setActive(best);
});

for (const el of document.querySelectorAll('.btn[data-k]')) {
  const k = el.dataset.k;
  const on = e => { e.preventDefault(); firstInput(); keys[k] = 1; el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (_) {} };
  const off = () => { keys[k] = 0; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on);
  el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
}
/* ohjauspalkki: sormen paikka palkilla = ohjauskulma portaattomasti, irrotus palauttaa keskelle. Sormi saa liukua palkin ulkopuolelle */
{
  const bar = document.getElementById('steer'), knob = document.getElementById('knob'), DEAD = 0.07; let pid = null;
  const put = (v, px) => { keys.barAxis = v; knob.style.transform = px ? `translateX(${px.toFixed(1)}px)` : ''; bar.setAttribute('aria-valuenow', Math.round(v * 100)); };
  const move = e => {
    if (e.pointerId !== pid) return;
    const r = bar.getBoundingClientRect(), half = Math.max(1, (bar.clientWidth - knob.offsetWidth) / 2 - 3), t = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / half)), a = Math.abs(t);
    put(a < DEAD ? 0 : Math.sign(t) * (a - DEAD) / (1 - DEAD), t * half);
  };
  const free = () => { pid = null; bar.classList.remove('on'); put(0, 0); }, off = e => { if (e.pointerId === pid) free(); };
  bar.addEventListener('pointerdown', e => { e.preventDefault(); if (pid !== null) return; firstInput(); pid = e.pointerId; bar.classList.add('on'); try { bar.setPointerCapture(pid); } catch (_) {} move(e); });
  bar.addEventListener('pointermove', move);
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) bar.addEventListener(ev, off);
  addEventListener('blur', free); document.addEventListener('visibilitychange', free);
}
[...mbtns, ...sbtns].forEach((b, i) => {
  b.addEventListener('pointerdown', e => { e.preventDefault(); pickMachine(b.dataset.s !== undefined ? +b.dataset.s : +b.dataset.m); b.classList.add('on'); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => b.classList.remove('on'));
});
const act = document.getElementById('act');
act.addEventListener('pointerdown', e => { e.preventDefault(); firstInput(); actPress(); act.classList.add('on'); });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) act.addEventListener(ev, () => { act.classList.remove('on'); actRelease(); });
/* aloita alusta: nappia pidetään pohjassa sekunti, ettei vahinkonapautus pyyhi kaikkea */
{
  const rb = document.getElementById('reset'); let ht = 0;
  const off = () => { clearTimeout(ht); ht = 0; rb.classList.remove('hold'); };
  rb.addEventListener('pointerdown', e => { e.preventDefault(); off(); if (!started) return; rb.classList.add('hold'); ht = setTimeout(() => { off(); if (scene === 'snow') resetSnow(); else reset(); }, 1100); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) rb.addEventListener(ev, off);
}
/* taustalle siirtyminen: äänet hiljaa ja napit irti */
document.addEventListener('visibilitychange', () => {
  for (const k in keys) keys[k] = 0; AH.on = false; AH.bar = 0;
  if (!AC) return; if (document.hidden) AC.suspend(); else if (started) AC.resume();
});
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());

/* ---------- gamepad (standard mapping) ----------
   Writes into the same `keys` as keyboard and touch, but only when the pad's own state changes,
   so the three input devices can be mixed freely. */
const GP_DEAD = 0.15, GP_TRIG = 0.1;
let gpHeld = {}, gpPrev = { start: 0, back: 0, face: 0, nav: 0 };
const gpDead = v => Math.abs(v) < GP_DEAD ? 0 : v;
const gpAnalog = v => Math.abs(v) < GP_DEAD ? 0 : Math.sign(v) * Math.min(1, (Math.abs(v) - GP_DEAD) / (1 - GP_DEAD));   // rescaled so the stick starts smoothly from 0 after the deadzone
function gpSet(k, on) { on = on ? 1 : 0; if ((gpHeld[k] || 0) === on) return; gpHeld[k] = on; keys[k] = on; if (on) firstInput(); }
function gpPoll() {
  let pad = null;
  try { for (const g of (navigator.getGamepads ? navigator.getGamepads() : [])) if (g && g.connected && g.mapping === 'standard') { pad = g; break; } } catch (_) {}
  if (!pad) { if (gpPrev.face) actRelease(); gpHeld = {}; keys.steerAxis = keys.swAxis = 0; gpPrev = { start: 0, back: 0, face: 0, nav: 0 }; return; }
  const b = i => { const x = pad.buttons[i]; return x ? (x.pressed || x.value > GP_TRIG ? 1 : 0) : 0; };
  const ax = i => gpDead(pad.axes[i] || 0);
  const start = b(9), back = b(8), face = b(0) | b(1) | b(2) | b(3);
  const lx = ax(0), nav = lx < 0 || b(14) ? -1 : lx > 0 || b(15) ? 1 : 0;
  const startEdge = start && !gpPrev.start, backEdge = back && !gpPrev.back, faceEdge = face && !gpPrev.face, faceUp = !face && gpPrev.face, navEdge = nav && nav !== gpPrev.nav;
  gpPrev = { start, back, face, nav };
  if (!started) {                                                  // start screen: left/right picks a level, a face button or Start begins
    gpHeld = {}; keys.steerAxis = keys.swAxis = 0;
    if (navEdge) cardNav(nav);
    if (faceEdge || startEdge) { firstInput(); const c = cards[Math.max(0, cards.indexOf(document.activeElement))]; startLevel(c.dataset.lv, c); }
    return;
  }
  if (startEdge) { showMenu(); return; }
  if (backEdge) { firstInput(); nextMachine(); }
  gpSet('up', b(7) || b(12)); gpSet('down', b(6) || b(13));       // RT / D-pad up = forward, LT / D-pad down = reverse
  gpSet('left', b(14)); gpSet('right', b(15));                     // D-pad left/right = arrow keys
  keys.steerAxis = gpAnalog(pad.axes[0] || 0);                    // left stick: analog steering
  gpSet('swl', b(4)); gpSet('swr', b(5));                          // bumpers: digital turret turn
  keys.swAxis = gpAnalog(pad.axes[2] || 0);                        // right stick: analog turret turn
  if (faceEdge) { firstInput(); actPress(); }
  else if (faceUp) actRelease();
}
addEventListener('gamepadconnected', () => { try { if (started) firstInput(); } catch (_) {} });
addEventListener('gamepaddisconnected', () => { for (const k in gpHeld) if (gpHeld[k]) keys[k] = 0; if (gpPrev.face) actRelease(); gpHeld = {}; keys.steerAxis = keys.swAxis = 0; gpPrev = { start: 0, back: 0, face: 0, nav: 0 }; });
addEventListener('blur', () => { gpHeld = {}; });

/* ---------- loop ---------- */
reset();
let last = performance.now();
/* peliaika: kertyy kun peli on käynnissä ja välilehti näkyvissä; ei nollaudu kentän vaihdossa */
let playT = 0, playShown = -1; const ptEl = document.getElementById('ptime');
function playTick(real) {
  if (started && !document.hidden) playT += Math.min(1, real);
  const s = Math.floor(playT); if (s === playShown) return; playShown = s;
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, c = s % 60, z = n => (n < 10 ? '0' : '') + n;
  ptEl.textContent = 'Peliaika ' + (h ? h + ':' + z(m) : z(m)) + ':' + z(c);
}
/* koko näyttö */
{
  const fb = document.getElementById('fsbtn'), de = document.documentElement, rq = de.requestFullscreen || de.webkitRequestFullscreen;
  if (rq) {
    fb.hidden = false;
    const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
    fb.addEventListener('click', e => { e.currentTarget.blur(); try { if (isFs()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else rq.call(de, { navigationUI: 'hide' }); } catch (_) {} });
    const upd = () => { document.getElementById('fsicon').setAttribute('d', isFs() ? 'M2.6 1H3.8V3.8H1V2.6H2.6ZM6.2 1H7.4V2.6H9V3.8H6.2ZM1 6.2H3.8V9H2.6V7.4H1ZM6.2 6.2H9V7.4H7.4V9H6.2Z' : 'M1 1H4V2.2H2.2V4H1ZM6 1H9V4H7.8V2.2H6ZM1 6H2.2V7.8H4V9H1ZM7.8 6H9V9H6V7.8H7.8Z'); };
    document.addEventListener('fullscreenchange', upd); document.addEventListener('webkitfullscreenchange', upd);
  }
}
function frame(t) {
  const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); playTick((t - last) / 1000); last = t; ptEl.hidden = !started;
  if (PF.active()) { const a = performance.now(); gpPoll(); if (started || !AC) update(dt); const b = performance.now(); render(); PF.fx(); if (ctx.glFlush) ctx.glFlush(); PF.frame(t, b - a, performance.now() - b); }
  else { gpPoll(); if (started || !AC) update(dt); render(); if (ctx.glFlush) ctx.glFlush(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__game = { tikat, TBIT, MSY, PY1, roadE, mikRoad, TSW, treeKick, treeBend, treeSways, summerTree, spruceFor, BARE_L, time: v => v === undefined ? time : (time = v), get ctx() { return ctx; }, winterShadows, SKC, snowCut, bankParts, behindHouse, inBld, insectFree, SPK, snowPacked, spk: () => spkN, snowDepth, snowAdd, WS, WMASK, WALLS: () => HB, snowSum: () => { let s = 0; for (let i = 0; i < snH.length; i++) s += snH[i]; return s; }, mow: (x, y) => { const [a, b] = gpr(x, y), k = Math.round(b) * SCW + Math.round(a); return [mowM[k], ...groundD.data.slice(k * 4, k * 4 + 3)]; }, MUS, musicToggle, engMuffle: () => engLP && [engLP.frequency.value, engDuck.gain.value], engine: () => curEng && { id: curEng.id, rate: curEng.rate, playing: curEng.now ? curEng.now.s.playbackRate.value : 0 }, SWIFTS, SWSND, murray, BANG, HORN, INSECTS, bumpReq: () => bumpReq, reino, CHIM, SOIL, BERRY, MULTA, PILES, get summer() { return summer; }, update, render, hits, reset, resetSnow, SF, BALL_MAX, audioState: () => AC && AC.state, get active() { return active; }, get started() { return started; }, get scene() { return scene; }, machines, dropPred, dragOn: () => dragHold > 0, crusherState: () => [!!AC, !!TB.murskain, !!TS.crusher, TS.crusher ? +TS.crusher.g.gain.value.toFixed(3) : 0], dustList: () => dustP, smokeList: () => smoke, crushRock, snowMachines, HOLES, ROADHOLES, excGeo, EXP, snowAt, quad, TL, AH, ringInfo, cycle, actPress, actRelease, tractorTap, machineTap, detachRear, swapRear, hitchPt, rearRef, rd, bucketMouth, GLH, riverV: () => riverV, rsnd: () => [!!AC, !!TB.joki, AC && AC.state, Object.keys(TB)], DOORS, flakes, bankN: () => bankN, david, BAGS: () => BAGS, craneTip, DSLOT, setActive, zoom: z => { ZOOM = z; resize(); }, bumpN: () => bumpN, toolLog: () => Object.keys(TS).filter(k => TS[k]), bump, RT, FOX, FOXPR, foxStep, STAG, STAGPR, stagStep, stagVisit, P, get IW() { return IW; }, get IH() { return IH; }, stagFree, foxFree, HB, TREES, SNOW_OBST, setScene, keys, tractor, loader, truck, exc, CR, get rocks() { return rocks; }, get balls() { return balls; }, action, gX, gY, startLevel: lv => startLevel(lv), snd: () => ({ loaded: Object.keys(SB), exc: Object.keys(EXB), st: curEng && curEng.st, eng: curEng && curEng.id, wind: !!wSrc, wl: wGain && wGain.gain.value, tg: tGain && tGain.gain.value, ac: AC && AC.state }) };
})();
