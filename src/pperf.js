/* ---------- mittaus: FPS-overlay, lokiajo, autopilotti (vain kehitykseen; ei näy pelissä ilman parametreja) ----------
   ?perf=1        overlay näkyviin (näppäin I vaihtaa)
   ?go=yard|snow  aloittaa kentän itse (puhelimessa ei tarvitse napauttaa)
   ?rec=1         loki: rivi joka sekunti, hitaat kehykset (SPIKE), lopussa TOTAL -> ladataan tiedostona
   ?auto=1        autopilotti: ajaa konetta ympyrää, vaihtaa konetta, Tietyössä murskaa lohkareen 3 s välein (kivet ~800)
   &stop=N        lopettaa lokin N sekunnin kuluttua (oletus 30)
   Stressi (tulevien efektien kustannus 2D:llä): &smoke=N pehmeitä alpha-savuhiukkasia, &snow=N lumihiutaleita, &stone=N ylimääräisiä kiviä (Tietyö)
   Tarkistus: python3 tests/v2/perfrun.py (headless) tai puhelimella: adb pull /sdcard/Download/konehomma_run_*.txt */
const PF = (() => {
  const q = new URLSearchParams(location.search);
  const o = { fx: null, on: false, rec: q.has('rec'), auto: +(q.get('auto') || 0), stop: +(q.get('stop') || 30), go: q.get('go'), el: null, log: [], fr: [], t0: 0, last: 0, sec: 0, secF: [], upd: 0, rnd: 0, n: 0, tot: [], spikes: 0, done: false };
  window.__perfLog = o.log;
  const pr = (s) => { o.log.push(s); try { console.log('LOGR ' + s); } catch (_) {} };
  o.pr = pr;
  function mkEl() {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:4px;top:4px;z-index:99;background:rgba(0,0,0,.72);color:#9f9;font:11px/1.25 monospace;padding:3px 5px;pointer-events:none;white-space:pre';
    document.body.appendChild(d); return d;
  }
  // --- stressitesti: piirtää tulevien efektien kaltaista kuormaa render()in jälkeen ---
  const NS = +(q.get('smoke') || 0), NF = +(q.get('snow') || 0), NK = +(q.get('stone') || 0);
  o.stress = NS + NF + NK > 0;
  let puffs = null, sprites = null, flk = null, rs = 7, stoned = false;
  const rnd = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
  function mkSprites() {                       // pehmeä pikselisavu: 3 kokoa, 4 alpha-tasoa + 2x2-dither
    return [24, 40, 64].map(n => {
      const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), D = im.data;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const d = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2); if (d >= 1) continue;
        let a = Math.pow(1 - d, 1.4) * 4 + ((x & 1) + (y & 1) * 2) / 4 - 0.5; a = Math.max(0, Math.min(3, Math.floor(a))) / 3;
        const i = (y * n + x) * 4; D[i] = D[i + 1] = D[i + 2] = 210; D[i + 3] = a * 255;
      }
      g.putImageData(im, 0, 0); return c;
    });
  }
  o.fx = () => {
    if (!o.stress || !started) return;
    if (NK && !stoned && scene !== 'snow') {   // ylimääräiset kivet soraläjän ympärille
      stoned = true; for (let i = 0; i < NK; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 3.2, b = { x: PILE.x + Math.cos(a) * r, y: PILE.y + Math.sin(a) * r, z: 6, st: 'rest', v: i % 3, vx: 0, vy: 0, vz: 0 }; settle(b); balls.push(b); gridAdd(b); }
    }
    if (NS) {
      if (!puffs) { sprites = mkSprites(); puffs = []; for (let i = 0; i < NS; i++) puffs.push({ x: rnd() * IW, y: rnd() * IH, k: Math.floor(rnd() * 3), sc: 0.6 + rnd() * 1.2, a: 0.1 + rnd() * 0.35, v: 0.15 + rnd() * 0.5 }); }
      const prev = ctx.globalAlpha;
      for (const p of puffs) { p.y -= p.v; p.sc += 0.002; if (p.y < -70 || p.sc > 2.2) { p.y = IH + 20; p.x = rnd() * IW; p.sc = 0.6 + rnd() * 0.6; }
        const sp = sprites[p.k], w = sp.width * p.sc; ctx.globalAlpha = p.a; ctx.drawImage(sp, Math.round(p.x - w / 2), Math.round(p.y - w / 2), Math.round(w), Math.round(w)); }
      ctx.globalAlpha = prev;
    }
    if (NF) {
      if (!flk) { flk = []; for (let i = 0; i < NF; i++) flk.push({ x: rnd() * IW, y: rnd() * IH, v: 0.4 + rnd() * 1.2, d: rnd() * 6.283, b: rnd() < 0.3 ? 2 : 1 }); }
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (const f of flk) { f.y += f.v; f.x += Math.sin(f.d += 0.03) * 0.4; if (f.y > IH) { f.y = -2; f.x = rnd() * IW; } ctx.fillRect(f.x | 0, f.y | 0, f.b, f.b); }
    }
  };
  o.active = () => o.vis || o.rec || o.auto > 0;
  o.show = v => { if (v && !o.el) o.el = mkEl(); if (o.el) o.el.hidden = !v; o.vis = v; };
  const pct = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };
  const mode = () => window.__gl ? 'GL' : '2D';   // window.__gl asetetaan, kun GL-piirto on käytössä (haara exp/webgl)
  function info() { return `${(document.querySelector('.ver') || {}).textContent || ''} ${mode()} ${cv.width}x${cv.height} dpr${devicePixelRatio} ${scene}`; }
  // kutsutaan joka kehyksellä: t = rAF-aikaleima, u/r = update/render ms
  o.frame = (t, u, r) => {
    if (!o.t0) { o.t0 = t; o.last = t; o.sec = t; pr('START ' + info() + ' auto=' + o.auto + ' ua=' + navigator.userAgent.slice(0, 60)); return; }
    const iv = t - o.last; o.last = t;
    { const st = Math.hypot(OX - (o.pox ?? OX), OY - (o.poy ?? OY)); o.pox = OX; o.poy = OY; o.cs = o.cs || [0, 0, 0, 0, 0]; o.cs[Math.min(4, Math.round(st))]++; }   // kameran askel/kehys (kuvapistettä): 0,1,2,3,4+
    o.fr.push(iv); o.tot.push(iv); o.upd += u; o.rnd += r; o.n++;
    if (o.rec && iv > 25) { o.spikes++; pr(`SPIKE t=${((t - o.t0) / 1000).toFixed(1)} iv=${iv.toFixed(0)} upd=${u.toFixed(1)} rnd=${r.toFixed(1)} balls=${balls.length}`); }
    if (t - o.sec >= 1000) {
      const n = o.n || 1, avg = o.fr.reduce((a, b) => a + b, 0) / (o.fr.length || 1);
      const line = `s=${Math.round((t - o.t0) / 1000)} fps=${(1000 / avg).toFixed(1)} iv=${avg.toFixed(1)} p95=${pct(o.fr, 0.95).toFixed(0)} max=${Math.max(...o.fr).toFixed(0)} upd=${(o.upd / n).toFixed(1)} rnd=${(o.rnd / n).toFixed(1)} balls=${balls.length}`;
      const cams = ` cam=${(o.cs || []).join('/')}`; o.cs = [0, 0, 0, 0, 0];
      let gs = ''; if (ctx.glStat) { const g = ctx.glStat; gs = ` fl=${(g.flushes / (o.fr.length || 1)).toFixed(1)} vt=${Math.round(g.verts / (o.fr.length || 1))} up=${g.uploads} st=${(g.fsten/(o.fr.length||1)).toFixed(0)} cl=${(g.fclip/(o.fr.length||1)).toFixed(0)} tx=${(g.ftex/(o.fr.length||1)).toFixed(0)} cp=${(g.fcap/(o.fr.length||1)).toFixed(0)} upMB=${(g.upBytes / 1048576).toFixed(1)}`; g.flushes = g.verts = g.uploads = g.upBytes = g.fsten = g.fclip = g.ftex = g.fbig = g.fcap = 0; }
      if (o.rec) pr(line + cams + gs);
      if (o.el && o.vis) o.el.textContent = info() + '\n' + line.replace(/ /g, '  ');
      o.fr = []; o.upd = o.rnd = 0; o.n = 0; o.sec = t;
    }
    if (o.rec && !o.done && (t - o.t0) / 1000 >= o.stop) o.finish();
    if (o.auto) o.drive(t);
  };
  o.finish = () => {
    o.done = true; const a = o.tot, avg = a.reduce((x, y) => x + y, 0) / a.length;
    pr(`TOTAL frames=${a.length} avg=${avg.toFixed(1)} p50=${pct(a, .5).toFixed(1)} p95=${pct(a, .95).toFixed(1)} p99=${pct(a, .99).toFixed(1)} max=${Math.max(...a).toFixed(0)} slow>20ms=${a.filter(x => x > 20).length} spikes>25ms=${o.spikes} scene=${scene} ${mode()}`);
    try {   // puhelin: tallennetaan lataustiedostona (adb pull /sdcard/Download/konehomma_run_*.txt)
      const b = new Blob([o.log.join('\n') + '\n'], { type: 'text/plain' }), u = URL.createObjectURL(b), a2 = document.createElement('a');
      a2.href = u; a2.download = `konehomma_run_${Date.now()}.txt`; document.body.appendChild(a2); a2.click(); a2.remove();
    } catch (_) {}
    window.__perfDone = true;
  };
  // autopilotti: ajaa ympyrää (nuolet), vaihtaa konetta 8 s välein, murskaa lohkareen 3 s välein
  let nextSw = 0, nextCr = 0, turn = 0;
  o.drive = t => {
    if (!started) return;
    const s = (t - o.t0) / 1000;
    if (o.auto === 2 || o.auto === 3) {                      // auto=2: kaivuri peruuttaa Tietyössä murskaimen yläpuolelta alas (ruudulla), auto=3: sama + koneen vaihto 1,5 s välein
      if (!o.scn) { o.scn = 1; setActive(exc); exc.x = CR.x - 4; exc.y = CR.y - 8; exc.h = -3 * Math.PI / 4; exc.speed = 0; exc.steer = 0; }
      keys.up = 0; keys.down = 1; keys.left = keys.right = 0;
      if (o.auto === 3 && s > nextSw) { nextSw = s + 1.5; nextMachine(); }
      if (exc.x > 100 || exc.y > 100 || exc.x < 5 || exc.y < 5) { exc.x = CR.x - 4; exc.y = CR.y - 8; exc.h = -3 * Math.PI / 4; }
      return;
    }
    if (o.auto === 4) {                                       // auto=4: Mikkolan talvi, uutta lunta koko ajan: linko, levy + linko ja mönkijä koskemattomassa hangessa 9 s välein
      const k = Math.min(2, Math.floor(s / 9)), X = gX(205), Y = gY(545);
      if (o.scn !== k) { o.scn = k; resetSnow(); const m = k === 2 ? quad : tractor; setActive(m); m.x = X; m.y = Y; m.h = 0; m.speed = 0; m.steer = 0; if (k === 1) { actPress(); setTimeout(actRelease, 80); setTimeout(() => { actPress(); setTimeout(actRelease, 80); }, 900); } }
      const u = s % 9; keys.up = 1; keys.down = 0; keys.left = u > 3 && u < 7 ? 1 : 0; keys.right = 0; return;
    }
    keys.up = 1; keys.down = 0;
    turn = (s % 6) < 4 ? 1 : 2; keys.left = turn === 1 ? 1 : 0; keys.right = turn === 2 ? 1 : 0;
    if (s > nextSw) { nextSw = s + 8; if (o.auto && s > 0.5) nextMachine(); }
    if (scene !== 'snow' && o.auto === 1 && s > nextCr) { nextCr = s + 3; crushRock(); }
  };
  addEventListener('keydown', e => { if (e.key === 'i' || e.key === 'I') { o.show(!o.vis); } });
  if (q.has('perf')) o.show(true);
  if (o.go) addEventListener('load', () => setTimeout(() => { try { startLevel(o.go === 'snow' || o.go === 'summer' ? o.go : 'yard'); } catch (e) { pr('GOERR ' + e); } }, 200));
  return o;
})();
