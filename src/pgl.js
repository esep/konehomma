/* ---------- WebGL-piirto (haara exp/webgl) ----------
   Päänäytön `ctx` korvataan shimillä, joka tarjoaa saman Canvas 2D -rajapinnan osajoukon (se, mitä peli käyttää) ja kirjoittaa kaiken
   yhteen kolmiolistaan: suorakulmiot, monikulmiot (täyttö + viiva), ellipsit/ympyrät, kuvat (atlas) ja teksti (välimuistitettu sprite).
   Koska KAIKKI menee samaan virtaan, piirtojärjestys säilyy (ei 2D-kerrosta GL:n päällä).
   ?gl=0 = pelkkä Canvas 2D (varapolku ja vertailukuvat). Epäonnistuessa (ei WebGL:ää, shaderi ei käänny) palataan 2D:hen.
   Pois jätetty: ei kaarevia polkuja (arc/ellipse = monikulmio), ei liukuvärejä, ei kuviotäyttöä (peli ei käytä niitä main-ctx:ssä). */
const GL_ON = !/[?&]gl=0\b/.test(location.search);
let GL_ACTIVE = false;
class GLPath {                                  // Path2D-korvike GL-tilassa: tallettaa osapolut käyttäjäkoordinaateissa (muunnos tehdään piirrettäessä)
  constructor() { this.sub = []; this.cur = null; }
  moveTo(x, y) { this.cur = [x, y]; this.sub.push(this.cur); }
  lineTo(x, y) { if (!this.cur) this.moveTo(x, y); else this.cur.push(x, y); }
  closePath() { if (this.cur) { this.cur.closed = true; this.cur = null; } }
}
const newPath = () => GL_ACTIVE ? new GLPath() : new Path2D();
function glMake(cv) {
  if (!GL_ON) return null;
  const VS = 'attribute vec2 p;attribute vec2 t;attribute vec4 c;uniform vec2 R;varying vec2 vt;varying vec4 vc;void main(){vt=t;vc=c;gl_Position=vec4(p.x/R.x*2.0-1.0,1.0-p.y/R.y*2.0,0.0,1.0);}';
  const FS = 'precision mediump float;uniform sampler2D s;varying vec2 vt;varying vec4 vc;void main(){gl_FragColor=texture2D(s,vt)*vc;}';
  /* lämpöväreily: kuva luetaan tekstuurista hieman siirrettynä; siirtymä on sama aaltokenttä koko ruudulla, vt = etäisyys läikän keskeltä */
  const HFS = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nuniform sampler2D s;uniform vec2 R;uniform float T;varying vec2 vt;varying vec4 vc;void main(){float m=clamp(1.0-dot(vt,vt),0.0,1.0);m*=vc.a;vec2 p=gl_FragCoord.xy;if(m<0.2+0.12*sin(p.y*0.9-T*6.0+p.x*0.5))discard;'
    + 'float w=sin(p.y*0.52-T*7.0+1.6*sin(p.x*0.11+T))+0.7*sin(p.y*0.27-T*4.3+p.x*0.08);vec2 q=(floor(p+vec2(w*0.85,0.6*cos(p.x*0.21-T*5.0))*min(1.0,m*2.2))+0.5)/R;gl_FragColor=vec4(texture2D(s,q).rgb,1.0);}';
  const build = (g, fs = FS) => {
    const mk = (ty, src) => { const sh = g.createShader(ty); g.shaderSource(sh, src); g.compileShader(sh); if (!g.getShaderParameter(sh, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(sh)); return sh; };
    const pr = g.createProgram(); g.attachShader(pr, mk(g.VERTEX_SHADER, VS)); g.attachShader(pr, mk(g.FRAGMENT_SHADER, fs));
    g.bindAttribLocation(pr, 0, 'p'); g.bindAttribLocation(pr, 1, 't'); g.bindAttribLocation(pr, 2, 'c'); g.linkProgram(pr);
    if (!g.getProgramParameter(pr, g.LINK_STATUS)) throw new Error('link'); return pr;
  };
  let gl;
  try {                                         // koe erillisellä canvasilla: jos tämä ei onnistu, päänäytön canvas jää 2D:lle
    const pc = document.createElement('canvas'), pg = pc.getContext('webgl', { stencil: true });
    if (!pg || pg.getParameter(pg.MAX_TEXTURE_SIZE) < 2800) return null;
    build(pg);
    gl = cv.getContext('webgl', { alpha: false, antialias: !/[?&]glaa=0\b/.test(location.search), stencil: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) return null;
  } catch (e) { return null; }
  const CAP = 30000, F = new Float32Array(CAP * 5), U = new Uint32Array(F.buffer);   // kärki: x, y, u, v, väri (premultiplied RGBA tavuina)
  let uR = null;
  let prog = null, hp = null, hR = null, hT = null, sceneT = null, sceneW = 0, sceneH = 0;
  const setup = () => {                          // GL-tila alusta: käynnistyksessä ja kun kadonnut konteksti palautuu
    hp = null; sceneT = null; sceneW = sceneH = 0; try { hp = build(gl, HFS); gl.useProgram(hp); gl.uniform1i(gl.getUniformLocation(hp, 's'), 0); hR = gl.getUniformLocation(hp, 'R'); hT = gl.getUniformLocation(hp, 'T'); } catch (e) { hp = null; }      // ilman väreilyä pärjätään
    prog = build(gl); gl.useProgram(prog);
    uR = gl.getUniformLocation(prog, 'R'); gl.uniform1i(gl.getUniformLocation(prog, 's'), 0);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, F.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 16);
  };
  setup();
  let n = 0, curTex = null, bound = null, curBlend = 0, lastW = 0, lastH = 0, clipOn = false;
  const stat = { fsten: 0, fclip: 0, ftex: 0, fbig: 0, fcap: 0, flushes: 0, verts: 0, uploads: 0, upBytes: 0 };

  /* ----- tekstuurit: pienet spritet jaetaan atlakseen, isot (maa, jäljet, lumikerrokset) saavat oman ----- */
  const newTex = (w, h) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); bound = t;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  };
  const AS = 2048, atlases = [];
  const newAtlas = () => {
    const a = { t: newTex(AS, AS), x: 3, y: 0, rh: 0, w: AS, h: AS };
    if (!atlases.length) { const wc = document.createElement('canvas'); wc.width = wc.height = 2; const wg = wc.getContext('2d'); wg.fillStyle = '#fff'; wg.fillRect(0, 0, 2, 2); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, wc); a.rh = 2; }
    atlases.push(a); return a;
  };
  let atl = newAtlas();
  const WU = 1 / AS, WH = { t: atl.t, u: WU, v: WU };               // valkoinen texel: yksiväriset piirrot jakavat erän spritejen kanssa
  let IM = new WeakMap();
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); });   // puhelin vapautti grafiikkamuistin: pyydetään konteksti takaisin
  cv.addEventListener('webglcontextrestored', () => {                      // tekstuurit rakentuvat uudelleen lähdecanvaseista
    n = 0; curTex = bound = null; curBlend = 0; lastW = lastH = 0; clipOn = false; atlases.length = 0; IM = new WeakMap();
    setup(); atl = newAtlas(); WH.t = atl.t; if (typeof glRestored === 'function') glRestored();
  });
  const info = img => {
    let r = IM.get(img); if (r) return r;
    const w = img.width, h = img.height;
    flush(); stat.uploads++;
    if (w > 192 || h > 192) {                                            // iso: oma tekstuuri
      const t = newTex(0, 0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); stat.upBytes += w * h * 4;
      r = { t, ax: 0, ay: 0, aw: w, ah: h, big: true, dr: null, img };
    } else {
      if (atl.x + w + 1 > atl.w) { atl.x = 1; atl.y += atl.rh + 1; atl.rh = 0; }
      if (atl.y + h + 1 > atl.h) { atl = newAtlas(); atl.x = 1; atl.y = 1; }
      gl.bindTexture(gl.TEXTURE_2D, atl.t); bound = atl.t;
      gl.texSubImage2D(gl.TEXTURE_2D, 0, atl.x, atl.y, gl.RGBA, gl.UNSIGNED_BYTE, img); stat.upBytes += w * h * 4;
      r = { t: atl.t, ax: atl.x, ay: atl.y, aw: atl.w, ah: atl.h, big: false, dr: null, img }; atl.x += w + 1; atl.rh = Math.max(atl.rh, h);
    }
    IM.set(img, r); return r;
  };
  let scratch = null, sg = null, rawBuf = null;
  const GSKIP = (/[?&]gskip=([\w,]+)/.exec(location.search) || [0, 0])[1]; const GSK = GSKIP ? new RegExp('^(' + GSKIP.replace(/,/g, '|') + ')$') : null;
  const NODIRTY = /[?&]gldirty=0\b/.test(location.search);
  const applyDirty = r => {                                              // muuttunut alue isoon tekstuuriin
    const d = r.dr; r.dr = null; if (!d || NODIRTY || (GSK && GSK.test(r.img.id || ''))) return;
    const w = d.x1 - d.x0 + 1, h = d.y1 - d.y0 + 1; if (w <= 0 || h <= 0) return;
    flush();
    if (r.raw) {                                                 // CPU-puolen pikselit suoraan tekstuuriin (ei canvas-kierrosta); esikerrottu alfa
      const A = r.raw.data, st = r.raw.stride, ox = d.x0, oy = d.y0, n4 = w * h * 4; if (!rawBuf || rawBuf.length < n4) rawBuf = new Uint8Array(n4);
      for (let y = 0, o = 0; y < h; y++) { let s = ((oy + y) * st + ox) * 4; for (let x = 0; x < w; x++, s += 4, o += 4) { const a = A[s + 3]; if (a === 255) { rawBuf[o] = A[s]; rawBuf[o + 1] = A[s + 1]; rawBuf[o + 2] = A[s + 2]; rawBuf[o + 3] = 255; } else { const k = a / 255; rawBuf[o] = A[s] * k + 0.5; rawBuf[o + 1] = A[s + 1] * k + 0.5; rawBuf[o + 2] = A[s + 2] * k + 0.5; rawBuf[o + 3] = a; } } }
      gl.bindTexture(gl.TEXTURE_2D, r.t); bound = r.t;
      gl.texSubImage2D(gl.TEXTURE_2D, 0, r.ax + d.x0, r.ay + d.y0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rawBuf.subarray(0, n4));
      stat.uploads++; stat.upBytes += n4; return;
    }
    if (!scratch) { scratch = document.createElement('canvas'); sg = scratch.getContext('2d'); }
    if (scratch.width < w || scratch.height < h) { scratch.width = Math.max(scratch.width, w); scratch.height = Math.max(scratch.height, h); }
    sg.clearRect(0, 0, scratch.width, scratch.height); sg.drawImage(r.img, d.x0, d.y0, w, h, 0, 0, w, h);
    gl.bindTexture(gl.TEXTURE_2D, r.t); bound = r.t;
    gl.texSubImage2D(gl.TEXTURE_2D, 0, r.ax + d.x0, r.ay + d.y0, gl.RGBA, gl.UNSIGNED_BYTE, scratch.width === w && scratch.height === h ? scratch : (() => { const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; c2.getContext('2d').drawImage(scratch, 0, 0, w, h, 0, 0, w, h); return c2; })());
    stat.uploads++; stat.upBytes += w * h * 4;
  };

  /* ----- erä ----- */
  const flush = () => {
    if (!n) return;
    if (bound !== curTex) { gl.bindTexture(gl.TEXTURE_2D, curTex); bound = curTex; }
    const W = cv.width, H = cv.height;
    if (W !== lastW || H !== lastH) { lastW = W; lastH = H; gl.viewport(0, 0, W, H); gl.uniform2f(uR, W, H); }
    if (curBlend) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, F.subarray(0, n * 5)); gl.drawArrays(gl.TRIANGLES, 0, n);
    stat.flushes++; stat.verts += n; n = 0;
  };
  const use = (t, bl) => { if ((t !== curTex || bl !== curBlend) && n) { stat.ftex++; flush(); } curTex = t; curBlend = bl; };
  const vtx = (x, y, u, v, c) => { const o = n * 5; F[o] = x; F[o + 1] = y; F[o + 2] = u; F[o + 3] = v; U[o + 4] = c; n++; };
  const room = k => { if (n + k > CAP) { stat.fcap++; flush(); } };

  /* ----- väri ----- */
  const CC = new Map(); let cx2 = null;
  const parseCol = s => {
    let c = CC.get(s); if (c) return c; let m;
    if (s[0] === '#') {
      if (s.length === 4) c = [parseInt(s[1] + s[1], 16), parseInt(s[2] + s[2], 16), parseInt(s[3] + s[3], 16), 1];
      else c = [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 1];
    } else if ((m = /^rgba?\(([^)]+)\)/.exec(s))) { const p = m[1].split(',').map(Number); c = [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    else { if (!cx2) cx2 = document.createElement('canvas').getContext('2d'); cx2.fillStyle = '#000'; cx2.fillStyle = s; c = parseCol(cx2.fillStyle); }
    CC.set(s, c); return c;
  };
  const pack = (c, al) => { const a = c[3] * al; return ((Math.round(a * 255) << 24) | (Math.round(c[2] * a) << 16) | (Math.round(c[1] * a) << 8) | Math.round(c[0] * a)) >>> 0; };

  /* ----- tila ----- */
  const S = { canvas: cv, fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, globalCompositeOperation: 'source-over', lineWidth: 1, lineJoin: 'miter', lineCap: 'butt', lineDashOffset: 0, imageSmoothingEnabled: false, font: '10px sans-serif', textAlign: 'left', textBaseline: 'alphabetic' };
  let M = [1, 0, 0, 1, 0, 0], dash = [], stack = [];
  const TX = (x, y) => M[0] * x + M[2] * y + M[4], TY = (x, y) => M[1] * x + M[3] * y + M[5];
  S.save = () => stack.push({ fs: S.fillStyle, ss: S.strokeStyle, ga: S.globalAlpha, gc: S.globalCompositeOperation, lw: S.lineWidth, lj: S.lineJoin, lc: S.lineCap, ld: S.lineDashOffset, ft: S.font, ta: S.textAlign, M: M.slice(), dash: dash.slice(), clip: clipOn });
  S.restore = () => {
    const s = stack.pop(); if (!s) return;
    S.fillStyle = s.fs; S.strokeStyle = s.ss; S.globalAlpha = s.ga; S.globalCompositeOperation = s.gc; S.lineWidth = s.lw; S.lineJoin = s.lj; S.lineCap = s.lc; S.lineDashOffset = s.ld; S.font = s.ft; S.textAlign = s.ta; M = s.M; dash = s.dash;
    if (clipOn && !s.clip) { flush(); clipOn = false; gl.disable(gl.STENCIL_TEST); }
  };
  S.translate = (x, y) => { M[4] += M[0] * x + M[2] * y; M[5] += M[1] * x + M[3] * y; };
  S.scale = (x, y) => { M[0] *= x; M[1] *= x; M[2] *= y; M[3] *= y; };
  S.rotate = a => { const c = Math.cos(a), s = Math.sin(a), [m0, m1, m2, m3] = M; M[0] = m0 * c + m2 * s; M[1] = m1 * c + m3 * s; M[2] = -m0 * s + m2 * c; M[3] = -m1 * s + m3 * c; };
  S.setTransform = (a, b, c, d, e, f) => { M = [a, b, c, d, e, f]; };
  S.setLineDash = a => { dash = a.slice(); };
  const bl = () => S.globalCompositeOperation === 'lighter' ? 1 : 0;

  /* ----- suorakulmio ja kuva ----- */
  const quad = (t, u0, v0, u1, v1, x0, y0, x1, y1, x2, y2, x3, y3, c) => {
    use(t, bl()); room(6);
    vtx(x0, y0, u0, v0, c); vtx(x1, y1, u1, v0, c); vtx(x3, y3, u0, v1, c); vtx(x1, y1, u1, v0, c); vtx(x2, y2, u1, v1, c); vtx(x3, y3, u0, v1, c);
  };
  S.fillRect = (x, y, w, h) => {
    const c = pack(parseCol(S.fillStyle), S.globalAlpha), x1 = x + w, y1 = y + h;
    quad(WH.t, WH.u, WH.v, WH.u, WH.v, TX(x, y), TY(x, y), TX(x1, y), TY(x1, y), TX(x1, y1), TY(x1, y1), TX(x, y1), TY(x, y1), c);
  };
  S.clearRect = () => {};
  S.drawImage = (img, a, b, c, d, e, f, g, h) => {
    let sx = 0, sy = 0, sw = img.width, sh = img.height, dx, dy, dw, dh;
    if (e === undefined) { dx = a; dy = b; dw = c === undefined ? sw : c; dh = d === undefined ? sh : d; }
    else { sx = a; sy = b; sw = c; sh = d; dx = e; dy = f; dw = g; dh = h; }
    if (!sw || !sh) return;
    const r = info(img);
    if (r.dr) applyDirty(r);
    const al = S.globalAlpha, col = pack([255, 255, 255, 1], al);
    const u0 = (r.ax + sx) / r.aw, v0 = (r.ay + sy) / r.ah, u1 = (r.ax + sx + sw) / r.aw, v1 = (r.ay + sy + sh) / r.ah, x1 = dx + dw, y1 = dy + dh;
    quad(r.t, u0, v0, u1, v1, TX(dx, dy), TY(dx, dy), TX(x1, dy), TY(x1, dy), TX(x1, y1), TY(x1, y1), TX(dx, y1), TY(dx, y1), col);
  };
  S.glRaw = (img, data, stride, x, y, w, h) => {                         // sama kuin glDirty, mutta pikselit tulevat RGBA-taulukosta
    const r = IM.get(img); if (!r || !r.big) { S.glDirty(img, x, y, w, h); return false; }
    r.raw = { data, stride }; S.glDirty(img, x, y, w, h); return true;
  };
  S.glDirty = (img, x, y, w, h) => {                                    // piirretty 2D-canvasiin: isot tekstuurit päivitetään vain muuttuneelta osalta
    const r = IM.get(img); if (!r) return;
    if (x === undefined) { x = 0; y = 0; w = img.width; h = img.height; }
    const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y)), x1 = Math.min(img.width - 1, Math.ceil(x + w)), y1 = Math.min(img.height - 1, Math.ceil(y + h));
    if (x1 < x0 || y1 < y0) return;
    if (!r.big) { stat.fbig++; flush(); gl.bindTexture(gl.TEXTURE_2D, r.t); bound = r.t; gl.texSubImage2D(gl.TEXTURE_2D, 0, r.ax, r.ay, gl.RGBA, gl.UNSIGNED_BYTE, img); return; }
    if (r.dr) { r.dr.x0 = Math.min(r.dr.x0, x0); r.dr.y0 = Math.min(r.dr.y0, y0); r.dr.x1 = Math.max(r.dr.x1, x1); r.dr.y1 = Math.max(r.dr.y1, y1); } else r.dr = { x0, y0, x1, y1 };
  };

  /* ----- polut ----- */
  let sub = [], cur = null;
  S.beginPath = () => { sub = []; cur = null; };
  S.moveTo = (x, y) => { cur = [TX(x, y), TY(x, y)]; sub.push(cur); };
  S.lineTo = (x, y) => { if (!cur) { S.moveTo(x, y); return; } cur.push(TX(x, y), TY(x, y)); };
  S.closePath = () => { if (cur) { cur.closed = true; cur = null; } };
  S.arc = (x, y, r, a0, a1) => S.ellipse(x, y, r, r, 0, a0, a1);
  S.ellipse = (x, y, rx, ry, rot, a0, a1) => {
    const k = Math.max(10, Math.min(48, Math.ceil(Math.max(rx, ry) * 2))), cr = Math.cos(rot), sr = Math.sin(rot), full = Math.abs(a1 - a0) >= 6.28;
    const kk = full ? k : Math.max(4, Math.ceil(k * Math.abs(a1 - a0) / 6.2832));
    for (let i = 0; i <= kk; i++) {
      if (full && i === kk) break;
      const a = a0 + (a1 - a0) * i / kk, px = Math.cos(a) * rx, py = Math.sin(a) * ry, wx = x + px * cr - py * sr, wy = y + px * sr + py * cr;
      i === 0 && !cur ? S.moveTo(wx, wy) : S.lineTo(wx, wy);
    }
    if (full && cur) { cur.closed = true; cur = null; }
  };
  const convex = p => {
    const m = p.length / 2; if (m < 3) return false; let sg = 0;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, k = (i + 2) % m, cr = (p[j * 2] - p[i * 2]) * (p[k * 2 + 1] - p[j * 2 + 1]) - (p[j * 2 + 1] - p[i * 2 + 1]) * (p[k * 2] - p[j * 2]);
      if (cr > 1e-6) { if (sg < 0) return false; sg = 1; } else if (cr < -1e-6) { if (sg > 0) return false; sg = -1; }
    }
    return true;
  };
  const fan = (p, c, tx, tu, tv) => {                                    // kolmiolegi ensimmäisestä pisteestä
    const m = p.length / 2; room((m - 2) * 3);
    for (let i = 1; i < m - 1; i++) { vtx(p[0], p[1], tu, tv, c); vtx(p[i * 2], p[i * 2 + 1], tu, tv, c); vtx(p[i * 2 + 2], p[i * 2 + 3], tu, tv, c); }
  };
  const earTris = p => {                                                 // yksinkertainen monikulmio -> kolmiot (korvaleikkaus), null jos ei onnistu
    let m = p.length / 2; if (m < 3 || m > 80) return null;
    const X = [], Y = [];
    for (let i = 0; i < m; i++) { const x = p[i * 2], y = p[i * 2 + 1]; if (X.length && Math.abs(x - X[X.length - 1]) < 1e-6 && Math.abs(y - Y[Y.length - 1]) < 1e-6) continue; X.push(x); Y.push(y); }
    while (X.length > 1 && Math.abs(X[0] - X[X.length - 1]) < 1e-6 && Math.abs(Y[0] - Y[Y.length - 1]) < 1e-6) { X.pop(); Y.pop(); }
    m = X.length; if (m < 3) return null;
    let ar = 0; for (let i = 0; i < m; i++) { const j = (i + 1) % m; ar += X[i] * Y[j] - X[j] * Y[i]; }
    if (Math.abs(ar) < 1e-9) return null;
    const sg = ar > 0 ? 1 : -1, idx = []; for (let i = 0; i < m; i++) idx.push(i);
    const out = []; let guard = m * m + 10;
    while (idx.length > 3 && guard-- > 0) {
      let found = false;
      for (let q = 0; q < idx.length; q++) {
        const a = idx[(q + idx.length - 1) % idx.length], b = idx[q], c = idx[(q + 1) % idx.length];
        const cr = ((X[b] - X[a]) * (Y[c] - Y[b]) - (Y[b] - Y[a]) * (X[c] - X[b])) * sg;
        if (cr <= 1e-9) continue;
        let ok = true;
        for (const k of idx) {
          if (k === a || k === b || k === c) continue;
          const d1 = ((X[b] - X[a]) * (Y[k] - Y[a]) - (Y[b] - Y[a]) * (X[k] - X[a])) * sg, d2 = ((X[c] - X[b]) * (Y[k] - Y[b]) - (Y[c] - Y[b]) * (X[k] - X[b])) * sg, d3 = ((X[a] - X[c]) * (Y[k] - Y[c]) - (Y[a] - Y[c]) * (X[k] - X[c])) * sg;
          if (d1 >= -1e-9 && d2 >= -1e-9 && d3 >= -1e-9) { ok = false; break; }
        }
        if (!ok) continue;
        out.push(X[a], Y[a], X[b], Y[b], X[c], Y[c]); idx.splice(q, 1); found = true; break;
      }
      if (!found) return null;
    }
    if (idx.length === 3) out.push(X[idx[0]], Y[idx[0]], X[idx[1]], Y[idx[1]], X[idx[2]], Y[idx[2]]);
    return out;
  };
  const triFill = (t, c) => { room(t.length / 2); for (let i = 0; i < t.length; i += 2) vtx(t[i], t[i + 1], WH.u, WH.v, c); };
  const noOverlap = ps => {                                              // bbox:t erillään -> ei päällekkäisyyttä
    const bb = ps.map(p => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); } return [x0, y0, x1, y1]; });
    for (let i = 0; i < bb.length; i++) for (let j = i + 1; j < bb.length; j++) if (bb[i][0] < bb[j][2] && bb[j][0] < bb[i][2] && bb[i][1] < bb[j][3] && bb[j][1] < bb[i][3]) return false;
    return true;
  };
  const area2 = p => { let a = 0; const m = p.length / 2; for (let i = 0; i < m; i++) { const j = (i + 1) % m; a += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } return a; };
  const clipHalf = (p, ax, ay, bx, by, sg, keepInside) => {            // puolitaso reunan a->b vasen/oikea puoli (sg = kuvion kierto)
    const out = [], m = p.length / 2, f = (x, y) => ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) * sg;
    for (let i = 0; i < m; i++) {
      const x0 = p[i * 2], y0 = p[i * 2 + 1], x1 = p[((i + 1) % m) * 2], y1 = p[((i + 1) % m) * 2 + 1];
      let d0 = f(x0, y0), d1 = f(x1, y1); if (!keepInside) { d0 = -d0; d1 = -d1; }
      if (d0 >= 0) out.push(x0, y0);
      if ((d0 >= 0) !== (d1 >= 0)) { const t = d0 / (d0 - d1); out.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); }
    }
    return out;
  };
  const subtractConvex = (pc, q) => {                                   // pc (kupera) miinus q (kupera) -> kupera palaset
    const m = q.length / 2, sg = area2(q) > 0 ? 1 : -1, res = []; let rest = pc;
    for (let e = 0; e < m && rest.length >= 6; e++) {
      const ax = q[e * 2], ay = q[e * 2 + 1], bx = q[((e + 1) % m) * 2], by = q[((e + 1) % m) * 2 + 1];
      const o = clipHalf(rest, ax, ay, bx, by, sg, false); if (o.length >= 6) res.push(o);
      rest = clipHalf(rest, ax, ay, bx, by, sg, true);
    }
    return res;
  };
  const unionPieces = ps => {                                            // kupera yhdiste: jokainen kuvio miinus aiemmat -> kupera palaset
    const sg = area2(ps[0]) > 0 ? 1 : -1, res = [];
    for (let i = 0; i < ps.length; i++) {
      if ((area2(ps[i]) > 0 ? 1 : -1) !== sg) return null;
      let pieces = [ps[i]];
      for (let j = 0; j < i; j++) {
        const q = ps[j], m = q.length / 2, next = []; 
        for (const pc of pieces) {
          let rest = pc;
          for (let e = 0; e < m && rest.length >= 6; e++) {
            const ax = q[e * 2], ay = q[e * 2 + 1], bx = q[((e + 1) % m) * 2], by = q[((e + 1) % m) * 2 + 1];
            const outP = clipHalf(rest, ax, ay, bx, by, sg, false); if (outP.length >= 6) next.push(outP);
            rest = clipHalf(rest, ax, ay, bx, by, sg, true);
          }
        }
        pieces = next; if (pieces.length > 12) return null;
      }
      for (const pc of pieces) res.push(pc);
    }
    return res;
  };
  const stencilNormal = () => { if (clipOn) { gl.enable(gl.STENCIL_TEST); gl.stencilMask(0); gl.stencilFunc(gl.EQUAL, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); } else gl.disable(gl.STENCIL_TEST); };
  const fillStencil = (subs, c, uni) => {      /* uni: samansuuntaiset kuperat kuviot yhdistetään (kuten canvasin nonzero), päällekkäisyys ei tee reikää */                                     // mielivaltainen / reikäinen monikulmio: stencil (even-odd) + peittosuorakulmio
    stat.fsten++; flush(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of subs) for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
    if (x1 < x0) return;
    gl.enable(gl.STENCIL_TEST); gl.colorMask(false, false, false, false); gl.stencilMask(2); gl.stencilFunc(gl.ALWAYS, uni ? 2 : 0, 2); gl.stencilOp(gl.KEEP, gl.KEEP, uni ? gl.REPLACE : gl.INVERT);
    use(WH.t, 0); for (const p of subs) if (p.length >= 6) fan(p, 0, 0, WH.u, WH.v); flush();
    gl.colorMask(true, true, true, true); const ref = clipOn ? 3 : 2; gl.stencilFunc(gl.EQUAL, ref, ref); gl.stencilOp(gl.ZERO, gl.ZERO, gl.ZERO);
    use(WH.t, bl()); room(6); vtx(x0, y0, WH.u, WH.v, c); vtx(x1, y0, WH.u, WH.v, c); vtx(x0, y1, WH.u, WH.v, c); vtx(x1, y0, WH.u, WH.v, c); vtx(x1, y1, WH.u, WH.v, c); vtx(x0, y1, WH.u, WH.v, c); flush();
    stencilNormal();
  };
  S.fillTriGrad = (p, cs) => {                                          // kolmio kärkikohtaisilla väreillä (valokeilojen sileä häivytys); 2D-varapolku tekee saman lineaarigradientilla
    use(WH.t, bl()); room(3);
    for (let i = 0; i < 3; i++) vtx(TX(p[i * 2], p[i * 2 + 1]), TY(p[i * 2], p[i * 2 + 1]), WH.u, WH.v, pack(parseCol(cs[i]), S.globalAlpha));
  };
  S.fill = rule => {
    const c = pack(parseCol(S.fillStyle), S.globalAlpha), ps = sub.filter(p => p.length >= 6);
    if (!ps.length) return;
    if (ps.length === 1 && convex(ps[0])) { use(WH.t, bl()); fan(ps[0], c, 0, WH.u, WH.v); return; }
    if (ps.length === 1 || noOverlap(ps)) {
      const ts = []; let okAll = true;
      for (const p of ps) { if (convex(p)) { const m = p.length / 2, t = []; for (let i = 1; i < m - 1; i++) t.push(p[0], p[1], p[i * 2], p[i * 2 + 1], p[i * 2 + 2], p[i * 2 + 3]); ts.push(t); } else { const t = earTris(p); if (!t) { okAll = false; break; } ts.push(t); } }
      if (okAll) { use(WH.t, bl()); for (const t of ts) triFill(t, c); return; }
    }
    if (rule === 'evenodd' && ps.length === 2 && ps.every(convex)) {
      const pcs = subtractConvex(ps[0], ps[1]).concat(subtractConvex(ps[1], ps[0]));
      use(WH.t, bl()); for (const q of pcs) fan(q, c, 0, WH.u, WH.v); return;
    }
    if (rule !== 'evenodd' && ps.length <= 4 && ps.every(convex)) {
      const pcs = unionPieces(ps);
      if (pcs) { use(WH.t, bl()); for (const q of pcs) if (q.length >= 6) fan(q, c, 0, WH.u, WH.v); return; }
    }
    fillStencil(ps, c, rule !== 'evenodd' && ps.length > 1 && ps.every(p => convex(p) && area2(p) > 0 === area2(ps[0]) > 0));
  };
  S.clip = () => {
    const ps = sub.filter(p => p.length >= 6); stat.fclip++; flush();
    gl.enable(gl.STENCIL_TEST); gl.stencilMask(0xff); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT);
    gl.colorMask(false, false, false, false); gl.stencilMask(1); gl.stencilFunc(gl.ALWAYS, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    use(WH.t, 0); for (const p of ps) if (convex(p)) fan(p, 0, 0, WH.u, WH.v); flush();
    gl.colorMask(true, true, true, true); clipOn = true; stencilNormal();
  };

  /* ----- viivat (paksuus, katkoviiva) ----- */
  const seg = (x0, y0, x1, y1, hw, c) => {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < 1e-6) return;
    const nx = -dy / L * hw, ny = dx / L * hw; use(WH.t, bl()); room(6);
    vtx(x0 + nx, y0 + ny, WH.u, WH.v, c); vtx(x1 + nx, y1 + ny, WH.u, WH.v, c); vtx(x0 - nx, y0 - ny, WH.u, WH.v, c);
    vtx(x1 + nx, y1 + ny, WH.u, WH.v, c); vtx(x1 - nx, y1 - ny, WH.u, WH.v, c); vtx(x0 - nx, y0 - ny, WH.u, WH.v, c);
  };
  const joint = (x, y, hw, c) => {                                       // pyöreä liitos (lineJoin round, paksuus >= 2)
    const k = 8; use(WH.t, bl()); room(k * 3);
    for (let i = 0; i < k; i++) { const a0 = i / k * 6.2832, a1 = (i + 1) / k * 6.2832; vtx(x, y, WH.u, WH.v, c); vtx(x + Math.cos(a0) * hw, y + Math.sin(a0) * hw, WH.u, WH.v, c); vtx(x + Math.cos(a1) * hw, y + Math.sin(a1) * hw, WH.u, WH.v, c); }
  };
  S.stroke = pth => {
    const src = pth ? pth.sub.map(p => { const q = p.slice(); for (let i = 0; i < q.length; i += 2) { const x = q[i], y = q[i + 1]; q[i] = TX(x, y); q[i + 1] = TY(x, y); } q.closed = p.closed; return q; }) : sub;
    const c = pack(parseCol(S.strokeStyle), S.globalAlpha), hw = S.lineWidth / 2, rj = S.lineJoin === 'round' && S.lineWidth >= 2, dsh = dash.length >= 2 && dash.some(v => v > 0);
    const per = dsh ? dash.reduce((a, b) => a + b, 0) * (dash.length % 2 ? 2 : 1) : 0, pat = dsh ? (dash.length % 2 ? dash.concat(dash) : dash) : null;
    for (const p of src) {
      const m = p.length / 2; if (m < 2) continue;
      const pts = []; for (let i = 0; i < m; i++) pts.push([p[i * 2], p[i * 2 + 1]]); if (p.closed) pts.push([p[0], p[1]]);
      if (!dsh) {
        for (let i = 0; i + 1 < pts.length; i++) seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], hw, c);
        if (rj) for (let i = 1; i + 1 < pts.length; i++) joint(pts[i][0], pts[i][1], hw, c);
        continue;
      }
      let ph = ((S.lineDashOffset % per) + per) % per, pi = 0, on = true;   // ph = paikka kuviossa polun alussa
      while (ph >= pat[pi]) { ph -= pat[pi]; pi = (pi + 1) % pat.length; on = !on; }
      let left = pat[pi] - ph;
      for (let i = 0; i + 1 < pts.length; i++) {
        let x0 = pts[i][0], y0 = pts[i][1]; const x1 = pts[i + 1][0], y1 = pts[i + 1][1], L = Math.hypot(x1 - x0, y1 - y0); let d = 0;
        if (L < 1e-6) continue; const ux = (x1 - x0) / L, uy = (y1 - y0) / L;
        while (d < L) {
          const t = Math.min(left, L - d);
          if (on) seg(x0 + ux * d, y0 + uy * d, x0 + ux * (d + t), y0 + uy * (d + t), hw, c);
          d += t; left -= t; if (left <= 1e-9) { pi = (pi + 1) % pat.length; on = !on; left = pat[pi]; if (left <= 0) left = 1e-3; }
        }
      }
    }
  };

  /* ----- teksti: piirretään kerran 2D-canvasille ja käytetään spritenä ----- */
  const TXT = new Map();
  const txtSprite = (txt, font, col, lw, stroke) => {
    const key = (stroke ? 's' : 'f') + '|' + font + '|' + col + '|' + lw + '|' + txt; let r = TXT.get(key); if (r) return r;
    const sz = +((/(\d+)px/.exec(font) || [0, 12])[1]), pad = 3 + Math.ceil(lw), c = document.createElement('canvas'), g = c.getContext('2d'); g.font = font;
    const w = Math.ceil(g.measureText(txt).width) + pad * 2, h = Math.ceil(sz * 1.5) + pad * 2; c.width = w; c.height = h; g.font = font; g.textBaseline = 'alphabetic';
    const base = pad + Math.round(sz * 1.15);
    if (stroke) { g.lineWidth = lw; g.lineJoin = 'round'; g.strokeStyle = col; g.strokeText(txt, pad, base); } else { g.fillStyle = col; g.fillText(txt, pad, base); }
    r = { c, w, pad, base }; TXT.set(key, r); return r;
  };
  const text = (txt, x, y, stroke) => {
    const r = txtSprite(txt, S.font, stroke ? S.strokeStyle : S.fillStyle, S.lineWidth, stroke), ox = S.textAlign === 'center' ? -(r.w - r.pad * 2) / 2 : S.textAlign === 'right' ? -(r.w - r.pad * 2) : 0;
    S.drawImage(r.c, Math.round(x + ox - r.pad), Math.round(y - r.base));
  };
  S.fillText = (t, x, y) => text(t, x, y, false);
  S.strokeText = (t, x, y) => text(t, x, y, true);
  S.heat = (list, T) => {                                                // list: [x, y, rx, ry, voima]; kopioi tähänastisen kuvan ja piirtää sen väreilevänä läikkien kohdalle
    if (!hp) return; flush(); if (lastW !== cv.width || lastH !== cv.height) return;
    if (!sceneT) sceneT = newTex(0, 0);
    gl.bindTexture(gl.TEXTURE_2D, sceneT); bound = sceneT;
    if (sceneW !== lastW || sceneH !== lastH) { sceneW = lastW; sceneH = lastH; gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, lastW, lastH, 0); } else gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, lastW, lastH);
    for (const [x, y, rx, ry, a] of list) { const c = pack([255, 255, 255, 1], a); vtx(x - rx, y - ry, -1, -1, c); vtx(x + rx, y - ry, 1, -1, c); vtx(x - rx, y + ry, -1, 1, c); vtx(x + rx, y - ry, 1, -1, c); vtx(x + rx, y + ry, 1, 1, c); vtx(x - rx, y + ry, -1, 1, c); }
    curTex = sceneT; curBlend = 0; gl.useProgram(hp); gl.uniform2f(hR, lastW, lastH); gl.uniform1f(hT, T % 62.8318531); flush(); gl.useProgram(prog); stat.heat = (stat.heat || 0) + 1;
  };
  S.glFlush = () => { flush(); if (clipOn) { clipOn = false; gl.disable(gl.STENCIL_TEST); } };
  S.glStat = stat; S.isGL = true;
  window.__gl = true; GL_ACTIVE = true;
  return S;
}
