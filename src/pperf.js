/* ---------- mittaus: FPS-overlay, lokiajo, autopilotti (vain kehitykseen; ei näy pelissä ilman parametreja) ----------
   ?perf=1        overlay näkyviin (näppäin I vaihtaa)
   ?go=yard|snow  aloittaa kentän itse (puhelimessa ei tarvitse napauttaa)
   ?rec=1         loki: rivi joka sekunti, hitaat kehykset (SPIKE), lopussa TOTAL -> ladataan tiedostona
   ?auto=1        autopilotti: ajaa konetta ympyrää, vaihtaa konetta, Tietyössä murskaa lohkareen 3 s välein (kivet ~800)
   &stop=N        lopettaa lokin N sekunnin kuluttua (oletus 30)
   Tarkistus: python3 tests/v2/perfrun.py (headless) tai puhelimella: adb pull /sdcard/Download/konehomma_run_*.txt */
const PF = (() => {
  const q = new URLSearchParams(location.search);
  const o = { on: false, rec: q.has('rec'), auto: +(q.get('auto') || 0), stop: +(q.get('stop') || 30), go: q.get('go'), el: null, log: [], fr: [], t0: 0, last: 0, sec: 0, secF: [], upd: 0, rnd: 0, n: 0, tot: [], spikes: 0, done: false };
  window.__perfLog = o.log;
  const pr = (s) => { o.log.push(s); try { console.log('LOGR ' + s); } catch (_) {} };
  o.pr = pr;
  function mkEl() {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:4px;top:4px;z-index:99;background:rgba(0,0,0,.72);color:#9f9;font:11px/1.25 monospace;padding:3px 5px;pointer-events:none;white-space:pre';
    document.body.appendChild(d); return d;
  }
  o.active = () => o.vis || o.rec || o.auto > 0;
  o.show = v => { if (v && !o.el) o.el = mkEl(); if (o.el) o.el.hidden = !v; o.vis = v; };
  const pct = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };
  const mode = () => window.__gl ? 'GL' : '2D';   // window.__gl asetetaan, kun GL-piirto on käytössä (haara exp/webgl)
  function info() { return `${(document.querySelector('.ver') || {}).textContent || ''} ${mode()} ${cv.width}x${cv.height} dpr${devicePixelRatio} ${scene}`; }
  // kutsutaan joka kehyksellä: t = rAF-aikaleima, u/r = update/render ms
  o.frame = (t, u, r) => {
    if (!o.t0) { o.t0 = t; o.last = t; o.sec = t; pr('START ' + info() + ' auto=' + o.auto + ' ua=' + navigator.userAgent.slice(0, 60)); return; }
    const iv = t - o.last; o.last = t;
    o.fr.push(iv); o.tot.push(iv); o.upd += u; o.rnd += r; o.n++;
    if (o.rec && iv > 25) { o.spikes++; pr(`SPIKE t=${((t - o.t0) / 1000).toFixed(1)} iv=${iv.toFixed(0)} upd=${u.toFixed(1)} rnd=${r.toFixed(1)} balls=${balls.length}`); }
    if (t - o.sec >= 1000) {
      const n = o.n || 1, avg = o.fr.reduce((a, b) => a + b, 0) / (o.fr.length || 1);
      const line = `s=${Math.round((t - o.t0) / 1000)} fps=${(1000 / avg).toFixed(1)} iv=${avg.toFixed(1)} p95=${pct(o.fr, 0.95).toFixed(0)} max=${Math.max(...o.fr).toFixed(0)} upd=${(o.upd / n).toFixed(1)} rnd=${(o.rnd / n).toFixed(1)} balls=${balls.length}`;
      if (o.rec) pr(line);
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
    keys.up = 1; keys.down = 0;
    turn = (s % 6) < 4 ? 1 : 2; keys.left = turn === 1 ? 1 : 0; keys.right = turn === 2 ? 1 : 0;
    if (s > nextSw) { nextSw = s + 8; if (o.auto && s > 0.5) nextMachine(); }
    if (scene !== 'snow' && o.auto === 1 && s > nextCr) { nextCr = s + 3; crushRock(); }
  };
  addEventListener('keydown', e => { if (e.key === 'i' || e.key === 'I') { o.show(!o.vis); } });
  if (q.has('perf')) o.show(true);
  if (o.go) addEventListener('load', () => setTimeout(() => { try { startLevel(o.go === 'snow' ? 'snow' : 'yard'); } catch (e) { pr('GOERR ' + e); } }, 200));
  return o;
})();
