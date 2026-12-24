/* ================= TÖRMÄYSESTO: koneella tai peräkärryllä ei voi ajaa ketun eikä hirven päälle ================= */
// Eläin väistää ensin itse (foxStep, stagStep). Tämä on varmistus: kone jarruttaa eläimen edessä, eläin siirtyy vähän sivuun,
// ja jos se ei mahdu, koko ruudunpäivityksen ajoliike perutaan. gap = pienin sallittu väli eläimen keskeltä koneen reunaan.
const ANIMALS = [{ A: FOX, gap: 0.75 }, { A: STAG, gap: 1.5 }];
const aniHere = A => A.st !== 'wait' && A.st !== 'done';
function bodyGap(m, x, y) {                                 // etäisyys koneen (tai kärryn) reunaan
  const c = Math.cos(m.h), s = Math.sin(m.h), u = (x - m.x) * c + (y - m.y) * s, v = -(x - m.x) * s + (y - m.y) * c;
  return Math.hypot(Math.max(m.rect[0] - u, 0, u - m.rect[1]), Math.max(Math.abs(v) - m.rect[2], 0));
}
function aniClear(x, y, gap) {
  const R = TL.trailer; return snowMachines.every(m => bodyGap(m, x, y) >= gap) && bodyGap({ x: R.x, y: R.y, h: R.h, rect: TRL_OBST.rect }, x, y) >= gap;
}
function aniBrake(m) {                                      // kone hidastaa pehmeästi, jos eläin on ajolinjalla eikä ehdi alta pois
  if (!m.speed) return;
  const c = Math.cos(m.h), s = Math.sin(m.h);
  for (const { A, gap } of ANIMALS) if (aniHere(A)) {
    const u = (A.x - m.x) * c + (A.y - m.y) * s, v = -(A.x - m.x) * s + (A.y - m.y) * c;
    if (Math.abs(v) > m.rect[2] + gap + 0.15 || u * m.speed < 0) continue;
    const mx = Math.max(0, bodyGap(m, A.x, A.y) - gap - 0.25) * 2.2 + A.mv; if (Math.abs(m.speed) > mx) m.speed = Math.sign(m.speed) * mx;
  }
}
function aniGuard({ A, gap }, max) {                        // eläin siirtyy enintään max yksikköä, jos kone on liian lähellä; false = ei mahdu
  if (!aniHere(A) || aniClear(A.x, A.y, gap)) return true;
  for (let r = 0.04; r < max; r += 0.04) for (let k = 0; k < 24; k++) { const a = k / 24 * 6.2832, x = A.x + Math.cos(a) * r, y = A.y + Math.sin(a) * r; if (foxFree(x, y) && aniClear(x, y, gap)) { A.x = x; A.y = y; A.flee = true; return true; } }
  return false;
}
let aniSnap = null;                                         // koneiden, kärryn ja eläinten paikat ruudunpäivityksen alussa
function aniFrameStart() {
  const R = TL.trailer, a = ANIMALS.map(q => aniHere(q.A) && aniClear(q.A.x, q.A.y, q.gap) ? [q.A.x, q.A.y] : null);
  aniSnap = a.some(Boolean) ? { a, r: [R.x, R.y, R.h], m: snowMachines.map(m => [m.x, m.y, m.h]) } : null;
}
function aniFrameEnd() {
  const S = aniSnap, had = i => S && S.a[i];
  if (ANIMALS.some((q, i) => had(i) && !aniGuard(q, 0.25))) {
    const R = TL.trailer; [R.x, R.y, R.h] = S.r;
    snowMachines.forEach((m, i) => { [m.x, m.y, m.h] = S.m[i]; m.speed = m.wsp = m.lx = m.ly = 0; });
    ANIMALS.forEach((q, i) => { if (had(i) && aniHere(q.A)) { [q.A.x, q.A.y] = S.a[i]; q.A.flee = true; } });
  }
  ANIMALS.forEach((q, i) => { if (!had(i)) aniGuard(q, 4); });       // eläin tuli juuri kentälle tai kone siirrettiin sen viereen
}
