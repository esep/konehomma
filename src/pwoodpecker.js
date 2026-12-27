/* Woodpeckers for an isometric canvas game. No dependencies. Taken from The Lone Operator (c) 2026 Esko Tajakka.
   The sprites are embedded, so this one file is all the game needs (sounds are optional). See README.md and demo.html.
     world: tiles (x to the lower right, y to the lower left), z = height in screen pixels
     screen: sx = (x - y) * HW,  sy = (x + y) * HH - z          (HW, HH = half a tile's width and height in pixels)                      */
(function (root) {
  'use strict';
  const CLING = 'data:image/png;base64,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';
  const FLY = 'data:image/png;base64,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';
  const CW = 16, CH = 26, TX = 14, FY = 11;          // clinging cell; the bark is at x = TX, the claws at y = FY (bird left of the trunk; mirrored for the right)
  const TURN = 0.34, BEAT = 0.0545;                  // seconds to go round the trunk; seconds between the strokes of the recorded drum roll
  const DRUM = [[0.05, 0.205, 27], [4.65, 0.155, 16]];   // rolls in woodpecker.mp3: start, time to the first stroke, number of strokes
  let sd = 20261227; const rnd = () => { sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };   // Konehomma: oma satunnaisuus, jotta lintu ei sotke pelin siemennettyjä testejä
  const TAU = Math.PI * 2, hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  class Woodpeckers {
    /* options (all optional):
       HW, HH       half a tile in pixels (24, 12)
       scale        size of the bird, whole numbers keep the pixels square (1 = 20 px tall)
       project      (x, y, z) => [sx, sy], when the camera is not simply subtracted: default uses this.camX / this.camY
       scareDist    a player closer than this (tiles) scares it (2.6)
       flyMin/Max   how far it flies to another tree, in tiles (6, 22)
       maxTrunk     widest trunk, in pixels of the tree picture, that still counts as trunk and not crown (8)
       chips        colours of the splinters, or false for none
       audio        { ctx: AudioContext, out: AudioNode, drum: url, wings: url, volume: 0.3 }                                                   */
    constructor(o) {
      Object.assign(this, { HW: 24, HH: 12, scale: 1, scareDist: 2.6, flyMin: 6, flyMax: 22, maxTrunk: 8, chips: ['#8a5a3c', '#a8714a', '#6b4430', '#e0b078'], audio: null, project: null }, o);
      this.camX = this.camY = 0; this.viewW = this.viewH = Infinity; this.player = null; this.birds = []; this.perches = []; this.parts = []; this.cling = null; this.fly_ = null; this.buf = {};
    }
    async load() {
      const [a, b] = await Promise.all([image(CLING), image(FLY)]), f = [[], []], g = [];
      for (let c = 0; c < 7; c++) for (let m = 0; m < 2; m++) { const cv = canvas(CW, CH), x = cv.getContext('2d'); if (m) { x.translate(CW, 0); x.scale(-1, 1); } x.drawImage(a, c * CW, 0, CW, CH, 0, 0, CW, CH); f[m].push(cv); }
      for (let r = 0; r < 4; r++) { g.push([]); for (let c = 0; c < 5; c++) { const cv = canvas(20, 20); cv.getContext('2d').drawImage(b, c * 20, r * 20, 20, 20, 0, 0, 20, 20); g[r].push(cv); } }
      this.cling = f; this.fly_ = g; this.loadSounds(); return this;
    }
    loadSounds() {   // call it again once the AudioContext exists, if there was none at load()
      const A = this.audio; if (!A || !A.ctx) return;
      for (const k of ['drum', 'wings']) if (A[k] && !this.buf[k]) fetch(A[k]).then((r) => r.arrayBuffer()).then((d) => A.ctx.decodeAudioData(d)).then((b) => { this.buf[k] = b; }).catch(() => {});
    }
    /* trees: your own tree objects. Each needs x, y (tiles) and one of
         sprite, ax, ay   its picture (canvas or image) and the pixel of the picture that stands on (x, y); the bare trunk is found by itself; treeScale if drawn larger
         trunk            { left, right, lo, hi }: trunk edges in screen pixels from the tree's x, lowest and highest claw height
       Set tree.down = true when a tree falls: its bird flies off.   count: how many birds.   near: {x, y}, the first bird is put close to it.   Returns how many found a tree. */
    setTrees(trees, count, near) {
      this.birds.length = this.perches.length = this.parts.length = 0;
      for (const t of trees) {
        const T = this.trunkOf(t); if (t.down || !T || T.hi < T.lo) continue;
        if (trees.some((o) => { const v = (o.x + o.y - t.x - t.y) * this.HH; return o !== t && v > 0 && v < 85 && Math.abs(o.x - o.y - t.x + t.y) * this.HW < 26; })) continue;   // another tree stands in front of it
        this.perches.push({ tree: t, T });
      }
      const left = this.perches.slice();
      while (this.birds.length < count && left.length) {   // the first near `near`, the rest spread out
        let bi = 0, bd = -Infinity;
        left.forEach((p, i) => { let d = Infinity; if (!this.birds.length) d = near ? -hyp(p.tree.x - near.x, p.tree.y - near.y) : rnd(); else for (const q of this.birds) d = Math.min(d, hyp(p.tree.x - q.tree.x, p.tree.y - q.tree.y)); if (d > bd) { bd = d; bi = i; } });
        const p = left.splice(bi, 1)[0], q = { tree: p.tree, T: p.T, side: rnd() < 0.5 ? 0 : 1, x: p.tree.x, y: p.tree.y, h: 0, vx: 0, vy: 0, z: 0, state: 'look', t: 0, len: 1 + rnd(), frame: 1, turn: 0, k: 0, seg: 0, dir: 1, path: null, depth: 0 };
        q.z = this.height(q); this.birds.push(q);
      }
      return this.birds.length;
    }
    trunkOf(t) {
      const S = this.scale;
      if (t.trunk) return { edge: (z, side) => (side ? t.trunk.right : t.trunk.left), lo: t.trunk.lo, hi: t.trunk.hi };
      const s = t.sprite; if (!s) return null;
      const w = s.naturalWidth || s.width, h = s.naturalHeight || s.height, k = t.treeScale || 1; let T = s._wpTrunk;
      if (!T) {
        let d; try { const c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(s, 0, 0); d = x.getImageData(0, 0, w, h).data; } catch (e) { throw new Error('Woodpeckers: cannot read the tree picture (opened from file://, or from another site). Give the tree a `trunk` instead.'); }
        const on = (x, y) => x >= 0 && x < w && d[(y * w + x) * 4 + 3] > 60, ax = Math.round(t.ax), ay = Math.round(t.ay), L = [], R = []; let top = 0;
        for (let z = 6; z <= ay; z++) {
          const y = ay - z; let a = ax; if (!on(a, y)) { a = ax - 1; if (!on(a, y)) a = ax + 1; if (!on(a, y)) break; }
          let b = a; while (on(a - 1, y)) a--; while (on(b + 1, y)) b++;
          if (b - a + 1 > this.maxTrunk) { if (top) break; continue; }   // roots at the foot are skipped, the crown ends it
          L[z] = a - ax; R[z] = b + 1 - ax; top = z; T = T || { L, R, first: z };
        }
        if (!T) return null; T.top = top; s._wpTrunk = T;
      }
      return { edge: (z, side) => { const i = clamp(Math.round(z / k), T.first, T.top); return (side ? T.R[i] : T.L[i]) * k; }, lo: Math.round(T.first * k + 15 * S), hi: Math.round(T.top * k - 9 * S) };   // room for the tail below and the head above
    }
    height(q) { return Math.round(q.T.lo + rnd() * Math.min(26 * this.scale, q.T.hi - q.T.lo)); }
    pos(x, y, z) { return this.project ? this.project(x, y, z || 0) : [Math.round((x - y) * this.HW - this.camX), Math.round((x + y) * this.HH - (z || 0) - this.camY)]; }
    seen(x, y, z) { const p = this.pos(x, y, z); return p[0] > -30 && p[0] < this.viewW + 30 && p[1] > -30 && p[1] < this.viewH + 30; }
    go(q, state, len) { q.state = state; q.t = 0; q.len = len || 0; q.k = 0; }

    /* ---- things you can make a bird do ---- */
    tap(q, n) { this.go(q, 'tap', n || 3 + ((rnd() * 5) | 0)); }
    drum(q) { this.go(q, 'drum'); q.seg = (rnd() * DRUM.length) | 0; }
    hop(q, n) { this.go(q, 'hop', n || 2 + ((rnd() * 3) | 0)); q.dir = q.z > q.T.hi - 6 ? -1 : q.z < q.T.lo + 6 ? 1 : rnd() < 0.7 ? 1 : -1; }
    hide(q, sec) { const v = q.state === 'out' ? q.turn : 0; this.go(q, 'hide', sec || 1.5 + rnd() * 3); q.turn = v; }
    fly(q, fx, fy) {   // to a free tree, away from (fx, fy) if given; false when there is none in reach
      if (q.state === 'fly') return false; let to = null, n = 0;
      for (const p of this.perches) {
        const t = p.tree, dx = t.x - q.tree.x, dy = t.y - q.tree.y, d = hyp(dx, dy); if (t === q.tree || t.down || d < this.flyMin || d > this.flyMax || (this.player && hyp(t.x - this.player.x, t.y - this.player.y) < this.scareDist * 2)) continue;
        if (fx !== undefined && dx * (q.tree.x - fx) + dy * (q.tree.y - fy) < 0) continue;
        if (!this.birds.some((b) => b !== q && b.tree === t) && ++n * rnd() < 1) to = p;
      }
      if (!to) return false;
      const dx = to.tree.x - q.tree.x, dy = to.tree.y - q.tree.y, d = hyp(dx, dy);
      this.takeOff(q, { to, r: 0, bend: (rnd() - 0.5) * 0.3, up: Math.min(20, 6 + d), dur: d / 5.5 + 0.4, ev: dx - dy }); return true;
    }
    circle(q, r, a) {   // a loop of radius r tiles in front of its tree and back to it
      if (q.state === 'fly') return; r = r || 2.8 + rnd() * 1.4; a = a === undefined ? Math.PI / 4 + (rnd() - 0.5) * 1.6 : a; const s = rnd() < 0.5 ? 1 : -1, e = a + Math.PI;
      this.takeOff(q, { to: null, r, a, s, bend: 0, up: 14, dur: TAU * r / 5, ev: s * (-Math.sin(e) - Math.cos(e)) });
    }
    noise(x, y, radius) { for (const q of this.birds) if (hyp(q.tree.x - x, q.tree.y - y) < radius) this.scare(q, x, y); }   // a shot, a blast, a shout
    scare(q, x, y) {
      if (q.state === 'fly') return; const P = this.player;
      if (q.state === 'hide') { if (q.turn >= 1 && q.t > 1.2 && P && hyp(q.tree.x - P.x, q.tree.y - P.y) < this.scareDist && (this.fly(q, x, y) || this.fly(q))) return; q.len = Math.max(q.len, q.t + 4 + rnd() * 3); return; }
      if (rnd() < 0.5 && this.fly(q, x, y)) return;
      this.hide(q, 5 + rnd() * 4);
    }
    next(q) { const r = rnd(); if (r < 0.4) this.tap(q); else if (r < 0.6) this.drum(q); else if (r < 0.75) this.hop(q); else if (r < 0.9) this.hide(q); else if (r < 0.95 || !this.fly(q)) this.circle(q); }

    /* ---- flight: the path is worked out at take-off, so it always ends exactly on the bark ---- */
    off(q, z) { return (q.T.edge(z, q.side) + (q.side ? 7 : -7) * this.scale) / (2 * this.HW); }
    takeOff(q, F) {
      const o = this.off(q, q.z), S = this.scale; F.x0 = q.x = q.tree.x + o; F.y0 = q.y = q.tree.y - o; F.z0 = q.h = q.z - 2 * S; q.path = F; q.turn = 0; q.vx = q.vy = 0;
      if (F.to) { q.tree = F.to.tree; q.T = F.to.T; q.z = this.height(q); }
      q.side = F.ev > 0 ? 0 : 1; const e = this.off(q, q.z); F.x1 = q.tree.x + e; F.y1 = q.tree.y - e; F.z1 = q.z - 2 * S;
      this.go(q, 'fly'); q.ph = rnd() * 0.4; this.sound('wings', q.x, q.y, 0, 0, 1);
    }
    air(q, dt) {
      const F = q.path, S = this.scale, u = Math.min(1, q.t / F.dur), b = Math.sin(Math.PI * u); let x = F.x0 + (F.x1 - F.x0) * u, y = F.y0 + (F.y1 - F.y0) * u;
      if (F.r) { const e = F.a + Math.PI + F.s * TAU * u; x += F.r * (Math.cos(F.a) + Math.cos(e)); y += F.r * (Math.sin(F.a) + Math.sin(e)); } else { const dx = F.x1 - F.x0, dy = F.y1 - F.y0; x -= dy * F.bend * b; y += dx * F.bend * b; }
      const k = (q.t + q.ph) % 0.95, i = 1 / Math.max(dt, 0.001), g = Math.min(1, dt * 12);   // k: 0.6 s of wing beats lift it, 0.35 s with the wings shut let it sink
      q.vx += ((x - q.x) * i - q.vx) * g; q.vy += ((y - q.y) * i - q.vy) * g; q.x = x; q.y = y; q.shut = k >= 0.6 && u < 0.85 && q.t > 0.5;
      q.h = F.z0 + (F.z1 - F.z0) * u + F.up * S * b + Math.min(1, b * 3) * 5 * S * (k < 0.6 ? k / 0.6 - 0.5 : 0.5 - (k - 0.6) / 0.35);
      if (u >= 1) this.go(q, 'look', 0.8 + rnd());
    }

    /* once a frame; dt in seconds. player: {x, y} in tiles, or null */
    update(dt, player) {
      if (!this.cling) return; this.player = player || null; dt = Math.min(dt, 0.1);
      for (const q of this.birds) {
        q.t += dt; if (q.state === 'fly') { this.air(q, dt); continue; }
        if (q.tree.down) { if (!q.gone) q.gone = !this.fly(q); continue; }
        q.gone = false; if (player && hyp(q.tree.x - player.x, q.tree.y - player.y) < this.scareDist) this.scare(q, player.x, player.y);
        if (q.state === 'look') { q.frame = q.t < q.len * 0.6 ? 1 : 0; if (q.t > q.len) this.next(q); }
        else if (q.state === 'tap') {
          const n = Math.floor(q.t / 0.3), u = q.t / 0.3 - n; if (n >= q.len) { this.go(q, 'look', 0.5 + rnd() * 1.6); continue; }
          q.frame = u < 0.4 ? 0 : u < 0.52 ? 2 : u < 0.76 ? 3 : 1;
          if (u >= 0.52 && q.k <= n) { q.k = n + 1; this.chip(q, 2 + ((rnd() * 2) | 0)); this.sound('drum', q.tree.x, q.tree.y, q.z, 0.462, 0.05); }
        } else if (q.state === 'drum') {
          const D = DRUM[q.seg]; if (!q.k) { q.k = 1; this.sound('drum', q.tree.x, q.tree.y, q.z, D[0], D[1] + D[2] * BEAT + 0.12); }
          const b = (q.t - D[1]) / BEAT; if (b > D[2]) { this.go(q, 'look', 1 + rnd() * 2); continue; }
          q.frame = b < 0 ? 1 : b - Math.floor(b) < 0.5 ? 3 : 2; if (b > q.k * 4) { q.k++; this.chip(q, 1); }
        } else if (q.state === 'hop') { q.frame = 1; if (q.t > 0.22) { q.t = 0; q.z = clamp(q.z + 2 * q.dir * this.scale, q.T.lo, q.T.hi); if (++q.k >= q.len) this.go(q, 'look', 0.4 + rnd()); } }
        else if (q.state === 'hide') { q.turn = Math.min(1, q.turn + dt / TURN); if (q.turn >= 1 && q.t > q.len) { if (rnd() < 0.65) q.side = 1 - q.side; q.z = this.height(q); this.go(q, 'out'); } }
        else if (q.state === 'out') { q.turn = Math.max(0, q.turn - dt / TURN); if (!q.turn) this.go(q, 'look', 0.8 + rnd() * 1.4); }
      }
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i]; p.life -= dt; if (p.life <= 0) { this.parts.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= 160 * this.scale * dt; if (p.z < 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.4; p.vy *= 0.4; }
      }
    }
    /* what to draw this frame: call add(depth, item) for each bird and splinter in view; sort them in with your trees by x + y, then draw(ctx, item).
       A bird on the bark is a hair in FRONT of its tree and a hair BEHIND it while it goes round: that is what hides it, so the sorting has to be by the exact depth. */
    collect(add) {
      if (!this.cling) return;
      for (const q of this.birds) {
        if (q.state === 'fly') { q.depth = q.x + q.y; if (this.seen(q.x, q.y, q.h) || this.seen(q.x, q.y, 0)) add(q.depth, q); continue; }
        if (q.tree.down || q.turn >= 0.9 || !this.seen(q.tree.x, q.tree.y, q.z)) continue; q.depth = q.tree.x + q.tree.y + (q.turn ? -0.001 : 0.001); add(q.depth, q);
      }
      for (const p of this.parts) add(p.x + p.y + 0.01, p);
    }
    draw(ctx, q) {
      const S = this.scale; ctx.imageSmoothingEnabled = false;
      if (q.chip) { const p = this.pos(q.x, q.y, q.z); ctx.fillStyle = q.chip; ctx.fillRect(p[0], p[1], S, S); return; }
      if (q.state === 'fly') {
        const g = this.pos(q.x, q.y, 0), p = this.pos(q.x, q.y, q.h), vx = (q.vx - q.vy) * this.HW, vy = (q.vx + q.vy) * this.HH, dir = Math.abs(vx) >= Math.abs(vy) ? (vx < 0 ? 0 : 1) : (vy < 0 ? 2 : 3), a = Math.max(0.12, 0.34 - q.h / S * 0.004), old = ctx.globalAlpha;
        ctx.fillStyle = '#000'; ctx.globalAlpha = old * a; ctx.fillRect(g[0] - 3 * S, g[1], 7 * S, S); ctx.globalAlpha = old * a * 0.7; ctx.fillRect(g[0] - 2 * S, g[1] - S, 5 * S, S); ctx.fillRect(g[0] - 2 * S, g[1] + S, 5 * S, S); ctx.globalAlpha = old;   // the shadow
        ctx.drawImage(this.fly_[dir][q.shut ? (dir < 2 ? 3 : 4) : ((q.t * 15) | 0) % 5], p[0] - 10 * S, p[1] - 8 * S, 20 * S, 20 * S); return;
      }
      const u = q.turn, c = !u ? q.frame : u < 0.3 ? 4 : u < 0.62 ? 5 : 6, half = (q.T.edge(q.z, 1) - q.T.edge(q.z, 0)) / 2, inn = Math.round(half * (c < 4 ? 0 : c === 4 ? 0.25 : c === 5 ? 0.6 : 1)), p = this.pos(q.tree.x, q.tree.y, q.z);
      ctx.drawImage(this.cling[q.side][c], p[0] + q.T.edge(q.z, q.side) + (q.side ? -inn - (CW - TX) * S : inn - TX * S), p[1] - FY * S, CW * S, CH * S);
    }
    chip(q, n) {
      if (!this.chips || !this.seen(q.tree.x, q.tree.y, q.z)) return; const S = this.scale, s = q.side ? 1 : -1, z = q.z + 8 * S, o = q.T.edge(q.z, q.side) / (2 * this.HW);
      for (let k = 0; k < n; k++) { const v = s * (0.25 + rnd() * 0.7) * S, w = (rnd() - 0.4) * 0.4; this.parts.push({ x: q.tree.x + o + 0.02, y: q.tree.y - o + 0.02, z, vx: v + w, vy: -v + w, vz: (8 + rnd() * 22) * S, life: 0.7 + rnd() * 0.6, chip: this.chips[(rnd() * this.chips.length) | 0] }); }
    }
    sound(name, x, y, z, from, len) {
      const A = this.audio, b = this.buf[name]; if (!A || !A.ctx || !b || !this.seen(x, y, z)) return;
      const c = A.ctx, s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + 0.005, v = A.volume === undefined ? 0.3 : A.volume; let last = g; s.buffer = b; g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + len * 0.7); g.gain.linearRampToValueAtTime(0, t + len); s.connect(g);
      if (c.createStereoPanner && isFinite(this.viewW)) { last = c.createStereoPanner(); last.pan.value = clamp(this.pos(x, y, z)[0] / this.viewW * 1.2 - 0.6, -0.6, 0.6); g.connect(last); }
      last.connect(A.out || c.destination); s.start(t, from, len + 0.02);
    }
  }
  root.Woodpeckers = Woodpeckers; if (typeof module === 'object' && module.exports) module.exports = Woodpeckers;
})(typeof globalThis === 'object' ? globalThis : this);
