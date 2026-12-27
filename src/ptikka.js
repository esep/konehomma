
/* ================= KÄPYTIKKA KOIVUISSA (Mikkolan talvi ja kesä) ================= */
// Linnun kuvat, käytös ja lento tulevat Lone Operatorin paketista (pwoodpecker.js, ei muokata täällä). Tämä tiedosto sovittaa sen Mikkolaan:
// paketin x = pelin y ja päinvastoin, korkeus ruudun pisteinä. Rungon reunat annetaan itse, koska ne kapenevat ja puu voi heilua (treeBend).
// Lennon kuvat: "Dark Crow" by Aske4 (itch.io), muokattu. Äänet snd_tool.js: `tikka` = Woodpecker Drumming 1 by Darina Evstafeva (nematoki), `siivet` = Bird Wings by DRAGON-STUDIO, Pixabay.
const TIK = { N: 2, SCARE: 3, FMIN: 4, FMAX: 22, TAP: 1.7, DRUM: 0.95, WINGS: 0.3, FAR: 32, ROOF: 0.9 };      // lintuja, koneen pelottava etäisyys, lennon pituus, äänten voimakkuudet (yksi nakutus kestää vain 20 ms, joten se tarvitsee eniten; pitää kuulua moottorin yli) ja kantama, väli kattoon
class Tikat extends Woodpeckers {
  constructor() {
    super({ HW: TW / 2, HH: TH / 2, scareDist: TIK.SCARE, flyMin: TIK.FMIN, flyMax: TIK.FMAX });
    this.dx = 0; this.season = null;
    this.project = (x, y, z) => { const q = P([y, x, 0]); return [Math.round(q[0] + this.dx), Math.round(q[1] - z)]; };
  }
  reset() {                                                 // talvella ja kesällä koivun runko on erilainen
    this.season = summer; const near = { x: active.y, y: active.x };
    this.setTrees(TREES.filter(t => t.t === 'b').map(t => ({ x: t.y, y: t.x, src: t })), TIK.N, near);
  }
  trunkOf(w) {                                              // paljas runko juuresta alimpaan oksaan
    const s = w.src.s, r = treeSpr(w.src).rig, base = r.yr - 2, half = z => summer ? 6 - 4 * (z / s + 2) / 138 : 4.5;       // kuvan alareunasta 4 pistettä on puun juuressa
    return { edge: (z, side) => Math.round((side ? 1 : -1) * half(z) * s), lo: Math.round(5 * s + 15), hi: Math.round((summer ? 60 : 46) * s - 9), rise: z => Math.max(0, (r.yr - base + z / s) / (r.yr - r.yt)) };
  }
  roofUp(q, F) {                                            // kuinka korkea kaari vie kattojen yli
    let up = 0;
    for (let u = 0.03; u < 0.98; u += 0.02) {
      const b = Math.sin(Math.PI * u); let x = F.x0 + (F.x1 - F.x0) * u, y = F.y0 + (F.y1 - F.y0) * u;
      if (F.r) { const e = F.a + Math.PI + F.s * 6.2832 * u; x += F.r * (Math.cos(F.a) + Math.cos(e)); y += F.r * (Math.sin(F.a) + Math.sin(e)); } else { const dx = F.x1 - F.x0, dy = F.y1 - F.y0; x -= dy * F.bend * b; y += dx * F.bend * b; }
      for (const h of HB) if (y > h.x0 - 1 && y < h.x1 + 1 && x > h.y0 - 1 && x < h.y1 + 1) up = Math.max(up, ((h.r + TIK.ROOF) * ZH - F.z0 - (F.z1 - F.z0) * u) / b);
    }
    return up;
  }
  takeOff(q, F) {
    super.takeOff(q, F); if (F.r) { F.up = Math.max(F.up, this.roofUp(q, F)); return; }
    let best = Infinity, bend = F.bend;                       // matalin reitti: suoraan tai talon ohi kaartaen
    for (const b of [F.bend, 0.25, -0.25, 0.5, -0.5]) { F.bend = b; const up = this.roofUp(q, F); if (up < best - 10) { best = up; bend = b; } }
    F.bend = bend; F.up = Math.max(F.up, best);
  }
  hit(t) { for (const q of this.birds) if (q.tree.src === t && q.state !== 'fly' && !this.fly(q)) this.circle(q); }      // kone osui puuhun
  draw(c, q) {
    if (q.chip) { const p = this.pos(q.x, q.y, q.z); c.fillStyle = q.chip; c.fillRect(p[0], p[1], 1, 1); return; }
    if (q.state === 'fly') {
      const p = this.pos(q.x, q.y, q.h), vx = (q.vx - q.vy) * this.HW, vy = (q.vx + q.vy) * this.HH, d = Math.abs(vx) >= Math.abs(vy) ? (vx < 0 ? 0 : 1) : (vy < 0 ? 2 : 3);
      c.drawImage(this.fly_[d][q.shut ? (d < 2 ? 3 : 4) : ((q.t * 15) | 0) % 5], p[0] - 10, p[1] - 8); return;
    }
    const t = q.tree.src; if (treeSways(t)) this.dx = treeBend(t, q.T.rise(q.z)) * t.s;
    if (t.fa) c.globalAlpha = 1 - TSW.FADE * t.fa;
    super.draw(c, q); c.globalAlpha = 1; this.dx = 0;
  }
  sound(name, x, y, z, from, len) {                          // vaimenee kaukana ja tulee linnun puolelta
    const tap = name === 'drum' && len < 0.1, b = TB[name === 'drum' ? 'tikka' : 'siivet'], ex = y - active.x, ey = x - active.y, rate = tap ? 0.8 + Math.sin(time * 37) * 0.05 : 1;      // nakutus hieman matalampana: puisempi ja pidempi
    const vol = (tap ? TIK.TAP : name === 'drum' ? TIK.DRUM : TIK.WINGS) * Math.max(0, 1 - Math.hypot(ex, ey) / TIK.FAR);
    if (!AC || !b || vol < 0.01) return;
    const t = AC.currentTime + 0.005, s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + len / rate * 0.7); g.gain.linearRampToValueAtTime(0, t + len / rate);
    let e = s.connect(g); if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = Math.max(-0.6, Math.min(0.6, (ey - ex) / 24)); e = e.connect(p); }
    e.connect(master); s.start(t, from, len + 0.02);
  }
}
const tikat = new Tikat(); tikat.load();
function tikkaStep(dt) { if (tikat.season !== summer) tikat.reset(); tikat.viewW = IW; tikat.viewH = IH; tikat.update(dt, { x: active.y, y: active.x }); }
function tikkaParts(parts) {
  tikat.collect((d, q) => {
    let k = d + 0.16;                                          // sama avain kuin puulla (p7.js), lintu hiuksen verran edessä tai takana
    if (q.chip) k += 0.1; else if (q.state === 'fly') { const z = q.h / ZH; k = z > 2.5 && !occludedAt(q.y, q.x, z) ? 1e5 : d + 0.8 * z; }      // korkealla kattojen päällä, ellei talo ole edessä
    parts.push({ k, tikka: q });
  });
}
function drawTikkaShadows() {
  ctx.fillStyle = summer ? 'rgba(20,40,34,0.24)' : 'rgba(34,82,172,0.3)';
  for (const q of tikat.birds) { if (q.state !== 'fly') continue; const z = q.h / ZH, x = q.y - 0.16 * z, y = q.x + 0.45 * z; if (inBld(x, y)) continue; const p = P([x, y, 0]); ctx.beginPath(); ctx.ellipse(p[0], p[1], 5, 2, 0, 0, 6.283); ctx.fill(); }
}
