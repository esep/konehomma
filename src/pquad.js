/* ================= MÖNKIJÄ (Mikkolan talvi, kone 3): musta, nopea ja ketterä, vetää peräkärryä ================= */
// Kuljettajalla on musta takki, keltainen kaulus ja silmälasit. Kypärä on aina päässä. Mönkijä voi vetää peräkärryä (ptool.js): peruuta renkaaseen + välilyönti, napautus kippaa, pito irrottaa.
const START_Q = { x: gX(232), y: gY(720), h: 0 };                     // Navetan sisällä, keula eteläistä oviaukkoa kohti
const QCOL = { BL: [48, 49, 55], GR: [84, 86, 94], SEAT: [36, 36, 41], OR: [240, 88, 32], HUB: [66, 67, 74], JACK: [44, 44, 52], PANT: [58, 57, 62], YEL: [240, 196, 40], SKIN: [232, 184, 152], HELM: [206, 34, 44], WHT: [240, 240, 244], GLASS: [30, 30, 36] };

function quadReset() { resetMachine(quad, START_Q); Object.assign(quad, { rr: null, tip: false, smk: 0, lx: 0, ly: 0, wsp: 0 }); }
function quadStep(dt) {
  const Q = quad;
  Q.smk += (Math.abs(Q.speed) > 0.1 ? 4 : active === Q ? 1 : 0) * dt;                       // pieni moottori: vähän savua
  if (Q.smk >= 1) {
    Q.smk = 0; const c = Math.cos(Q.h), s = Math.sin(Q.h);
    if (smoke.length < 160) smoke.push({ x: Q.x - 1.05 * c - 0.25 * s, y: Q.y - 1.05 * s + 0.25 * c, z: 0.4, vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25, vz: 0.35 + Math.random() * 0.2, age: 0, life: 0.8 + Math.random() * 0.5, sz: 2, a: 0.4 });
  }
}
function quadOut() { return active === quad && quad.x > gX(268) || active === reino && reino.y > HB[0].y1 + 1 || active === murray && murray.x < gX(70); }     // mönkijä on ajanut ulos navetasta: eläimet voivat tulla käymään

function buildQuad(parts) {
  const Q = quad, K = kit(Q, parts), { W, Dv, box, plate, beam, wheel, lamp } = K, C = QCOL, sv = (a, b, sg) => sg > 0 ? [a, b] : [-b, -a];
  for (const sg of [1, -1]) { wheel(-0.72, sg * 0.56, 0, sg, Q.R, C.HUB, 0.15, 14); wheel(0.74, sg * 0.56, Q.steer, sg, Q.R, C.HUB, 0.14, 14); }
  box(-0.8, 0.8, -0.24, 0.24, 0.28, 0.5, COL.DK2);                    // runko
  for (const sg of [1, -1]) {
    box(-0.32, 0.34, ...sv(0.24, 0.54, sg), 0.24, 0.31, C.BL);       // jalkatila
    box(0.68, 0.78, ...sv(0.27, 0.36, sg), 0.4, 0.68, C.OR);         // oranssi jousi
    box(-0.78, -0.68, ...sv(0.27, 0.36, sg), 0.4, 0.68, C.OR);
  }
  box(-0.36, 0.42, -0.23, 0.23, 0.48, 0.76, C.BL);                    // keskirunko
  box(-1.06, -0.36, -0.38, 0.38, 0.56, 0.8, C.BL);                    // perä
  box(0.42, 1.06, -0.38, 0.38, 0.5, 0.82, C.BL);                      // keula
  for (const sg of [1, -1]) {
    box(0.4, 1.06, ...sv(0.38, 0.74, sg), 0.74, 0.82, C.GR, 0.12);   // lokasuojat
    box(-1.08, -0.38, ...sv(0.38, 0.74, sg), 0.74, 0.82, C.GR, 0.12);
    box(-0.32, 0.38, ...sv(0.23, 0.245, sg), 0.62, 0.68, C.OR, 0.05);   // oranssi raita
    box(0.6, 0.95, ...sv(0.74, 0.75, sg), 0.76, 0.8, C.OR, 0.14);
  }
  box(1.06, 1.1, -0.36, 0.36, 0.56, 0.78, C.GR, 0.04); lamp(1.11, 0.24, 0.62); lamp(1.11, -0.24, 0.62);
  box(1.1, 1.2, -0.26, 0.26, 0.3, 0.52, COL.DK);                      // etupuskuri
  box(0.5, 1.1, -0.5, 0.5, 0.88, 0.92, COL.DK2, 0.18);                // etuteline
  box(-1.14, -0.7, -0.5, 0.5, 0.88, 0.92, COL.DK2, 0.18);             // takateline
  box(-0.72, 0.34, -0.2, 0.2, 0.78, 0.92, C.SEAT, 0.1);               // istuin
  box(-0.8, -0.7, -0.22, 0.22, 0.92, 1.42, C.SEAT, 0.05);             // selkänoja
  const rev = Q.speed < -0.03 || (active === Q && keys.down && Q.speed < 0.2);
  for (const v of [-0.28, 0.28]) plate([W(-1.09, v - 0.08, 0.62), W(-1.09, v + 0.08, 0.62), W(-1.09, v + 0.08, 0.72), W(-1.09, v - 0.08, 0.72)], rev ? [255, 70, 60] : [200, 34, 38], 0.3, Dv(-1, 0, 0));
  if (rev) lamps.push({ col: 'rgba(255,40,30,0.16)', dot: 'rgba(255,90,70,0.7)', r: 4, p: W(-1.1, 0, 0.67), g0: W(-1.2, 0, 0), g1: W(-2.9, 0.5, 0), g2: W(-2.9, -0.5, 0) });

  box(-1.4, -1.06, -0.05, 0.05, 0.42, 0.52, COL.DK);                  // vetokoukku (peräkärrylle)
  // ohjaustanko kääntyy eturenkaiden mukana
  const hp = W(0.42, 0, 0), H = kit({ x: hp[0], y: hp[1], h: Q.h + Q.steer * 0.8, roll: 0 }, parts);
  H.box(-0.05, 0.06, -0.07, 0.07, 0.82, 1.2, COL.DK2, 0.1);
  H.box(-0.05, 0.03, -0.48, 0.48, 1.18, 1.25, COL.DK2, 0.12);
  for (const sg of [1, -1]) {
    H.box(0.04, 0.12, ...sv(0.28, 0.54, sg), 1.14, 1.3, C.GR, 0.14);                           // käsisuojat
    H.box(-0.02, 0.02, ...sv(0.36, 0.4, sg), 1.25, 1.46, COL.DK, 0.14); H.box(-0.03, 0.02, ...sv(0.34, 0.5, sg), 1.46, 1.62, COL.DK2, 0.15);   // peilit
  }
  if (active !== Q) return;                                           // kuljettaja näkyy vain ajettavassa koneessa
  for (const sg of [1, -1]) {
    box(-0.3, 0.24, ...sv(0.13, 0.33, sg), 0.86, 1.04, C.PANT, 0.22);                          // reidet
    box(0.1, 0.27, ...sv(0.24, 0.4, sg), 0.34, 0.92, C.PANT, 0.2); box(0.08, 0.36, ...sv(0.24, 0.41, sg), 0.3, 0.42, COL.DK2, 0.2);   // sääret ja kengät
    const [hu, hv] = barHand(Q, sg), eu = 0.1 + (hu - 0.38) * 0.5, ev = sg * 0.36;             // kädet ohjaustangon kahvoilla, kyynärpää seuraa puoliksi
    beam([-0.2, sg * 0.32, 1.5], [eu + 0.02, ev, 1.26], 0.075, 0.08, C.JACK); beam([eu - 0.02, (ev + hv) / 2, 1.27], [hu + 0.02, (ev + hv) / 2, 1.24], 0.065, 0.07, C.JACK);
    for (let i = parts.length - 2; i < parts.length; i++) parts[i].k += 0.3;
    box(hu - 0.05, hu + 0.05, hv - 0.06, hv + 0.06, 1.2, 1.31, C.SKIN, 0.32);
  }
  box(-0.42, -0.1, -0.25, 0.25, 0.94, 1.2, C.JACK, 0.24); box(-0.42, -0.1, -0.25, 0.25, 1.2, 1.25, COL.SIL, 0.25); box(-0.42, -0.1, -0.25, 0.25, 1.25, 1.56, C.JACK, 0.27);   // takki ja heijastinnauha
  box(-0.38, -0.12, -0.13, 0.13, 1.56, 1.63, C.YEL, 0.3);             // keltainen kaulus
  const helm = (k, u, w) => {                                          // punainen kypärä, valkoinen raita ja tumma visiiri
    box(u - 0.18, u + 0.18, -0.18, 0.18, w, w + 0.36, C.HELM, k); box(u - 0.17, u + 0.16, -0.05, 0.05, w + 0.36, w + 0.385, C.WHT, k + 0.02);
    box(u + 0.18, u + 0.2, -0.15, 0.15, w + 0.12, w + 0.27, C.GLASS, k + 0.02);
    for (const sg of [1, -1]) box(u + 0.02, u + 0.18, ...sv(0.18, 0.19, sg), w + 0.12, w + 0.27, C.GLASS, k + 0.02);
  };
  helm(0.32, -0.24, 1.62);                                             // kypärä on aina päässä
}
