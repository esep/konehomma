/* ---- kuulokemusiikki: Reino ja Murray, nappi M tai nuotti. Kappaleet soivat peräkkäin loputtomasti; toisella koneella musiikki odottaa samassa kohdassa ---- */
const MUS = { on: false, i: 0, pos: 0, src: null, t0: 0, buf: null, bufI: -1, busy: false, hp: 0, VOL: 0.8, LP: 480, DUCK: 0.3 };      // hp = kuulokkeiden näkyvyys 0..1, LP/DUCK = moottorin vaimennus
const mowing = () => scene === 'snow' && summer && (active === reino || active === murray);
let musG = null;
function musicToggle() { if (!mowing()) return; MUS.on = !MUS.on; musicBtn(); }
function musicBtn() { const b = document.getElementById('musbtn'); b.classList.toggle('on', MUS.on); b.setAttribute('aria-pressed', MUS.on); }
function musicDecode() {                                       // puretaan vain soiva kappale (24 kHz mono), ettei muisti täyty
  if (MUS.busy) return; const i = MUS.i; MUS.busy = true;
  const bin = atob(SND_MUSIC[i]), u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
  const ok = b => { MUS.buf = b; MUS.bufI = i; MUS.busy = false; }, bad = () => { MUS.busy = false; MUS.on = false; musicBtn(); };
  let c = AC; try { c = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 24000); } catch (e) {}
  try { const p = c.decodeAudioData(u.buffer, ok, bad); if (p && p.catch) p.catch(() => {}); } catch (e) { bad(); }
}
function musicPause() {
  const s = MUS.src; if (!s) return; MUS.src = null; s.onended = null;
  MUS.pos = (MUS.pos + AC.currentTime - MUS.t0) % MUS.buf.duration; const t = AC.currentTime;
  musG.gain.cancelScheduledValues(t); musG.gain.setTargetAtTime(0, t, 0.05); try { s.stop(t + 0.25); } catch (e) {}
}
function musicStep(dt) {
  const want = MUS.on && mowing(); MUS.hp = approach(MUS.hp, want ? 1 : 0, 5 * dt);
  if (!AC || !tGain) return;
  if (engLP) { engLP.frequency.setTargetAtTime(want ? MUS.LP : 20000, AC.currentTime, 0.12); engDuck.gain.setTargetAtTime(want ? MUS.DUCK : 1, AC.currentTime, 0.12); }
  if (!want) { musicPause(); return; }
  if (MUS.src) return;
  if (MUS.bufI !== MUS.i) { MUS.buf = null; musicDecode(); return; }
  const s = MUS.src = AC.createBufferSource(), t = AC.currentTime; musG = AC.createGain(); s.buffer = MUS.buf; s.connect(musG).connect(master);
  musG.gain.setValueAtTime(0, t); musG.gain.setTargetAtTime(MUS.VOL, t, 0.08); MUS.t0 = t; s.start(t, MUS.pos);
  s.onended = () => { if (MUS.src !== s) return; MUS.src = null; MUS.pos = 0; MUS.i = (MUS.i + 1) % SND_MUSIC.length; };
}
function headphones(box, u, v, z, k) {                         // u = korvan kohta, v = pään puolileveys, z = [korva, päälaki]; laskeutuvat ylhäältä päähän
  if (MUS.hp <= 0) return; const d = (1 - MUS.hp) * 0.35, B = [34, 34, 40], C = [226, 48, 44];
  for (const sg of [1, -1]) { const s = (a, b) => sg > 0 ? [a, b] : [-b, -a];
    box(u - 0.03, u + 0.03, ...s(v, v + 0.04), z[0] + 0.08 + d, z[1] + 0.03 + d, B, k);
    box(u - 0.095, u + 0.095, ...s(v - 0.01, v + 0.05), z[0] - 0.11 + d, z[0] + 0.1 + d, B, k + 0.02); box(u - 0.06, u + 0.06, ...s(v + 0.05, v + 0.085), z[0] - 0.075 + d, z[0] + 0.065 + d, C, k + 0.05); }
  box(u - 0.035, u + 0.035, -v - 0.03, v + 0.03, z[1] + d, z[1] + 0.05 + d, B, k + 0.03);
}
