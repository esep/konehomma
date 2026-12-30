#!/usr/bin/env python3
"""Julkaisun estävät testit: python3 tests/v2/run.py   (paluuarvo 1 = jokin rikki, älä julkaise)
Vaatii Playwrightin ja Chromen. Kaikki testit ajetaan rakennetulle v2/index.html:lle; peliä ohjataan window.__game-kahvan kautta."""
import asyncio, os, re, shutil, subprocess, sys, time
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PAGE = os.path.join(ROOT, 'v2', 'index.html')
CHROME = next((p for p in (shutil.which(n) for n in ('google-chrome', 'google-chrome-stable', 'chromium')) if p), None)
ARGS = ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
FROZEN = "{let s=7;Math.random=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}window.requestAnimationFrame=()=>0;window.AudioContext=undefined;window.webkitAudioContext=undefined;"   # kello seis, testi ajaa update():a itse; ei ääntä; siemenetty satunnaisuus = sama ajo joka kerta
LIB = """window.T={run:(s)=>{for(let i=0;i<Math.round(s*60);i++)__game.update(1/60)},
 keys:(o)=>Object.assign(__game.keys,{up:0,down:0,left:0,right:0,swl:0,swr:0},o||{}),
 rnd:(seed)=>{let s=seed;Math.random=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}},};"""
TESTS = []
def test(level, frozen=True, **kw):
    def deco(f): TESTS.append((f, level, frozen, kw)); return f
    return deco
def ok(cond, msg):
    if not cond: raise AssertionError(msg)

@test('yard')
async def murskain_ei_jumiudu(pg):
    r = await pg.evaluate("()=>{const G=__game,o=[];G.render();for(let k=0;k<14;k++){G.crushRock();T.run(12);o.push(G.CR.burst)}T.run(5);return{o,shake:G.CR.shake,n:G.balls.length}}")
    ok(max(r['o']) == 0 and r['shake'] == 0 and r['n'] <= 800, f'murskain jäi tärisemään: {r}')

@test('yard')
async def kuoppa_tayttyy_ja_tie_valmis(pg):
    r = await pg.evaluate("""()=>{const G=__game;for(const H of G.ROADHOLES){for(let i=0;i<H.cap+8;i++)G.balls.push({x:H.x+(i%5-2)*.08,y:H.y+(i%3-1)*.08,z:1+i*.1,st:'fall',v:i%3,vx:0,vy:0,vz:0});T.run(4)}
      const w=G.RT.win,d=G.ROADHOLES.every(h=>h.done);T.run(2);G.render();const n=G.RT.sparks.length;T.run(10);return{w,d,n,end:G.RT.win}}""")
    ok(r['d'] and r['w'] >= 0 and r['n'] > 20, f'tie valmis -> ilotulitus puuttuu: {r}')
    ok(r['end'] < 0, f'ilotulitus ei lopu: {r}')

@test('yard')
async def kaivuri_ei_kaiva_maata(pg):
    r = await pg.evaluate("()=>{const G=__game,E=G.exc;G.setActive(E);G.rocks.length=0;E.x=12;E.y=12;E.h=0;E.swing=0;const n=G.HOLES.length;G.action();T.run(5);return[G.HOLES.length-n,E.slots.filter(Boolean).length]}")
    ok(r == [0, 0], f'kaivuri kaivoi paljasta maata: {r}')

# ---- asfaltti (Tietyö) ----
@test('yard')
async def asfaltinlevitin_levittaa_ja_kaantyy_paikallaan(pg):
    r = await pg.evaluate("""()=>{const G=__game,V=G.paver,o={},sum=()=>G.hotN.reduce((a,b)=>a+b,0);G.setActive(V);V.h=0;const x=V.x,y=V.y;T.keys({left:1});T.run(1.5);T.keys();T.run(.5);o.k=[V.h,Math.hypot(V.x-x,V.y-y)];T.keys({right:1});T.run(3);T.keys();T.run(.5);o.oik=V.h;o.paikallaan=sum();
      V.x=27;V.y=21.4;V.h=0;T.keys({up:1});T.run(6);T.keys();T.run(.5);o.ala=sum();o.load=V.load;o.jalki=G.asphAt(V.x-3,V.y);const n=sum();G.actPress();G.actRelease();T.run(.5);T.keys({up:1});T.run(2);T.keys();T.run(.5);o.ylos=sum()-n;G.actPress();G.actRelease();
      V.load=.03;V.x=27;V.y=24.5;V.h=0;T.run(.5);T.keys({up:1});T.run(5);T.keys();o.tyhja=V.load;let bad=0;for(let a=0;a<84;a+=.25)for(let b=0;b<84;b+=.25)if(G.asphAt(a,b)&&!G.asphFree(a+.01,b+.01)&&!G.asphFree(a-.05,b)&&!G.asphFree(a+.05,b)&&!G.asphFree(a,b-.05)&&!G.asphFree(a,b+.05))bad++;o.bad=bad;G.render();G.reset();o.nolla=[sum(),V.load,G.asphAt(32,21.4)];return o}""")
    ok(r['k'][0] > 0.9 and r['k'][1] < 0.01 and r['oik'] < -0.9 and r['paikallaan'] == 0, f'levitin ei pyöri paikallaan: {r}')
    ok(r['ala'] > 5000 and r['load'] < 0.75 and r['jalki'] == 1 and r['ylos'] == 0, f'levitys väärin: {r}'); ok(r['tyhja'] == 0 and r['bad'] == 0 and r['nolla'] == [0, 1, 0], f'tyhjä, rajat tai nollaus väärin: {r}')

@test('yard')
async def jyra_tiivistaa_kuuman_asfaltin(pg):
    r = await pg.evaluate("""()=>{const G=__game,V=G.paver,R=G.roller,sum=()=>G.hotN.reduce((a,b)=>a+b,0);V.x=27;V.y=R.y=21.4;R.x=22.4;V.h=R.h=0;G.setActive(V);T.keys({up:1});T.run(8);T.keys();T.run(.5);G.render();T.run(1);const o={a:sum(),h0:G.hotList().length};G.setActive(R);G.render();o.nappi=getComputedStyle(document.getElementById('act')).visibility;T.keys({up:1});T.run(5);T.keys();T.run(.5);o.b=sum();o.t=G.asphAt(R.x-2.5,R.y);G.render();return o}""")
    ok(r['a'] > 8000 and r['b'] < r['a'] * 0.55 and r['t'] == 2 and r['h0'] > 5 and r['nappi'] == 'hidden', f'jyrä ei tiivistä: {r}')

@test('yard')
async def asfalttiasema_tayttaa_lavan_ja_levittimen(pg):
    r = await pg.evaluate("""()=>{const G=__game,C=G.truck,V=G.paver,o={},ka=()=>G.balls.filter(b=>b.asph).length;G.setActive(C);for(let i=0;i<40;i++)G.balls.push({x:C.x-.5-(i%5)*.1,y:C.y+.5+(i%3)*.1,z:1.3+i*.1,st:'fall',v:i%3,vx:0,vy:0,vz:0});T.run(5);o.kivia=C.bed.length;C.state=1;T.keys({up:1});let t=0,al=0;for(;t<14&&G.bedAsph()<G.ASPH.CAP-3;t+=1/60){G.update(1/60);if(G.PLANT.under)al=1}T.run(1);T.keys();T.run(2);
      o.lava=[C.bed.length===G.bedAsph(),G.bedAsph()>=G.ASPH.CAP-3,C.state,al];G.render();for(const m of G.machines)if(m!==C)m.x=52;V.x=32;V.y=21.5;V.h=0;V.speed=0;V.load=.5;C.h=0;C.x=36.4;C.y=21.5;C.speed=0;T.run(.2);o.kohta=!!G.pourTarget();G.actPress();G.actRelease();T.run(9);o.load=V.load;o.jai=G.bedAsph()/G.ASPH.CAP;o.maassa=G.hotN.reduce((a,b)=>a+b,0);
      V.y=52;T.run(9);o.lopuksi=[G.bedAsph(),ka()];o.laikka=G.hotN.reduce((a,b)=>a+b,0);G.render();return o}""")
    ok(r['kivia'] > 20 and r['lava'] == [True, True, 0, 1], f'asema ei täytä lavaa: {r}'); ok(r['kohta'] and r['load'] == 1 and 0.4 <= r['jai'] <= 0.6 and r['maassa'] == 0, f'kippaus levittimeen väärin: {r}'); ok(r['lopuksi'] == [0, 0] and r['laikka'] > 300, f'loppu kuorma ei mene maahan: {r}')

@test('yard')
async def levitin_tayttyy_asemalla_ilman_autoa(pg):
    r = await pg.evaluate("""()=>{const G=__game,V=G.paver,Q=G.PLANT,o=[];G.setActive(V);for(const deck of [0,1]){V.load=0;V.deck=deck;V.x=Q.x-5*Math.cos(Q.h);V.y=Q.y-5*Math.sin(Q.h);V.h=Q.h;V.speed=0;T.keys({up:1});T.run(6);T.keys();T.run(2);o.push([V.load,G.balls.filter(b=>b.asph).length,G.hotN.reduce((a,b)=>a+b,0)>=0,(V.x-Q.x)*Math.cos(Q.h)+(V.y-Q.y)*Math.sin(Q.h)])}G.render();return o}""")
    ok(all(v[0] > 0.7 and v[1] == 0 and v[3] > 3 for v in r) , f'levitin ei täyty ajamalla aseman läpi: {r}')

@test('yard')
async def tyomaa_on_iso_ja_kadet_liikkuvat(pg):
    r = await pg.evaluate("""()=>{const G=__game,o={};G.setActive(G.truck);const s=[];for(const [x,y,h] of [[12,42,Math.PI],[72,42,0],[42,12,-Math.PI/2],[42,72,Math.PI/2]]){const T0=G.truck;T0.x=x;T0.y=y;T0.h=h;T0.speed=0;T0.steer=0;s.push(G.asphFree(x,y));T.keys({up:1});T.run(8);T.keys();T.run(.3);s.push([T0.x,T0.y])}o.s=s;
      o.k=[G.paver,G.roller].map(m=>{G.setActive(m);G.render();const q=v=>{m.steer=v;return[G.wheelHand(m,1),G.wheelHand(m,-1)]},r=[q(.3),q(-.3)];m.steer=0;return r});G.render();return o}""")
    s = r['s']; ok(all(s[0::2]) and s[1][0] < 4 and s[3][0] > 80 and s[5][1] < 4 and s[7][1] > 80, f'työmaa ei ole iso: {r}')

@test('yard')
async def levitin_alkaa_aseman_vieresta(pg):
    r = await pg.evaluate("""()=>{const G=__game,V=G.paver,Q=G.PLANT,R=G.roller,y=V.y,o={d:Math.hypot(V.x-Q.x,V.y-Q.y),j:Math.hypot(V.x-R.x,V.y-R.y)};G.setActive(V);T.keys({up:1});T.run(25);T.keys();o.matka=V.y-y;o.load=V.load;return o}""")
    ok(r['d'] < 8 and r['j'] < 4.6 and r['load'] == 0 and r['matka'] > 28, f'levittimen lähtöpaikka tai kuorman riittävyys väärin: {r}')

@test('yard')
async def renkaat_pysahtyvat_ennen_kuumaa_asfalttia(pg):
    r = await pg.evaluate("""()=>{const G=__game,V=G.paver,R=G.roller,o={};const put=(m,x,y,h)=>{m.x=x;m.y=y;m.h=h;m.speed=0;m.steer=0;m.trapF=m.trapB=null;m.ghost=0};put(R,60,60,0);put(V,27,21.4,0);G.setActive(V);T.keys({up:1});T.run(8);T.keys();T.run(.5);const X=V.x-7,b0=G.bumpReq&&G.bumpReq();put(V,60,66,0);
      const go=(m,k,h,y)=>{put(m,X,y,h);G.setActive(m);let hot=0;T.keys({[k]:1});for(let i=0;i<300;i++){G.update(1/60);if(m.kind!=='roller'&&G.hotUnder(m,[m.x,m.y,m.h,m.steer]))hot++}T.keys();T.run(.3);const e=[m.y,hot];T.keys({[k==='up'?'down':'up']:1});T.run(1.5);T.keys();T.run(.5);e.push(Math.abs(m.y-e[0]));put(m,50,64,0);return e};
      const D=Math.PI/2;o.kylma=G.machines.slice(0,3).flatMap(m=>[go(m,'up',D,15),go(m,'down',-D,15)]);
      put(R,X-6,21.4,0);G.setActive(R);T.keys({up:1});T.run(9);T.keys();T.run(.5);put(R,60,60,0);o.x=0;o.jyratty=G.machines.slice(0,3).map(m=>go(m,'up',D,15)[0]);G.render();return o}""")
    ok(all(v[0] < 20.3 and v[0] > 16.5 and v[1] == 0 and v[2] > 1 for v in r['kylma']), f'kone ajaa kuumalle tai ei pääse pois: {r}'); ok(all(y > 23 for y in r['jyratty']), f'jyrätylle ei pääse: {r}')

@test('yard')
async def kuuman_kulma_ei_jumita(pg):
    # kuumaa molemmin puolin (kuten tien reunoilla): kylki hipaisee, mutta kone mahtuu läpi ja kääntymään
    r = await pg.evaluate("""()=>{const G=__game,V=G.paver,o=[];const put=(m,x,y,h)=>{m.x=x;m.y=y;m.h=h;m.speed=0;m.steer=0;m.trapF=m.trapB=null;m.ghost=0};put(G.roller,60,66,0);
      const lay=(y)=>{put(V,24,y,0);V.load=1;V.deck=0;V.lift=0;G.setActive(V);T.keys({up:1});T.run(9);T.keys();T.run(.5)};lay(16);lay(20.1);put(V,60,60,0);
      for(const m of G.machines.slice(0,3)){put(m,22,18.05,0);G.setActive(m);let gh=0;const run=(k,t)=>{T.keys(k);for(let i=0;i<t*60;i++){G.update(1/60);if(m.ghost>0)gh++}T.keys()};run({up:1},4);run({up:1,left:1},.3);run({up:1,right:1},.3);run({up:1},.6);const a=m.x;run({down:1},5);const b=m.x;run({up:1},3);o.push([a,a-b,gh,m.x-b]);put(m,50,64,0)}G.render();return o}""")
    ok(all(v[0] > 29 and v[1] > 2 and v[2] == 0 and v[3] > 2 for v in r), f'kone jumittuu kuuman reunaan: {r}')

@test('yard')
async def telaketjun_pyorat_nakyvat_joka_kulmasta(pg):
    r = await pg.evaluate("""()=>{const G=__game,V=G.paver,bad=[];G.setActive(V);T.run(3);G.render();for(let i=0;i<72;i++){V.h=i*Math.PI/36+.01;const p=[];G.buildPaver(p);p.sort((a,b)=>a.k-b.k);for(const sg of [1,-1]){const t=p.filter(q=>q.trk===sg),near=Math.cos(V.h)*sg-Math.sin(V.h)*sg>0.01,box=t.findIndex(q=>q.side),d=t.filter(q=>q.polys.length===1&&q.polys[0].pts.length===10).length;if(box!==0||near&&d!==12)bad.push([i,sg,box,d])}}return bad}""")
    ok(not r, f'telaketjun pyöriä puuttuu: {r[:6]}')

@test('yard')
async def jyran_saleikko_ja_piippu_nakyvat_joka_kulmasta(pg):
    # säleikön 4 viivaa piirtyvät konepellin osana sen pintojen jälkeen ja piippu aina pellin jälkeen
    r = await pg.evaluate("""()=>{const G=__game,R=G.roller,bad=[];G.setActive(R);T.run(1);for(let i=0;i<72;i++)for(const st of [-.4,0,.4]){R.h=i*Math.PI/36+.01;R.steer=st;G.render();const p=[];G.buildRoller(p);p.sort((a,b)=>a.k-b.k);const h=p.findIndex(q=>q.hood),q=p.findIndex(q=>q.pipe),n=h<0?0:p[h].polys.length;if(h<0||q<h||n<15)bad.push([i,st,h,q,n])}return bad}""")
    ok(not r, f'jyrän viivat tai piippu jäävät pellin alle: {r[:6]}')

@test('yard')
async def lampovareily_piirtyy(pg):
    r = await pg.evaluate("""()=>{const G=__game,V=G.paver;G.setActive(V);T.keys({up:1});T.run(5);T.keys();G.render();T.run(.5);const gl=document.getElementById('cv').getContext('webgl'),px=()=>{G.render();G.ctx.glFlush();const b=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,b);return b},h=G.ctx.heat;const a=px();G.ctx.heat=()=>{};const b=px();G.ctx.heat=h;let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i])n++;return[n,gl.getError()]}""")
    ok(r[0] > 1500 and r[1] == 0, f'lämpöväreily puuttuu: {r}')

@test('snow')
async def lumisade_seuraa_davidia(pg):
    r = await pg.evaluate("""()=>{const G=__game,c=()=>{T.run(3);G.render();return G.SF.filter(f=>{const q=G.P([f.x,f.y,f.z]);return q[0]>0&&q[1]>0&&q[0]<G.IW&&q[1]<G.IH}).length};const a=c();G.setActive(G.david);G.david.x=80;G.david.y=100;T.run(5);return[a,c()]}""")
    ok(r[1] > r[0] * 0.5, f'Davidilla ei sada lunta: {r}')

@test('snow')
async def reitti_valmis_ilotulitus(pg):
    r = await pg.evaluate("()=>{const G=__game;T.run(1);for(const s of G.RT.lines)for(const p of s)if(!p.d){p.d=1;G.RT.done++}G.tractor.bw=1;T.run(1.5);G.render();return[G.RT.win,G.RT.sparks.length]}")
    ok(r[0] > 0 and r[1] > 5, f'reitin ilotulitus puuttuu: {r}')

@test('snow')
async def monkija_on_nopea_ja_paasee_navetasta(pg):
    r = await pg.evaluate("""()=>{const G=__game,Q=G.quad;T.run(1);G.setActive(Q);const x0=Q.x,s0=JSON.stringify([G.exc.state,G.tractor.state,G.david.mode]);G.actPress();G.actRelease();T.keys({up:1});let v=0;for(let i=0;i<8;i++){T.run(.4);v=Math.max(v,Q.speed)}const d=Q.x-x0,hel=1;T.keys();T.run(8);G.render();
      return{d,v,hel,tv:G.tractor.vmax,same:s0===JSON.stringify([G.exc.state,G.tractor.state,G.david.mode]),keys:document.querySelectorAll('.mb[data-s]').length}}""")
    ok(r['v'] > 1.8 * r['tv'] and r['d'] > 9, f'mönkijä on hidas tai jumissa: {r}'); ok(r['same'] and r['keys'] == 3, f'mönkijän tila väärin: {r}')

@test('snow')
async def monkija_vetaa_karrya(pg):
    r = await pg.evaluate("""()=>{const G=__game,Q=G.quad,R=G.TL.trailer,o={};T.run(1);G.setActive(Q);let f=0;for(let x=30;x<90&&!f;x+=2)for(let y=30;y<100&&!f;y+=2){let k=1;for(let a=-5;a<=26&&k;a+=1)for(let b=-6;b<=6&&k;b+=1)if(!G.foxFree(x+a,y+b))k=0;if(k){f=1;R.x=x;R.y=y}}R.h=0;Q.x=R.x+2.6;Q.y=R.y;Q.h=0;Q.speed=0;T.run(.2);
      const tap=()=>{G.actPress();T.run(.1);G.actRelease()};o.ring=G.ringInfo(Q).map(r=>r.n+r.ok).join();o.btn=(G.render(),document.body.classList.contains('quadact'));
      tap();o.rr=Q.rr;const x=R.x,y=R.y;T.keys({up:1});T.run(3);T.keys({up:1,left:1});T.run(1);T.keys();T.run(2);o.moved=Math.hypot(R.x-x,R.y-y);const h=G.hitchPt(Q);o.gap=Math.abs(Math.hypot(h[0]-R.x,h[1]-R.y)-2);
      tap();T.run(2);o.tilt=R.tilt;tap();T.run(2);o.down=R.tilt;G.actPress();T.run(2.5);G.actRelease();o.off=Q.rr;o.own=R.own;const p=R.x;T.keys({up:1});T.run(1);T.keys();o.still=Math.abs(R.x-p);return o}""")
    ok(r['ring'] == 'trailertrue' and r['btn'] and r['rr'] == 'trailer', f'kärry ei kytkeydy: {r}')
    ok(r['moved'] > 6 and r['gap'] < 0.05, f'kärry ei seuraa: {r}'); ok(r['tilt'] > 0.7 and r['down'] < 0.1, f'kippaus ei toimi: {r}')
    ok(r['off'] is None and r['own'] is None and r['still'] < 0.01, f'kärry ei irtoa: {r}')

@test('snow')
async def monkija_ja_karry_eivat_jumitu(pg):
    r = await pg.evaluate("""sd=>{const G=__game,Q=G.quad,R=G.TL.trailer;T.rnd(sd);const r=Math.random;G.setActive(Q);Q.x=G.gX(300);T.run(.1);G.swapRear(Q,'trailer');const ok=Q.rr,st=[];let t=0,seen=new Set;while(t<480){const u=r()<.7;T.keys({up:u,down:!u,left:r()<.3,right:r()<.3});const s=.5+r()*2.5;T.run(s);t+=s;seen.add((Q.x/10|0)+','+(Q.y/10|0));if(r()<.25){const x=Q.x,y=Q.y;let mx=0;for(let k=0;k<4&&mx<.4;k++)for(const o of [{up:1},{down:1},{up:1,left:1},{down:1,left:1},{up:1,right:1},{down:1,right:1}]){T.keys(o);for(let i=0;i<90;i++){G.update(1/60);mx=Math.max(mx,Math.hypot(Q.x-x,Q.y-y))}}if(mx<.4){st.push([Q.x,Q.y,Q.h,R.h,mx].map(v=>+v.toFixed(2)));if(st.length>1)break}}}return{ok,alue:seen.size,st}}""", 2)
    ok(r['ok'] == 'trailer' and not r['st'], f'mönkijä jumissa kärryn kanssa: {r}')

@test('snow')
async def lumi_auraus_polanne_ja_penkka(pg):
    r = await pg.evaluate("""()=>{const G=__game,t=G.tractor,o={};G.render();t.x=G.gX(215);t.y=G.gY(560);t.h=0;t.chute=Math.PI/2;const X=t.x,Y=t.y;T.run(1);const s0=G.snowSum();T.keys({up:1});T.run(7);T.keys();T.run(3);
      o.syva=G.snowDepth(X,Y+3.5);o.ura=G.snowDepth(X+3,Y);let mx=0;for(let v=4;v<13;v+=.1)for(let u=0;u<4;u+=.2)mx=Math.max(mx,G.snowDepth(X+u,Y+v));o.penkka=mx;o.lumi=[G.snowAt(X+3,Y),G.snowAt(X,Y+3.5)];o.jako=G.snowSum()/s0;
      const x=t.x;G.flakes.length=0;t.x=X;t.y=Y;t.speed=0;T.run(.3);T.keys({up:1});let n=0;for(let i=0;i<100;i++){G.update(1/60);n=Math.max(n,G.flakes.filter(f=>!f.d).length)}T.keys();o.tyhja=n;G.resetSnow();o.nolla=G.snowDepth(X+3,Y);G.render();return o}""")
    ok(r['syva'] == 48 and 8 <= r['ura'] <= 12 and r['lumi'] == [False, True], f'aurausjälki ei ole polannetta: {r}')
    ok(r['penkka'] > 80 and 0.99 < r['jako'] < 1.01, f'linkous ei tee penkkaa: {r}'); ok(r['tyhja'] <= 3 and r['nolla'] == 48, f'linko heittää tyhjää tai nollaus ei toimi: {r}')

@test('snow')
async def lumi_levyn_vallit_kaarteessa(pg):
    r = await pg.evaluate("""()=>{const G=__game,t=G.tractor,o={};G.render();t.x=G.gX(195);t.y=G.gY(560);t.h=0;for(let i=0;i<2;i++){G.actPress();T.run(.1);G.actRelease();T.run(2)}const X=t.x,Y=t.y,side=(x,y,h)=>[1,-1].map(sg=>{let m=0;for(let u=-2;u<2;u+=.1)for(let v=1;v<2;v+=.1)m+=Math.max(0,G.snowDepth(x+u*Math.cos(h)-sg*v*Math.sin(h),y+u*Math.sin(h)+sg*v*Math.cos(h))-48);return Math.round(m)});
      T.keys({up:1});T.run(4.5);o.suora=side(t.x-1,t.y,t.h);T.keys({up:1,left:1});T.run(3.4);o.kaarre=side(t.x,t.y,t.h);T.keys();T.run(1);G.render();return o}""")
    ok(min(r['suora']) > 500, f'levy ei jätä vallia molemmin puolin: {r}'); ok(r['kaarre'][1] > r['kaarre'][0] * 1.5, f'kaarteessa valli ei synny ulkoreunalle: {r}')

@test('snow')
async def lumi_uusi_ura_korvaa_vanhan_reunan(pg):
    r = await pg.evaluate("""()=>{const G=__game,t=G.tractor,X=G.gX(195),Y=G.gY(560),o={};G.render();t.chute=Math.PI/2;for(const dy of [0,-2.9]){t.x=X;t.y=Y+dy;t.h=0;t.speed=0;t.steer=0;T.run(.3);T.keys({up:1});T.run(6);T.keys();T.run(1)}
      let n=0,k=0;for(let u=2;u<7;u+=.1)for(let v=-3.8;v<=.8;v+=.1){n++;if(!G.snowPacked(X+u,Y+v))k++}o.kannas=k/n;let b=0,m=0;for(let u=2;u<7;u+=.05){let h=0;for(let v=-4.9;v<-4.1;v+=.05)h=Math.max(h,G.snowDepth(X+u,Y+v));m++;if(h>54)b++}o.valli=b/m;G.render();return o}""")
    ok(r['kannas'] < 0.01, f'vierekkäisten urien väliin jää kannas: {r}'); ok(0.25 < r['valli'] < 1, f'uran reunassa ei ole katkonaista vallia: {r}')

@test('snow')
async def lumi_kaarteessa_ei_kaksoisreunaa(pg):
    r = await pg.evaluate("""()=>{const G=__game,t=G.tractor,X=G.gX(215),Y=G.gY(560);G.render();t.x=X;t.y=Y;t.h=0;t.chute=Math.PI*1.5;T.run(1);T.keys({up:1});T.run(3);T.keys({up:1,left:1});T.run(4);T.keys({up:1});T.run(1.5);T.keys();let k=0;
      for(let x=4;x<9;x+=.05)for(let y=.4;y<4;y+=.05)if(!G.snowPacked(X+x,Y+y)&&G.snowDepth(X+x,Y+y)<48)k++;G.render();return k}""")
    ok(r < 40, f'uran viereen jää vanha renkaanjälki: {r}')

@test('snow')
async def lumi_ei_nay_takaseinan_lapi(pg):
    # penkka länsi- ja pohjoisseinän takana ei saa näkyä sisäseinän tai lattian päällä; etupuolen penkka näkyy yhä seinän edessä
    r = await pg.evaluate("""()=>{const G=__game,t=G.tractor,c=document.getElementById('cv'),k=document.createElement('canvas');k.width=c.width;k.height=c.height;const g=k.getContext('2d',{willReadFrequently:true}),o=[];
      for(const b of G.HB.filter(b=>b.enter)){G.resetSnow();t.x=(b.x0+b.x1)/2+1;t.y=(b.y0+b.y1)/2+1;t.h=0;t.speed=0;G.setActive(t);T.run(4);
        const pts=[];for(let a=.5;a<4;a+=.3)for(const z of [-.15,.2,.4,.6]){const d=z<0?.15:0,h=Math.max(0,z);pts.push([b.x0+d,b.y0+a,h],[b.x0+a,b.y0+d,h])}
        const kuva=()=>{G.render();if(G.ctx.glFlush)G.ctx.glFlush();g.drawImage(c,0,0);return pts.map(p=>{const q=G.proj(p);return q[0]<0||q[1]<0||q[0]>=c.width||q[1]>=c.height?null:[...g.getImageData(Math.floor(q[0]),Math.floor(q[1]),1,1).data]})};
        const lumi=v=>v&&v[0]>190&&v[1]>195;const e=kuva().filter(lumi).length;for(const d of [.25,.6,1,1.5]){for(let a=-1;a<6;a+=.15){G.snowAdd(b.x0-d,b.y0+a,420);G.snowAdd(b.x0+a,b.y0-d,420)}}T.run(.1);const v=kuva();o.push([e,v.filter(lumi).length,v.filter(Boolean).length])}return o}""")
    ok(len(r) >= 3 and all(v[1] <= v[0] and v[2] > 40 for v in r), f'takaseinän takana oleva lumi näkyy läpi: {r}')

@test('snow')
async def lumi_seinassa_ei_ikkunoissa(pg):
    r = await pg.evaluate("""()=>{const G=__game,t=G.tractor,o={max:0,ikk:0};G.render();t.x=G.gX(134)+7;t.y=G.gY(572)-2;t.h=Math.PI/2;t.chute=Math.PI/2;T.run(.5);T.keys({up:1});for(let i=0;i<420;i++){G.update(1/60);o.max=Math.max(o.max,G.WS.length);for(const w of G.WS)if(G.WMASK.some(q=>q.f===w.f&&Math.abs(q.pl-w.pl)<.05&&w.al>q.a0&&w.al<q.a1&&w.z>q.z0&&w.z<q.z1))o.ikk++;if(i%30===0)G.render()}T.keys();T.run(12);o.loppu=G.WS.length;return o}""")
    ok(r['max'] > 5 and r['ikk'] == 0 and r['loppu'] == 0, f'seinälumi väärin: {r}')

@test('snow')
async def lumi_renkaat_uppoavat_auraamattomaan(pg):
    r = await pg.evaluate("""()=>{const G=__game,X=G.gX(215),Y=G.gY(560),o={};T.run(.3);
      const up=m=>{for(let i=0;i<40;i++)G.render();return m.wheels.map(w=>[...G.SKC].filter(([k])=>k.endsWith(':'+w[0]+':'+w[1])).map(q=>+q[1].toFixed(3))[0])};
      for(const [n,m] of [['fiat',G.tractor],['david',G.david],['quad',G.quad]]){G.setActive(m);m.x=X;m.y=Y;m.h=.5;m.speed=0;T.run(2);o[n]=up(m);m.x=X+40}
      const t=G.tractor;G.setActive(t);G.resetSnow();t.x=X;t.y=Y;t.h=0;t.speed=0;T.run(2);const h=up(t);for(let i=0;i<30;i++)for(let k=-3;k<=3;k++)G.snowAdd(X-3+i*.2,Y+k*.5,900);o.penkka=[h[2],up(t)[2]];
      G.resetSnow();for(let i=0;i<30;i++)for(let k=-3;k<=3;k++)G.snowCut(X-3+i*.2,Y+k*.8,0,-.3,.3,-.6,.6,0);T.run(1);o.ura=up(t);return o}""")
    ok(all(min(r[n]) > 0.12 for n in ('fiat', 'david', 'quad')), f'renkaat eivät uppoa hankeen: {r}'); ok(max(r['ura']) < 0.03, f'renkaat uppoavat auratulla: {r}'); ok(r['penkka'][1] > r['penkka'][0] + 0.1, f'rengas ei uppoa penkkaan syvemmälle: {r}')

@test('snow')
async def lumi_koneen_varjo_on_ehja(pg):
    r = await pg.evaluate("""()=>{const G=__game,t=G.tractor;for(const M of [G.david,G.quad]){M.x-=60}t.x=G.gX(215);t.y=G.gY(560);t.h=1.3;T.run(2);t.h=1.3;G.render();const c=document.getElementById('cv'),k=document.createElement('canvas');k.width=c.width;k.height=c.height;const g=k.getContext('2d',{willReadFrequently:true}),o={};
      const w=k.width,h=k.height,luku=()=>{g.drawImage(c,0,0);return g.getImageData(0,0,w,h).data};
      G.ctx.fillStyle='#ffffff';G.ctx.fillRect(0,0,w,h);G.winterShadows();if(G.ctx.glFlush)G.ctx.glFlush();const d=luku();const s=i=>d[i*4]<250;let reika=0,n=0;const ulko=new Uint8Array(w*h),q=[0];ulko[0]=1;while(q.length){const i=q.pop(),x=i%w;for(const j of [x?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<w*h&&!ulko[j]&&!s(j)){ulko[j]=1;q.push(j)}}
      const sav=new Set();for(let i=0;i<w*h;i++){if(s(i)){n++;sav.add(d[i*4]>>2)}else if(!ulko[i])reika++}G.render();return{n,reika,sav:sav.size}}""")
    ok(r['n'] > 1500 and r['reika'] < r['n'] * 0.05, f'koneen varjossa on reikiä: {r}')

@test('snow')
async def lumi_ajo_ei_lisaa_piirtokutsuja(pg):
    r = await pg.evaluate("""()=>{let d=0;for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(C)for(const n of ['drawArrays','drawElements']){const o=C.prototype[n];C.prototype[n]=function(...a){d++;return o.apply(this,a)}}
      const G=__game,t=G.tractor,X=G.gX(195),Y=G.gY(560);for(let u=2;u<14;u+=.15)for(let v=-1.6;v<=1.6;v+=.15)G.snowAdd(X+u,Y+v,250);t.x=X;t.y=Y;t.h=0;T.run(1);T.keys({up:1});T.run(1);G.render();d=0;for(let i=0;i<60;i++){G.update(1/60);G.render()}return d/60}""")
    ok(0 < r < 60, f'lumessa ajo piirtää liian monessa erässä: {r}/kehys')

@test('snow')
async def lumi_penkka_hidastaa_muttei_pysayta(pg):
    r = await pg.evaluate("""()=>{const G=__game,t=G.tractor,o={};G.render();const X=G.gX(195),Y=G.gY(560),aja=()=>{t.x=X;t.y=Y;t.h=0;t.speed=0;T.keys({up:1});T.run(3);const v=t.speed;T.keys();T.run(2);return v};G.actPress();T.run(.1);G.actRelease();T.run(2);
      o.hanki=aja();G.resetSnow();G.actPress();T.run(.1);G.actRelease();T.run(2);for(let u=2;u<14;u+=.15)for(let v=-1.6;v<=1.6;v+=.15)G.snowAdd(X+u,Y+v,500);o.syvyys=G.snowDepth(X+8,Y);o.penkka=aja();G.render();return o}""")
    ok(r['syvyys'] > 120 and r['penkka'] < r['hanki'] * 0.95 and r['penkka'] > 1.3, f'penkan vastus väärin: {r}')

@test('snow')
async def lumi_kimaltaa_auringossa_liikkeen_mukaan(pg):
    r = await pg.evaluate("""()=>{const G=__game,t=G.tractor;t.x=G.gX(215);t.y=G.gY(560);t.h=0;T.run(1.5);G.render();const a=G.spk();G.render();const b=G.spk();T.keys({up:1});const n=[];for(let i=0;i<8;i++){T.run(.3);G.render();n.push(G.spk())}G.setScene('summer');G.render();return{a,b,n}}""")
    ok(r['a'] == r['b'] and min(r['n']) >= 1 and max(r['n']) < 30 and len(set(r['n'])) > 2, f'kimallus väärin: {r}')

# ---- Mikkolan kesä ----
@test('summer')
async def reino_leikkaa_ruohon_ja_poyta_nousee(pg):
    r = await pg.evaluate("""()=>{const G=__game,R=G.reino,o={};G.setActive(R);const y0=R.y;T.keys({up:1});T.run(9);T.keys();T.run(1);o.ulos=R.y-y0;o.kolari=G.bumpN();
      const put=(wx,wy)=>{R.x=G.gX(wy);R.y=G.gY(wx);R.h=0;R.steer=0;R.speed=0},ruoho=()=>{let n=0;for(let k=-2;k<=2;k++)for(let u=3;u<6;u+=.5)if(G.snowAt(R.x+u-8,R.y+k*.4))n++;return n};
      put(560,215);T.keys({up:1});T.run(3.6);o.x=R.x-G.gX(215);T.keys();G.actPress();G.actRelease();T.run(1);o.lift=R.lift;
      const at=(wx,wy)=>G.snowAt(G.gX(wy),G.gY(wx));o.lyhyt=!at(560,240)&&!at(564,240)&&at(560,205)&&at(575,240);
      put(590,215);T.keys({up:1});T.run(3);T.keys();o.pitka=at(590,240);G.render();return o}""")
    ok(r['ulos'] > 15 and not r['kolari'], f'Reino ei pääse hallista suoraan ajamalla: {r}'); ok(r['lyhyt'] and r['lift'] == 1 and r['pitka'], f'leikkuu väärin: {r}')

@test('summer')
async def hallista_suoraan_ulos_ja_piippu_piiloon(pg):
    r = await pg.evaluate("""()=>{const G=__game,F=G.tractor,R=G.reino,o={rako:Math.abs(F.x-R.x)-1.3-1};for(const [a,b] of [[R,F],[F,R]]){G.resetSnow();G.setActive(a);const x=a.x,y=a.y,bx=b.x,n=G.bumpN();T.run(.1);let v=9;T.keys({up:1});T.run(1.8);for(let i=0;i<60*5;i++){G.update(1/60);v=Math.min(v,a.speed)}T.keys();o[a.kind]=[a.y-y>10,Math.abs(a.x-x)<.05,v>a.vmax*.95,b.x===bx]}
      T.run(1);o.nakyy=G.CHIM.a;R.x=G.gX(128);R.y=G.gY(447);R.speed=0;T.run(1);o.piilo=G.CHIM.a;G.render();R.x=G.gX(279);R.y=G.gY(540);T.run(1);o.taas=G.CHIM.a;return o}""")
    ok(r['rako'] > 1.2 and all(r['reino']) and all(r['tractor']), f'koneet osuvat hallissa: {r}'); ok([r['nakyy'], r['piilo'], r['taas']] == [1, 0, 1], f'piippu ei piiloudu: {r}')

@test('snow')
async def fiat_nopeampi_ilman_linkoa(pg):
    r = await pg.evaluate("""()=>{const G=__game,F=G.tractor,v=()=>{G.setActive(F);F.x=G.gX(245);F.y=G.gY(560);F.h=Math.PI/2;F.steer=0;F.speed=F.wsp=0;let m=0;T.keys({up:1});for(let i=0;i<270;i++){G.update(1/60);m=Math.max(m,F.speed)}T.keys();T.run(2);return m};const o=[v()];G.detachRear(F);G.TL.blower.x=G.gX(245);G.TL.blower.y=G.gY(800);o.push(v());G.setScene('summer');o.push(v());return o}""")
    ok(r[0] < 2.45 and r[1] > 3.4 and r[2] > 3.4, f'Fiatin vauhti väärin: {r}')

@test('summer')
async def multakasa_ei_kolahda(pg):
    r = await pg.evaluate("""()=>{const G=__game,o={};for(const M of [G.tractor,G.reino,G.murray])for(const [i,p] of G.PILES.entries()){G.snowMachines.forEach((q,j)=>{q.x=20;q.y=20+7*j});G.setActive(M);T.keys();M.x=p.x+7;M.y=p.y;M.h=Math.PI;M.speed=M.steer=0;const n=G.bumpReq();T.keys({up:1});T.run(6);T.keys();T.run(1);o[M.kind+i]=[G.bumpReq()-n,+(M.x-p.x).toFixed(1)]}
      const M=G.murray;G.setActive(M);M.x=G.gX(136)+6;M.y=G.gY(600);M.h=Math.PI;M.speed=0;const n=G.bumpReq();T.keys({up:1});T.run(5);T.keys();o.seina=G.bumpReq()-n;return o}""")
    ok(r.pop('seina') > 0, 'seinään osuminen ei enää kolahda'); ok(all(v[0] == 0 and 1 < v[1] < 4.5 for v in r.values()), f'multakasa kolahtaa: {r}')

@test('summer')
async def hyonteiset_eivat_nay_seinien_lapi(pg):
    r = await pg.evaluate("""()=>{const G=__game,I=G.INSECTS,c=document.getElementById('cv'),k=document.createElement('canvas');T.run(1);k.width=c.width;k.height=c.height;const g=k.getContext('2d',{willReadFrequently:true});
      const kuva=()=>{G.render();g.drawImage(c,0,0);return g.getImageData(0,0,k.width,k.height).data},b=G.WALLS()[0],o=I[0];for(const i of I)i.st='wait';kuva();const pohja=kuva();
      const ero=(x,y,z)=>{o.st='fly';o.x=x;o.y=y;o.z=z;const d=kuva();o.st='wait';let n=0;for(let i=0;i<d.length;i+=4)if(Math.abs(d[i]-pohja[i])+Math.abs(d[i+1]-pohja[i+1])+Math.abs(d[i+2]-pohja[i+2])>24)n++;return n};
      const r={takana:0,edessa:1e9,m:0};for(let u=0;u<14;u+=1)for(const e of [.5,1.2,2]){for(const [x,y] of [[b.x0-e,b.y0+1+u],[b.x0+1+u*.6,b.y0-e]])if(x+e<b.x1-.5&&y+e<b.y1-.5){r.takana=Math.max(r.takana,ero(x,y,1));r.m++}}
      const a=G.active;for(const [dx,dy] of [[-9,-3],[-3,-9]]){const x=dx<dy?b.x0-7:a.x-2,y=dx<dy?a.y-2:b.y0-7;r.edessa=Math.min(r.edessa,ero(x,y,1))}return r}""")
    ok(r['takana'] == 0 and r['m'] > 60, f'hyönteinen näkyy seinän läpi: {r}'); ok(r['edessa'] > 0, f'hyönteinen katoaa kauempanakin seinästä: {r}')

@test('summer')
async def hyonteiset_pysyvat_ulkona(pg):
    r = await pg.evaluate("""()=>{const G=__game,I=G.INSECTS,o={sis:0,lahella:0,n:0};
      for(const [m,s] of [[G.reino,0],[G.tractor,0],[G.murray,0]]){G.setActive(m);T.run(.1);for(let i=0;i<2400;i++){T.keys(i%800<300?{up:1}:i%800<400?{down:1,left:1}:{});G.update(1/60);for(const b of I){if(b.st==='new'||b.st==='wait')continue;o.n++;if(G.inBld(b.x,b.y))o.sis++;if(!G.insectFree(b.x,b.y,-.05))o.lahella++}if(i%200===0)G.render()}T.keys()}return o}""")
    ok(r['n'] > 50000 and r['sis'] == 0 and r['lahella'] == 0, f'hyönteisiä sisällä: {r}')

@test('summer')
async def hyonteiset(pg):
    r = await pg.evaluate("""()=>{const G=__game,I=G.INSECTS;let far=0,sit=0;for(let i=0;i<3600;i++){T.keys(i%900<500?{up:1}:{up:1,left:1});G.update(1/60);for(const o of I){far=Math.max(far,Math.hypot(o.x-G.active.x,o.y-G.active.y));if(o.st==='sit')sit++}if(i%200===0)G.render()}T.keys();return{far,sit,nan:I.some(o=>!(o.x+o.y+o.z<1e4)),n:I.length}}""")
    ok(r['far'] < 26 and r['sit'] > 0 and not r['nan'], f'hyönteiset väärin: {r}')

@test('summer')
async def reino_mansikkarivien_valissa(pg):
    r = await pg.evaluate("""()=>{const G=__game,M=G.reino,[A,B]=G.BERRY,mid=(A.x+B.x)/2,o={};G.STAG.st=G.FOX.st='done';G.STAG.nextAt=G.FOX.nextAt=1e9;G.setActive(M);
      for(const [n,out] of [['joki',B.x+3.3],['piha',A.x-3.3]]){M.x=mid;M.y=A.y0-3;M.h=Math.PI/2;M.steer=M.speed=0;const b0=G.bumpN(),w=[[mid,A.y0+2],[mid,A.y1+1.6],[(mid+out)/2,A.y1+3.3],[out,A.y1+1],[out,A.y0+1]];let i=0,t=0,hid=0;
        for(;i<w.length&&t<40;t+=1/60){const a=Math.atan2(w[i][1]-M.y,w[i][0]-M.x)-M.h-M.steer/2,e=Math.atan2(Math.sin(a),Math.cos(a));T.keys({up:1,left:e>.08,right:e<-.08});const s0=M.speed;G.update(1/60);if(M.speed<s0*.95&&s0>1)hid++;if(Math.hypot(w[i][0]-M.x,w[i][1]-M.y)<1.3)i++}T.keys();T.run(1);o[n]=[i,+t.toFixed(1),hid]}G.render();return o}""")
    ok(all(v[0] == 5 and v[2] == 0 for v in r.values()), f'Reino ei mahdu mansikkarivien väliin tai kääntymään: {r}')

PASS = """()=>{const G=__game,o={},X=G.gX(335)-2.8,Y=G.gY(630);G.STAG.st=G.FOX.st='done';G.STAG.nextAt=G.FOX.nextAt=1e9;const go=(n,M)=>{G.setActive(M);for(const s of [1,-1])for(const x of [X-.1,X-1.6]){for(const q of G.snowMachines)if(q!==M){q.x=60;q.y=60+8*G.snowMachines.indexOf(q)}M.x=x;M.y=Y-9*s;M.h=s*Math.PI/2;M.steer=M.speed=0;M.wsp=M.lx=M.ly=0;const R=G.TL.trailer;if(R.own===M){R.x=x;R.y=M.y-3.9*s;R.h=M.h}T.keys({up:1});T.run(11);T.keys();const k=n+(s>0?'+':'-')+(x>X-1?'ranta':'kasa');o[k]=(M.y-Y)*s>6&&Math.abs(M.x-x)<.1}};
 for(const M of G.snowMachines)go(M.kind,M);if(G.tractor.rr)G.detachRear(G.tractor),G.TL.blower.x=60,G.TL.blower.y=100;G.tractor.x=60;G.tractor.y=60;G.swapRear(G.tractor,'trailer');go('karry'+(G.tractor.rr||''),G.tractor);return o}"""
for lv in ('summer', 'snow'):
    async def kivikasan_ja_joen_valista(pg):
        r = await pg.evaluate(PASS); ok(len(r) == 16 and all(r.values()) and 'karrytrailer+kasa' in r, f'ei mahdu kasan ja joen välistä: {[k for k in r if not r[k]] or list(r)}')
    kivikasan_ja_joen_valista.__name__ = 'kivikasan_ja_joen_valista_' + lv; TESTS.append((kivikasan_ja_joen_valista, lv, True, {}))

@test('summer')
async def elaimet_eivat_mene_jokeen(pg):
    r = await pg.evaluate("""()=>{const G=__game,M=G.murray,o={};G.setActive(M);const R=G.gX(335);T.rnd(5);for(const [n,A,O] of [['kettu',G.FOX,G.STAG],['hirvi',G.STAG,G.FOX]]){let mx=0,dist=0,pois=0,upotus=0;for(let k=0;k<8;k++){const y0=35+k*9;O.st='done';O.idle=0;O.nextAt=1e9;A.st='wait';
        let x=R-5;while(!G.foxFree(x,y0)||!G.foxFree(x-1,y0))x-=1;M.x=x-9;M.y=y0+(k%3-1)*4;M.h=0;M.speed=0;
        Object.assign(A,{st:n==='kettu'?'leave':'go',x,y:y0,h:0,wp:[[R+20,y0+(k%2?25:-25),0]],wi:0,flee:false,t:0,pause:0,stuck:0,fleeT:0,esc:0,route:null,holdT:0,mv:0});let px=A.x,py=A.y;
        for(let i=0;i<60*40&&A.st!=='done';i++){const a=Math.atan2(A.y-M.y,A.x-M.x)-M.h,b=Math.atan2(Math.sin(a),Math.cos(a));T.keys(i<600?{up:1,left:b>.1,right:b<-.1}:{});G.update(1/60);if(i%30==0)G.render();if(A.st==='done')break;mx=Math.max(mx,A.x);if(A.x>R-.35)upotus++;dist+=Math.hypot(A.x-px,A.y-py);px=A.x;py=A.y}if(A.st==='done')pois++}o[n]={mx:mx-R,dist,pois,upotus}}T.keys();return o}""")
    for n in ('kettu', 'hirvi'): ok(r[n]['upotus'] == 0 and r[n]['dist'] > 60 and r[n]['pois'] >= 6, f'{n} meni jokeen tai jäi jumiin: {r}')

@test('summer')
async def reino_kaantyy_jyrkasti(pg):
    r = await pg.evaluate("""()=>{const G=__game,R=G.reino;G.setActive(R);R.x=G.gX(230);R.y=G.gY(590);R.h=0;T.keys({up:1,left:1});T.run(.7);const s1=R.steer;T.run(2.5);const s2=R.steer;let a=[9e9,-9e9,9e9,-9e9];T.run(1);for(let i=0;i<600;i++){G.update(1/60);a=[Math.min(a[0],R.x),Math.max(a[1],R.x),Math.min(a[2],R.y),Math.max(a[3],R.y)]}T.keys({up:1});T.run(1.5);return{s1,s2,d:Math.max(a[1]-a[0],a[3]-a[2]),suora:Math.abs(R.steer)}}""")
    ok(r['s1'] < .75 and r['s2'] > 1.1 and r['d'] < 3.7 and r['suora'] < .01, f'Reinon kääntyminen väärin: {r}')

@test('summer')
async def koko_naytto_enintaan_4_3(pg):
    b = pg.context.browser; o = {}
    for n, w, h, sw, sh, touch in (('uwqhd', 3440, 1440, 3440, 1440, 0), ('hd', 1920, 1080, 1920, 1080, 0), ('itch', 1280, 1024, 3440, 1440, 0), ('ikkuna', 1800, 900, 3440, 1440, 0), ('puhelin', 915, 412, 915, 412, 1)):
        cx = await b.new_context(viewport={'width': w, 'height': h}, screen={'width': sw, 'height': sh}, is_mobile=bool(touch), has_touch=bool(touch)); q = await cx.new_page()
        await q.goto('file://' + PAGE); await q.wait_for_function('window.__game')
        o[n] = await q.evaluate("()=>{const r=document.getElementById('stage').getBoundingClientRect(),c=document.getElementById('cv').width/document.getElementById('cv').height;return[r.width,r.left,c]}"); await cx.close()
    ok(o['uwqhd'][:2] == [1920, 760] and o['hd'][:2] == [1440, 240] and abs(o['uwqhd'][2] - 4 / 3) < .02, f'koko näyttö ei ole 4:3: {o}')
    ok(o['itch'][0] == 1280 and o['ikkuna'][0] == 1800 and o['puhelin'][0] == 915, f'4:3-raja väärässä paikassa: {o}')

@test('summer')
async def leikkuujalki(pg):
    r = await pg.evaluate("""()=>{const G=__game,R=G.reino,o={};G.setActive(R);const X=G.gX(215),Y=G.gY(560),av=(x,y)=>{let s=0,n=0,c=new Set();for(let a=-.5;a<=.5;a+=.1)for(let b=-.5;b<=.5;b+=.1){const m=G.mow(x+a,y+b);if(m[0]){s+=m[2];n++;c.add(m.slice(1).join())}}return[n,s/n,c.size]},go=(x,h)=>{R.x=x;R.y=Y;R.h=h;R.steer=R.sv=0;R.speed=2;T.keys({up:1});T.run(2.5);T.keys()};
      const y2=Y+9;o.ennen=av(X+5,Y);go(X,0);o.vasen=av(X+5,Y);let e=[];for(let i=0;i<20;i++){let y=Y-1.6;while(y<Y&&!G.mow(X+4+i*.1,y)[0])y+=.02;e.push(y)}o.reuna=Math.max(...e)-Math.min(...e);
      R.x=X+5;R.y=Y+12;R.h=-Math.PI/2;R.speed=2;T.keys({up:1});T.run(1);T.keys();G.resetSnow();o.nollaus=[av(X+5,Y)[0],G.snowAt(X+5,Y)];G.setActive(R);R.x=X+9;R.y=Y;R.h=Math.PI;R.steer=R.sv=0;R.speed=2;T.keys({up:1});T.run(2.5);T.keys();o.oikea=av(X+5,Y);G.render();G.setScene('snow');T.run(.2);G.render();G.setScene('summer');o.sailyi=av(X+5,Y)[0];G.render();const k0=G.mow(X+5,Y)[0]&31;G.setActive(R);R.x=X;R.y=Y;R.h=0;R.steer=R.sv=0;R.speed=2;T.keys({up:1});T.run(2.5);T.keys();o.yli=[k0,G.mow(X+5,Y)[0]&31];return o}""")
    ok(r['ennen'][0] == 0 and r['vasen'][0] > 80 and r['vasen'][2] > 8 and r['sailyi'] == r['oikea'][0] > 80, f'leikkuujälki puuttuu tai on tasavärinen: {r}')
    ok(abs(r['oikea'][1] - r['vasen'][1]) > 4 and abs(r['yli'][0] - r['yli'][1]) > 10 and .05 < r['reuna'] < .6 and r['nollaus'] == [0, True], f'raidat, reuna tai nollaus väärin: {r}')

@test('summer')
async def reino_kaantyy_pehmeasti(pg):
    r = await pg.evaluate("""()=>{const G=__game,R=G.reino,o={};G.setActive(R);const put=()=>{T.keys({up:1});R.x=G.gX(250);R.y=G.gY(400);R.h=R.steer=R.sv=0;R.speed=R.vmax};let j=0,p=0;const go=(k,s)=>{T.keys({up:1,...k});for(let i=0;i<s*60;i++){const a=R.steer;G.update(1/60);const v=(R.steer-a)*60;j=Math.max(j,Math.abs(v-p));p=v}};
      for(const d of ['left','right']){const n=d==='left'?1:-1;put();p=0;go({[d]:1},.1);const nap=R.steer*n;go({[d]:1},.5);const puoli=R.steer*n;let mx=0,mn=9;T.keys({up:1});for(let i=0;i<120;i++){const a=R.steer;G.update(1/60);const v=(R.steer-a)*60;j=Math.max(j,Math.abs(v-p));p=v;mx=Math.max(mx,R.steer*n);mn=Math.min(mn,R.steer*n)}o[d]={nap,puoli,yli:mx-puoli,ali:mn,suora:Math.abs(R.steer)}}
      put();go({left:1},.6);T.keys();T.run(3);const s=R.steer;T.run(1);o.seis=[s,R.steer];o.nyk=j;return o}""")
    for d in ('left', 'right'): ok(0 < r[d]["nap"] < .04 and .25 < r[d]['puoli'] < .6 and r[d]['yli'] < .15 and r[d]['ali'] > -.001 and r[d]['suora'] < .001, f'Reinon ohjaus ei ole pehmeä: {r}')
    ok(r["nyk"] < .21 and r['seis'][0] == r['seis'][1], f'Reinon ohjaus nykäisee tai kääntyy paikallaan: {r}')

@test('snow')
async def monkija_kaantyy_pehmeasti(pg):
    r = await pg.evaluate("""()=>{const G=__game,Q=G.quad,o={};G.setActive(Q);for(const d of ['left','right']){const n=d==='left'?1:-1,go=(k,s)=>{T.keys(k);for(let i=0;i<s*60;i++)G.update(1/60)};Q.steer=Q.sv=Q.speed=0;go({[d]:1},.1);const nap=Q.steer*n;go({[d]:1},.4);const taysi=Q.steer*n;go({},.6);o[d]=[nap,taysi,Math.abs(Q.steer)]}T.keys();return o}""")
    for d in ('left', 'right'): ok(.03 < r[d][0] < .12 and r[d][1] > .5 and r[d][2] < .001, f'mönkijän ohjaus väärin: {r}')

@test('summer')
async def murray_ajaa_sammuu_ja_poksahtaa(pg):
    r = await pg.evaluate("""()=>{const G=__game,M=G.murray,o={};const tap=()=>{G.actPress();G.actRelease()};G.setActive(M);const x=M.x,y=M.y;T.run(.1);T.keys({up:1});T.run(5);o.ulos=[x-M.x>6,Math.abs(M.y-y)<.05];
      M.x=G.gX(215);M.y=G.gY(560);M.h=0;const n=G.BANG.n;for(let i=0;i<8;i++){T.keys(i%2?{down:1}:{up:1});T.run(1.6);T.keys();T.run(2.5)}o.ajossa=G.BANG.n-n;
T.keys({up:1});T.run(1);T.keys();let st=0;while(Math.abs(M.speed)>.06)T.run(1/60);T.run(3.9);o.kay=!M.off;T.run(.2);o.sammui=M.off;T.run(1.7);o.ennen=G.BANG.n-n;T.run(.3);o.jalkeen=G.BANG.n-n;T.run(12);o.kerran=G.BANG.n-n;
      const x1=M.x;T.keys({up:1});T.run(1.5);o.kaynnissa=M.x-x1>1&&!M.off;T.keys();while(Math.abs(M.speed)>.06)T.run(1/60);T.run(5);o.sammui2=M.off;T.keys({down:1});T.run(1);o.uudestaan=!M.off;T.run(3);o.peruttu=G.BANG.n-n;T.keys();
      const h=G.HORN.n;tap();tap();o.tootti=G.HORN.n-h;o.vaihto=(()=>{T.run(3);G.setActive(G.reino);T.run(9);return G.BANG.n-n})();G.setActive(M);T.run(9);o.seisoo=G.BANG.n-n;o.ruoho=G.snowAt(G.gX(222),G.gY(560));o.david=G.snowMachines.includes(G.david)||G.BAGS().length>0;G.render();return o}""")
    ok(all(r['ulos']) and all(r[k] for k in ('kay', 'sammui', 'kaynnissa', 'sammui2', 'uudestaan', 'ruoho')) and r['tootti'] == 2, f'Murrayn ajo väärin: {r}'); ok([r[k] for k in ('ajossa', 'ennen', 'jalkeen', 'kerran', 'peruttu', 'vaihto', 'seisoo')] == [0, 0, 1, 1, 1, 1, 1], f'poksahdus väärin: {r}'); ok(not r['david'], 'David tai säkit kesällä')

@test('summer')
async def murray_kiihtyy_vahitellen(pg):
    r = await pg.evaluate("""()=>{const G=__game,M=G.murray;G.setActive(M);M.x=G.gX(215);M.y=G.gY(560);M.h=M.speed=0;const o=[];const x=M.x;T.keys({up:1});for(let i=0;i<6;i++){M.x=x;T.run(1);o.push(M.speed)}T.keys();T.run(2);o.push(M.speed);M.x=x;T.keys({down:1});T.run(3);o.push(M.speed);T.keys();return o}""")
    ok(r[0] < 2 and 3.2 < r[1] < 3.6 and r[1] < r[2] < r[3] < r[4] <= 4.6 and abs(r[5] - 4.6) < .01 and r[6] == 0 and abs(r[7] + 1.8) < .01, f'Murray ei kiihdy vähitellen: {r}')

@test('summer')
async def paaskyt_lahtevat_ja_palaavat(pg):
    r = await pg.evaluate("""()=>{const G=__game,B=G.SWIFTS,o={koti:B.every(b=>b.st==='home')};const x0=B.map(b=>[b.x,b.y,b.z]);T.run(9);o.ulkona=B.filter(b=>b.st!=='home').length;let far=0,lo=99;for(let i=0;i<3600;i++){G.update(1/60);B.forEach((b,k)=>{far=Math.max(far,Math.hypot(b.x-x0[k][0],b.y-x0[k][1]));if(b.st==='out'&&b.t<18)lo=Math.min(lo,b.z)})}T.run(20);
      o.matkat=Math.min(...B.map(b=>b.trips));o.far=far;o.lo=lo;o.perilla=B.every((b,k)=>b.st!=='home'||Math.hypot(b.x-x0[k][0],b.y-x0[k][1],b.z-x0[k][2])<.01);G.render();return o}""")
    ok(r['koti'] and r['ulkona'] == 7 and r['matkat'] >= 1 and r['far'] > 12 and r['lo'] > 7.9 and r['perilla'], f'pääskyt väärin: {r}')

@test('summer')
async def fiat_vie_multaa(pg):
    r = await pg.evaluate("""()=>{const G=__game,F=G.tractor,o={alku:G.active.kind,fr:F.fr,rr:F.rr,kone:G.snowMachines.map(m=>m.kind).join(),renkaat:G.ringInfo(F).map(r=>r.n).join(),win:[]};const tap=()=>{G.actPress();T.run(.05);G.actRelease()};G.setActive(F);
      for(const [k,z] of G.SOIL.entries()){const M=G.PILES[k];F.x=M.x;F.y=M.y+(k?-6:6);F.h=k?Math.PI/2:-Math.PI/2;F.speed=F.steer=0;T.keys({up:1});T.run(4);T.keys();o.load=F.load;o.gap=Math.abs(F.y-M.y);tap();T.run(1.5);
        F.x=z.x-5.5*(z.id==='penkki');F.y=z.y+5.5*(z.id!=='penkki');F.h=z.id==='penkki'?0:-Math.PI/2;F.speed=0;T.keys({up:1});for(let i=0;i<200&&Math.hypot(F.x-z.x,F.y-z.y)>3;i++)T.run(1/60);T.keys();T.run(.5);tap();T.run(4);o.win.push([Math.round(z.amt),z.done,G.RT.win>=0]);tap();T.run(9);G.render()}return o}""")
    ok(r['alku'] == 'reino' and r['fr'] == 'bucket' and r['rr'] is None and r['kone'] == 'tractor,reino,murray' and r['renkaat'] == 'trailer', f'kesän kalusto väärin: {r}')
    ok(r['load'] == 60 and r['gap'] > 2.5, f'kauha ei täyty kasasta: {r}'); ok([w[1:] for w in r['win']] == [[True, True]] * 2, f'multa ei kerry: {r}')

@test('summer')
async def kentat_sailyvat_vaihdossa(pg):
    r = await pg.evaluate("""()=>{const G=__game,o=[];G.tractor.x+=5;const x=G.tractor.x;G.setScene('snow');T.run(1);G.render();o.push(G.summer,G.tractor.fr,G.tractor.rr,G.snowMachines[2].kind,Math.abs(G.tractor.x-x)>4);G.TL.trailer.load=9;const b=G.BAGS()[0];
      G.setScene('yard');T.run(.5);G.render();G.setScene('summer');T.run(.1);G.render();o.push(G.summer,G.tractor.fr,Math.abs(G.tractor.x-x)<.1,G.TL.trailer.load);G.setScene('snow');o.push(G.TL.trailer.load,G.BAGS()[0]===b,G.tractor.fr,G.TL.blower.own===G.tractor);G.render();return o}""")
    ok(r == [False, 'plate', 'blower', 'quad', True, True, 'bucket', True, 0, 9, True, 'plate', True], f'kenttien tila sekoittuu: {r}')

CHASE = """([kind,tow,ani])=>{const G=__game,M=G[kind],F=G[ani],O=G[ani==='FOX'?'STAG':'FOX'],R=G.TL.trailer;T.rnd(3);G.setActive(M);const r=Math.random;let min=9,dist=0;
 const free=()=>{for(;;){const x=30+r()*55,y=30+r()*65;let k=1;for(let a=-4;a<=4&&k;a++)for(let b=-4;b<=4&&k;b++)if(!G.foxFree(x+a,y+b))k=0;if(k)return[x,y]}};
 const gap=(o,q)=>{const c=Math.cos(o.h),s=Math.sin(o.h),u=(F.x-o.x)*c+(F.y-o.y)*s,v=-(F.x-o.x)*s+(F.y-o.y)*c;return Math.hypot(Math.max(q[0]-u,0,u-q[1]),Math.max(Math.abs(v)-q[2],0))};
 if(tow)G.swapRear(M,'trailer');
 for(let n=0;n<15;n++){let p=free();[M.x,M.y]=free();M.speed=M.wsp=M.lx=M.ly=M.steer=0;for(let q=0;q<400;q++){const e=free(),d=Math.hypot(e[0]-M.x,e[1]-M.y);if(d>11&&d<18){p=e;break}}
  M.h=Math.atan2(p[1]-M.y,p[0]-M.x);if(tow){R.h=M.h;const H=G.hitchPt(M);R.x=H[0]-2*Math.cos(M.h);R.y=H[1]-2*Math.sin(M.h)}
  O.st='done';O.idle=0;O.nextAt=1e9;Object.assign(F,{st:ani==='FOX'?'path':'go',esc:0,fleeT:0,x:p[0],y:p[1],wp:[[p[0]+20,p[1],0]],wi:0,flee:false,t:0,pause:1,stuck:0});
  for(let i=0;i<720;i++){let a=Math.atan2(F.y-M.y,F.x-M.x)-M.h;a=Math.atan2(Math.sin(a),Math.cos(a));T.keys(i%240>205&&Math.abs(M.speed)<.4?{down:1,left:a<0,right:a>0}:{up:1,left:a>.08,right:a<-.08});G.update(1/60);if(i%45==0)G.render();
   if(F.st==='done'||F.st==='wait')break;dist+=Math.abs(M.speed)/60;min=Math.min(min,gap(M,M.rect),tow?gap(R,[-1.15,1.15,.92]):9)}}
 T.keys();return{min,dist}}"""
for ani, name, gap in (('FOX', 'kettuun', .7), ('STAG', 'hirveen', 1.45)):
    for kind, tow in (('quad', 0), ('quad', 1), ('tractor', 0), ('david', 0)):
        async def ei_voi_ajaa(pg, kind=kind, tow=tow, ani=ani, gap=gap):
            r = await pg.evaluate(CHASE, [kind, tow, ani])
            ok(r['min'] > gap, f'kone tuli liian lähelle: {r}'); ok(r['dist'] > 100, f'kone ei pääse liikkeelle: {r}')
        ei_voi_ajaa.__name__ = f'{name}_ei_voi_ajaa_{kind}' + ('_karry' if tow else '')
        TESTS.append((ei_voi_ajaa, 'snow', True, {}))

async def ei_voi_ajaa_reino(pg):
    r = await pg.evaluate(CHASE, ['reino', 0, 'FOX']); ok(r['min'] > .7, f'Reino tuli liian lähelle kettua: {r}'); ok(r['dist'] > 100, f'Reino ei pääse liikkeelle: {r}')
TESTS.append((ei_voi_ajaa_reino, 'summer', True, {}))

RANDOM = """a=>{const [snow,seed,mins]=a,G=__game;T.rnd(seed);const R=Math.random,ms=snow?G.snowMachines:G.machines,stuck=[];let t=0;
 while(t<mins*60){if(R()<.12)G.setActive(ms[R()*ms.length|0]);const u=R()<.7;T.keys({up:u,down:!u,left:R()<.3,right:R()<.3,swl:R()<.15,swr:R()<.15});
  if(R()<.35){G.actPress();T.run(R()<.15?2.4:.13);G.actRelease()}const s=.5+R()*2;T.run(s);t+=s;
  for(const m of ms)if(!isFinite(m.x+m.y+m.h))return{nan:m.kind};
  if(R()<.2){const m=G.active,x=m.x,y=m.y;let mx=0;for(let k=0;k<4&&mx<.4;k++)for(const o of [{up:1},{down:1},{up:1,left:1},{down:1,left:1},{up:1,right:1},{down:1,right:1}]){T.keys(o);for(let i=0;i<90;i++){G.update(1/60);mx=Math.max(mx,Math.hypot(m.x-x,m.y-y))}}if(mx<.4){stuck.push([m.kind,m.x,m.y,m.h,mx,ms.concat(G.CR,G.HOLES.filter(h=>!h.done)).filter(o=>o!==m&&Math.hypot(o.x-m.x,o.y-m.y)<5).map(o=>(o.kind||(o.cap?'hole':'CR'))+' '+o.x.toFixed(1)+','+o.y.toFixed(1)).join(' | ')]);if(stuck.length>2)return{stuck}}}}
 T.keys();G.render();return{stuck,holes:G.HOLES.length,balls:G.balls.length}}"""
for lv, seeds in (('yard', (1, 2, 3, 4)), ('snow', (2, 3, 4, 15, 109, 116)), ('summer', (1, 2, 3, 4))):
    for seed in seeds:
        async def satunnaisajo(pg, lv=lv, seed=seed):
            r = await pg.evaluate(RANDOM, [lv != 'yard', seed, 8])
            ok('nan' not in r and not r['stuck'], f'kone jumissa tai rikki: {r}')
        satunnaisajo.__name__ = f'satunnaisajo_{lv}_{seed}'
        TESTS.append((satunnaisajo, lv, True, {}))

@test('summer', frozen=False)
async def paaskyjen_aanet(pg):
    await pg.wait_for_function("__game.rsnd()[3].filter(k=>k.startsWith('paasky')||k==='poks'||k==='tootti').length===7", timeout=20000)
    n = await pg.evaluate("()=>{const G=__game;Math.random=(r=>()=>r()*.999)(Math.random);const a=G.SWSND.n;T.run(60);return G.SWSND.n-a}")
    ok(5 <= n <= 20, f'pääskyjen ääniä {n} minuutissa')

@test('summer', frozen=False)
async def leikkurien_aani(pg):
    await pg.wait_for_function("__game.rsnd()[3].includes('leikkuri')", timeout=20000)
    r = await pg.evaluate("""()=>{const G=__game,K=G.keys,e=()=>G.engine(),o={};G.setActive(G.reino);K.up=K.down=false;
      G.reino.deck=1;T.run(1);o.alas=e();G.reino.deck=0;T.run(1);o.ylos=e();K.up=true;T.run(1);o.ajo=e();G.reino.deck=1;T.run(1);o.leikkaa=e();K.up=false;
      G.setActive(G.murray);T.run(1);o.murray=e();K.up=true;T.run(.5);K.up=false;T.run(8);o.sammui=e();K.up=true;T.run(.5);o.uud=e();K.up=false;G.setActive(G.tractor);T.run(.5);o.fiat=e();return o}""")
    ok(r['alas']['id'] == 'leikR' and r['murray']['id'] == r['uud']['id'] == 'leikM' and r['sammui'] is None and r['fiat']['id'] == 'tractor', f'väärä moottoriääni: {r}')
    ok(r['alas']['rate'] < r['ylos']['rate'] * .9 and r['leikkaa']['rate'] < r['ajo']['rate'] * .9 and r['ajo']['rate'] > r['ylos']['rate'], f'terä alhaalla ei madalla ääntä: {r}')

@test('summer', frozen=False)
async def kuulokemusiikki(pg):
    await pg.wait_for_function("__game.rsnd()[3].includes('leikkuri')", timeout=20000)
    await pg.evaluate("()=>{const G=__game;G.setActive(G.reino);T.run(.2)}"); await pg.keyboard.press('m')
    await pg.wait_for_function("()=>{T.run(.1);return !!__game.MUS.src}", timeout=30000); await pg.wait_for_timeout(1200)
    a = await pg.evaluate("()=>{const G=__game;T.run(1);return [G.MUS.on,G.MUS.hp,G.started,...G.engMuffle(),G.MUS.buf.duration]}")
    ok(a[0] and a[1] == 1 and a[2] and a[3] < 900 and a[4] < .4 and a[5] > 100, f'musiikki tai vaimennus ei toimi: {a}')
    b = await pg.evaluate("()=>{const G=__game,m=G.MUS;G.setActive(G.tractor);T.run(1);const o=[!!m.src,m.pos>.5,document.getElementById('musbtn').offsetWidth];G.setActive(G.murray);T.run(.3);G.musicToggle();o[0]=o[0]||!!m.src||!m.on;o[2]+=document.getElementById('musbtn').offsetWidth;G.setActive(G.reino);T.run(.3);o.push(!!m.src,m.pos>.5);const s=m.src;m.src.onended();o.push(m.i,m.pos);s.stop();return o}")
    ok(b[:5] == [False, True, 0, True, True] and b[5:] == [1, 0], f'koneen vaihto tai seuraava kappale: {b}')
    await pg.wait_for_function("()=>{T.run(.1);return !!__game.MUS.src&&__game.MUS.bufI===1}", timeout=30000)
    c = await pg.evaluate("()=>{const G=__game,m=G.MUS;m.src.onended();const i=m.i;document.getElementById('musbtn').click();T.run(1);return [i,m.on,!!m.src,m.hp]}")
    ok(c == [0, False, False, 0], f'kappaleet eivät kierrä tai nappi ei sammuta: {c}')
    await pg.keyboard.press('Escape'); ok(not await pg.evaluate("__game.started"), 'Esc ei avaa valikkoa')

@test('yard', frozen=False)
async def aani_hiljaa_taustalla_ja_valikossa(pg):
    st = "__game.audioState()"
    await pg.wait_for_timeout(500); ok(await pg.evaluate(st) == 'running', 'ääni ei käynnisty')
    vis = "h=>{Object.defineProperty(document,'hidden',{get:()=>h,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}"
    await pg.evaluate(vis, True); await pg.wait_for_timeout(300); ok(await pg.evaluate(st) == 'suspended', 'ääni soi taustalla')
    await pg.evaluate(vis, False); await pg.wait_for_timeout(300); ok(await pg.evaluate(st) == 'running', 'ääni ei palaa')
    await pg.click('#menubtn'); await pg.wait_for_timeout(300); ok(await pg.evaluate(st) == 'suspended', 'ääni soi valikossa')
    await pg.click('#card2'); await pg.wait_for_timeout(3000); ok(await pg.evaluate(st) == 'running' and await pg.evaluate('__game.scene') == 'snow', 'valikosta ei pääse peliin')

@test('yard', frozen=False)
async def nollaus_vaatii_pitkan_painalluksen(pg):
    await pg.evaluate('__game.loader.x=20'); b = await pg.locator('#reset').bounding_box(); x, y = b['x'] + 15, b['y'] + 15
    await pg.mouse.move(x, y); await pg.mouse.down(); await pg.wait_for_timeout(150); await pg.mouse.up(); await pg.wait_for_timeout(1300)
    ok(abs(await pg.evaluate('__game.loader.x') - 20) < .1, 'napautus nollasi pelin')
    await pg.mouse.down(); await pg.wait_for_timeout(1500); await pg.mouse.up(); ok(abs(await pg.evaluate('__game.loader.x') - 29) < .1, 'pitkä painallus ei nollaa')

@test('snow', frozen=False)
async def kuva_palaa_kun_gl_katoaa(pg):
    ok(await pg.evaluate('!!window.__gl'), 'WebGL ei käytössä')
    await pg.evaluate("window.__l=document.getElementById('cv').getContext('webgl').getExtension('WEBGL_lose_context');__l.loseContext()")
    await pg.wait_for_timeout(500); await pg.evaluate('__l.restoreContext()'); await pg.wait_for_timeout(1500)
    # luetaan pikseleitä piirron jälkeen samassa kehyksessä: kuvassa on oltava monta sävyä
    n = await pg.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.drawImage(document.getElementById('cv'),0,0,64,64);const d=g.getImageData(0,0,64,64).data,s=new Set;for(let i=0;i<d.length;i+=4)s.add((d[i]>>4)+','+(d[i+1]>>4)+','+(d[i+2]>>4));r(s.size)}))")
    ok(n > 12, f'kuva jäi tyhjäksi ({n} sävyä)')

@test('snow')
async def puu_heilahtaa_osumasta(pg):
    r = await pg.evaluate("""()=>{const G=__game,Q=G.quad,o={};T.run(.5);G.setActive(Q);const t=G.TREES.filter(t=>t.ob).find(t=>{for(let a=-2;a<9;a++)for(let b=-2;b<3;b++)if(Math.hypot(a,b)>1.5&&!G.foxFree(t.x+b,t.y+a))return 0;return 1});if(!t)return{ei:1};
      Q.x=t.x;Q.y=t.y+7;Q.h=-Math.PI/2;Q.speed=0;T.keys({up:1});let mx=0,top=9,low=9,t0;for(let i=0;i<240;i++){G.update(1/60);if(G.treeSways(t)){t0=t0??G.time();const a=Math.abs(G.treeBend(t,1)),b=Math.abs(G.treeBend(t,.3)),u=G.time()-t0;mx=Math.max(mx,a);if(a>.05)top=Math.min(top,u);if(b>.05)low=Math.min(low,u);o.juuri=G.treeBend(t,0)}}
      o.mx=mx;o.top=top;o.low=low;o.osumia=t.hits.length;o.muut=G.TREES.filter(q=>q!==t&&G.treeSways(q)).length;G.render();T.run(7);o.lepo=G.treeSways(t);G.render();return o}""")
    ok(r.get('mx', 0) > 6 and r['juuri'] == 0 and r['low'] < r['top'], f'heilahdus ei etene juuresta latvaan: {r}')
    ok(r['osumia'] <= 1 and r['muut'] == 0 and not r['lepo'], f'puuhun nojaava kone heiluttaa sitä koko ajan tai väärä puu heiluu: {r}')

@test('summer')
async def puun_oksat_ovat_omia_haarojaan(pg):
    r = await pg.evaluate("""()=>{const G=__game,o={};for(const [n,c] of [['koivu',G.summerTree({t:'b',x:1,y:1})],['kuusi',G.spruceFor({x:1,y:1})],['paljas',G.BARE_L]]){const p=c.rig.pcs;o[n]=[p.filter(q=>q.trunk).length,p.filter(q=>!q.trunk).length,Math.max(...p.map(q=>q.lvl)),p.every((q,i)=>q.par<i)]}
      const t=G.TREES.find(t=>t.ob);G.treeKick(t,1,0,4);G.active.x=t.x+3;G.active.y=t.y+3;for(let i=0;i<40;i++){G.update(1/60);G.render()}return o}""")
    ok(all(v[0] == 1 and v[1] > 20 and v[3] for v in r.values()) and r['paljas'][2] >= 3 and r['koivu'][2] >= 1, f'oksat eivät ole omina haaroinaan: {r}')

@test('snow')
async def puusta_varisee_lunta(pg):
    r = await pg.evaluate("""()=>{const G=__game,Q=G.quad,o={};G.render();G.setActive(Q);const t=G.TREES.filter(t=>t.ob&&t.y>126&&t.y<135)[0];Q.x=t.x-8;Q.y=t.y;Q.h=0;Q.speed=0;const sum=()=>{let m=0;for(let a=-3;a<3;a+=.1)for(let b=-3;b<3;b+=.1)m+=G.snowDepth(t.x+a+2,t.y+b);return m};const s0=sum();
      T.keys({up:1});let n=0;for(let i=0;i<150;i++){G.update(1/60);n=Math.max(n,G.TBIT.length)}T.keys();o.n=n;o.laji=[...new Set(G.TBIT.map(b=>b.kind))].join();T.run(6);o.jai=G.TBIT.length;G.render();const s1=G.snowSum();T.run(1);return o}""")
    ok(r['n'] > 25 and r['laji'] in ('', 's') and r['jai'] == 0, f'lumi ei tipu oksilta tai jää ilmaan: {r}')

@test('summer')
async def puusta_varisee_silppua(pg):
    r = await pg.evaluate("""()=>{const G=__game,o={};for(const [n,t] of [['b',G.TREES.find(t=>t.t==='b')],['n',G.TREES.find(t=>t.t==='s'&&t.ob)]]){G.treeKick(t,1,0,4);o[n]=G.TBIT.filter(b=>b.kind===n).length;o[n+'muu']=G.TBIT.filter(b=>b.kind!==n).length;T.run(1);G.render();T.run(18);o[n+'jai']=G.TBIT.length}return o}""")
    ok(r['b'] > 25 and r['n'] > 25 and r['bmuu'] == r['nmuu'] == 0 and r['bjai'] == r['njai'] == 0, f'vihreä silppu puuttuu: {r}')

@test('snow')
async def kentta_ja_tie_jatkuvat_itaan(pg):
    r = await pg.evaluate("""()=>{const G=__game,Q=G.quad,o={};G.render();G.setActive(Q);Q.y=100;Q.x=G.roadE(100);Q.h=2.1;Q.speed=0;o.pois=0;for(let i=0;i<60*40&&Q.y<143;i++){const ty=Q.y+4,a=Math.atan2(ty-Q.y,G.roadE(ty)-Q.x);let d=a-Q.h;while(d>3.1416)d-=6.2832;while(d<-3.1416)d+=6.2832;T.keys({up:1,left:d>.06,right:d<-.06});G.update(1/60);o.pois=Math.max(o.pois,Math.abs(Q.x-G.roadE(Q.y)))}
      T.keys();o.y=Q.y;o.vapaat=G.TREES.filter(t=>t.x>8&&t.y>113&&t.y<G.PY1&&!t.ob).length;o.itareuna=G.TREES.filter(t=>t.ob&&t.y>140).length;
      const t=G.TREES.find(t=>t.ob&&t.y>140&&t.x>50);Q.x=t.x;Q.y=t.y-7;Q.h=Math.PI/2;Q.speed=0;Q.steer=0;T.keys({up:1});T.run(3);o.heilui=!!t.hits&&t.hits.length>0;T.keys();G.render();return o}""")
    ok(r['y'] >= 143 and r['pois'] < 3, f'tietä ei voi ajaa itään: {r}'); ok(r['vapaat'] == 0 and r['itareuna'] >= 8 and r['heilui'], f'itälaidan kuusiin ei voi törmätä: {r}')

@test('snow')
async def kone_nakyy_puun_takaa(pg):
    r = await pg.evaluate("""()=>{const G=__game,Q=G.quad;G.setActive(Q);const t=G.TREES.find(t=>t.ob&&t.y>140&&t.x>50);Q.x=t.x-3;Q.y=t.y-3;T.run(1);G.render();const a=t.fa,n=G.TREES.filter(q=>q.fa>0).length;Q.y=t.y-25;T.run(2);return[a,n,t.fa]}""")
    ok(r[0] == 1 and r[1] < 8 and r[2] == 0, f'puu peittää koneen: {r}')

TRIMJS = """([sel,rx,ry])=>{const G=__game,R=G.reino,o={};G.setActive(R);G.render();const c=eval(sel);R.x=c.x+rx;R.y=c.y;R.h=Math.PI/2;R.steer=0;R.speed=0;R.deck=1;R.lift=0;T.run(.1);
      const cnt=()=>{let n=0;for(let u=-rx;u<=rx;u+=.1)for(let v=-ry;v<=ry;v+=.1)if((u/rx)**2+(v/ry)**2<.8&&G.grassAt(c.x+u,c.y+v))n++;return n},w=d=>{while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d},th=()=>Math.atan2((R.y-c.y)/ry,(R.x-c.x)/rx);
      o.ennen=cnt();let tot=0;for(let i=0;i<3600&&tot<6.9;i++){if(!o.puoli&&tot>3.2)o.puoli=cnt();const a=th(),t2=a+.38,d=w(Math.atan2(c.y+ry*Math.sin(t2)-R.y,c.x+rx*Math.cos(t2)-R.x)-(R.h+R.steer));T.keys({up:1,left:d>.05,right:d<-.05});G.update(1/60);tot+=w(th()-a)}
      T.keys();T.run(2);o.jalkeen=cnt();G.render();return o}"""

@test('summer')
async def trimmaus_ympyran_sisalta(pg):
    for sel, rx, ry in [('G.TREES.find(t=>t.ob&&t.y>132&&t.y<134)', 3.6, 3.6), ('G.BED', 4.3, 5.4), ('({x:G.BERRY[1].x,y:51.8})', 3.2, 6.6)]:
        r = await pg.evaluate(TRIMJS, [sel, rx, ry]); ok(r['puoli'] > r['ennen'] * 0.35 and r['jalkeen'] == 0, f'ympyrän sisus ei siistiydy tai siistiytyy liian aikaisin ({sel}): {r}')
        await pg.evaluate("()=>{__game.resetSnow();T.run(.2)}")
    for sel, rx, ry in [('({x:G.BED.x,y:G.BED.y-2})', 4.3, 7.2), ('G.TREES.find(t=>t.ob&&t.y>132&&t.y<134)', 5.2, 5.2)]:      # vino tai väljä kierros: ala mahtuisi rajaan, mutta jokin kohta on yli Reinon pituuden päässä esteestä
        r = await pg.evaluate(TRIMJS, [sel, rx, ry]); ok(r['jalkeen'] > r['ennen'] * 0.3, f'väljä kierros trimmaa ({sel}): {r}')
        await pg.evaluate("()=>{__game.resetSnow();T.run(.2)}")
    r = await pg.evaluate(TRIMJS, ['G.TREES.find(t=>t.ob&&t.y>132&&t.y<134)', 7.5, 7.5]); ok(r['jalkeen'] > r['ennen'] * 0.7, f'liian laaja ympyrä trimmataan: {r}')

@test('summer')
async def trimmaus_joka_puun_ja_kasan_voi_kiertaa(pg):
    n = await pg.evaluate("(window.TT=__game.TREES.filter(t=>t.ob)).length"); ok(n > 25 and await pg.evaluate('__game.TREES.length') == n, f'puita liian vähän tai jokin puu on tavoittamattomissa: {n}')
    for sel, r0 in [(f'G.PILES[{i}]', 4.2) for i in (0, 1)] + [(f'G.BUSHES[{i}]', 3.6) for i in range(3)] + [(f'TT[{i}]', 3.6) for i in range(n)]:
        r = await pg.evaluate(TRIMJS, [sel, r0, r0]); ok(r['ennen'] > 200 and r.get('puoli', 0) > r['ennen'] * .35 and r['jalkeen'] == 0, f'ympäri ei pääse tai ruoho ei siistiydy ({sel}): {r}')
        await pg.evaluate("()=>{__game.resetSnow();T.run(.2)}")

@test('summer')
async def trimmaus_ohiajo_ei_koske_puuhun_eika_kasaan(pg):
    r = await pg.evaluate("""()=>{const G=__game,R=G.reino,aja=(x,y,h,s)=>{G.setActive(R);R.deck=1;R.lift=0;R.x=x;R.y=y;R.h=h;R.steer=0;R.sv=0;R.speed=0;T.run(.1);T.keys({up:1});T.run(s);T.keys();T.run(1)},cnt=(cx,cy,r0,r1)=>{let n=0;for(let u=-r1;u<=r1;u+=.08)for(let v=-r1;v<=r1;v+=.08){const d=Math.hypot(u,v);if(d>r0&&d<r1&&G.grassAt(cx+u,cy+v))n++}return n};
      const o=[];G.render();for(const [c,d,a,b] of [[G.TREES.filter(t=>t.ob&&t.y<13&&t.x>74&&t.x<90)[0],2.4,.66,.78],[G.PILES[1],4.2,2.4,2.7]]){const e=cnt(c.x,c.y,a,b);aja(c.x+d,c.y-6,Math.PI/2,4.5);o.push([e,cnt(c.x,c.y,a,b)]);G.resetSnow()}return o}""")
    ok(all(a > 20 and b > a * .9 for a, b in r), f'pelkkä ohiajo trimmaa: {r}')

@test('summer')
async def trimmaus_pollahtaa_vihreana(pg):
    r = await pg.evaluate('''()=>{const G=__game,R=G.reino,b=G.BUSHES[1],o={n:0,ohi:0};G.setActive(R);G.render();R.x=b.x+9;R.y=b.y;T.run(.5);G.dustP.length=0;
      const pit=()=>{let n=0;for(let u=-1.8;u<=1.8;u+=.1)for(let v=-1.8;v<=1.8;v+=.1)if(G.grassAt(b.x+u,b.y+v))n++;return n};o.ennen=pit();
      for(let u=-2;u<=2;u+=.04)for(let v=-2;v<=2;v+=.04){const [x,y]=G.gpr(b.x+u,b.y+v);G.trimQ.push(Math.floor(y)*G.SCW+Math.floor(x))}
      G.update(1/60);o.alku=pit();o.eka=G.dustP.length;for(let i=0;i<40;i++){G.update(1/60);const p=G.dustP.filter(d=>d.kind>3);o.n=Math.max(o.n,p.length);o.ohi+=p.filter(d=>Math.hypot(d.x-b.x,d.y-b.y)>4).length}
      o.jalk=pit();T.run(2);o.loppu=G.dustP.filter(d=>d.kind>3).length;return o}''')
    ok(r['eka'] > 3 and r['alku'] == r['ennen'] > 300 and r['n'] > 10 and not r['ohi'] and r['jalk'] == 0 and r['loppu'] == 0, f'pöllähdys puuttuu, on väärässä paikassa tai jää leijumaan: {r}')

BUSHJS = '''()=>{const G=__game,o={puut:JSON.stringify(G.TREES.map(t=>[t.t,t.x,t.y,!!t.ob])),osuu:0,kolahdus:0},M=G.active;
      for(const b of G.BUSHES){M.x=b.x;M.y=b.y-6;M.h=Math.PI/2;M.steer=0;M.speed=0;T.run(.2);const n=G.bumpReq();T.keys({up:1});T.run(4);T.keys();T.run(.5);if(M.y<b.y-.8)o.osuu++;o.kolahdus+=G.bumpReq()-n;G.render()}return o}'''
@test('snow')
async def pensaat_ja_puut_samat_talvella_ja_kesalla(pg):
    a = await pg.evaluate(BUSHJS); await pg.evaluate("document.getElementById('menubtn').click();__game.startLevel('summer')"); await pg.wait_for_function('__game.summer && __game.started', polling=100); b = await pg.evaluate(BUSHJS)
    ok(a == b and a['osuu'] == 3 and a['kolahdus'] == 0, f'pensaat tai puut eroavat vuodenaikojen välillä: {a} {b}')

@test('summer')
async def trimmaus_seinaan_asti(pg):
    r = await pg.evaluate("""()=>{const G=__game,R=G.reino,w=G.gY(745),X=G.gX(140),cnt=(a,b)=>{let n=0;for(let x=X+4;x<X+12;x+=.1)for(let v=a;v<b;v+=.1)if(G.grassAt(x,w+v))n++;return n};G.setActive(R);G.render();
      const aja=d=>{G.resetSnow();G.setActive(R);R.deck=1;R.lift=0;R.x=X;R.y=w+d;R.h=0;R.steer=0;R.speed=0;T.run(.1);T.keys({up:1});T.run(8);T.keys();T.run(1);return[cnt(.05,1),cnt(d+2,d+3)]};return{lahella:aja(2.3),kaukana:aja(4)}}""")
    ok(r['lahella'][0] == 0 and r['lahella'][1] > 700, f'seinän vierus ei siistiydy: {r}'); ok(r['kaukana'][0] > 700, f'kaukana ajettu kaista trimmaa seinään asti: {r}')

@test('summer')
async def pehmea_penkki_ei_kolahda(pg):
    r = await pg.evaluate("""()=>{const G=__game,M=G.murray,osu=(x,y,h)=>{G.setActive(M);M.x=x;M.y=y;M.h=h;M.steer=0;M.speed=0;T.run(.2);const n=G.bumpReq();T.keys({up:1});let v=0;for(let i=0;i<240;i++){const s=M.speed;G.update(1/60);v=Math.max(v,s-M.speed)}T.keys();T.run(.5);return[G.bumpReq()-n,+v.toFixed(2)]};
      const B=G.BED,r=G.BERRY[1];return{penkki:osu(B.x-7,B.y,0),mansikka:osu(r.x+6,51.8,Math.PI),sein:osu(G.gX(200),G.gY(745)+7,-Math.PI/2)}}""")
    ok(r['penkki'][0] == 0 and r['mansikka'][0] == 0 and r['penkki'][1] > .2 and r['mansikka'][1] > .2, f'penkki kolahtaa tai siihen ei osuttu: {r}'); ok(r['sein'][0] > 0, f'seinä ei enää kolahda: {r}')

TIKKA = """()=>{const G=__game,K=G.tikat,o={tilat:{},sisalla:0,vaara:0,lennot:0};G.active.x=60;G.active.y=60;G.render();T.run(.5);o.n=K.birds.length;let was={};
  for(let i=0;i<60*240;i++){G.update(1/60);if(i%600==0)G.render();K.birds.forEach((q,j)=>{o.tilat[q.state]=1;if(q.state=='fly'){if(was[j]!='fly')o.lennot++;const z=q.h/22;for(const h of G.WALLS())if(q.y>h.x0&&q.y<h.x1&&q.x>h.y0&&q.x<h.y1&&z<h.r)o.sisalla++}else if(q.tree.src.t!=='b'||q.z<q.T.lo||q.z>q.T.hi)o.vaara++;was[j]=q.state})}
  o.sama=K.birds[0].tree===K.birds[1].tree;return o}"""
def tikka_ok(r):
    ok(r['n'] == 2 and not r['vaara'] and not r['sama'], f'tikka ei ole koivun rungolla: {r}')
    ok(all(k in r['tilat'] for k in ('tap', 'drum', 'hide', 'fly')) and r['lennot'] > 1 and r['sisalla'] == 0, f'tikka ei hakkaa/lennä tai lentää talon läpi: {r}')

@test('snow')
async def tikka_koivuissa_talvella(pg): tikka_ok(await pg.evaluate(TIKKA))

@test('summer')
async def tikka_koivuissa_kesalla(pg): tikka_ok(await pg.evaluate(TIKKA))

@test('snow')
async def tikka_lahtee_kun_koivuun_osutaan(pg):
    r = await pg.evaluate("""()=>{const G=__game,K=G.tikat;T.run(.5);const q=K.birds[0],t=q.tree.src;G.treeKick(t,1,0,4);const a=q.state;let n=0;while(q.state==='fly'&&n++<900){G.update(1/60);if(n%20==0)G.render()}return[a,q.state,q.tree.src.t,n]}""")
    ok(r[0] == 'fly' and r[1] != 'fly' and r[2] == 'b', f'tikka ei lähde osumasta tai ei laskeudu: {r}')

@test('summer', frozen=False)
async def tikan_koputus_kuuluu(pg):
    r = await pg.evaluate("""async()=>{const G=__game,K=G.tikat,A=G.active,w=ms=>new Promise(r=>setTimeout(r,ms)),out=[];const c=AudioNode.prototype.connect,st=AudioBufferSourceNode.prototype.start;let g=0;
      AudioNode.prototype.connect=function(n){if(this instanceof GainNode&&n instanceof StereoPannerNode)this.__p=1,out.push(this);return c.apply(this,arguments)};await w(6000);const q=K.birds[0];A.x=q.tree.src.x+5;A.y=q.tree.src.y+3;K.go(q,'look',99);out.length=0;K.tap(q,3);await w(1200);
      return{n:out.length,v:Math.max(0,...out.map(x=>x.gain.value))}}""")
    ok(r['n'] >= 2, f'koputus ei soi: {r}')

@test('summer')
async def nurmikko_koivujen_taakse_ja_kasvihuoneen_vihannekset(pg):
    r = await pg.evaluate("""()=>{const G=__game,z=(wx,wy)=>G.zoneAt(G.gX(wy),G.gY(wx));G.active.x=G.gX(330);G.active.y=G.gY(500);T.run(1);G.render();const n=s=>G.BLOOMS.filter(b=>s.includes(b.spr)).length;
      return{piha:[90,153,182,250,320].map(w=>z(408,w)),pelto:[90,153,182,250,320].map(w=>z(388,w)),pohjoinen:z(430,30),t:n(G.TOMATO),k:n(G.CUCUMB)}}""")
    ok(set(r['piha']) == {5} and set(r['pelto']) == {6} and r['pohjoinen'] == 6, f'nurmikon länsiraja väärin: {r}'); ok(r['t'] == 8 and r['k'] == 8, f'vihannekset puuttuvat: {r}')

PIHLAJA = """()=>{const G=__game,p=G.TREES.filter(t=>t.t==='p'),t=p[0],d=G.treeSpr(t).getContext('2d').getImageData(0,0,130,200).data;let m=0;for(let i=0;i<d.length;i+=4)if(d[i]>210&&d[i+1]<140&&d[i+2]<60&&d[i+3]>200)m++;
  G.treeKick(t,1,0,4);T.run(.6);G.render();return{n:p.length,wx:Math.abs(t.y-G.gY(485)),ob:!!t.ob,marjat:m,koivu:G.TREES.filter(t=>t.t==='b').length,silppu:G.TBIT.length,tikka:G.tikat.birds.every(q=>q.tree.src.t==='b')}}"""
def pihlaja_ok(r, kesa): ok(r['n'] == 1 and r['wx'] < 0.01 and r['ob'] and (r['marjat'] > 100 if kesa else r['marjat'] == 0) and r['koivu'] == 4 and r['silppu'] > 10 and r['tikka'], f'pihlaja väärin: {r}')

@test('snow')
async def puu_pihlaja_talvella(pg): pihlaja_ok(await pg.evaluate(PIHLAJA), False)

@test('summer')
async def puu_pihlaja_kesalla(pg): pihlaja_ok(await pg.evaluate(PIHLAJA), True)

@test('summer')
async def puu_pihlajan_marjat_putoavat_suoraan(pg):
    r = await pg.evaluate("""()=>{const G=__game,t=G.TREES.find(t=>t.t==='p');G.treeKick(t,1,0,4);const a=G.TBIT.map(b=>({b,x:b.x,y:b.y,z:b.z,m:b.c===1,t:0}));
      for(let i=0;i<60*8;i++){G.update(1/60);for(const q of a)if(q.b.w<=0&&q.b.z>0)q.t+=1/60}
      const M=a.filter(q=>q.m),L=a.filter(q=>!q.m),ka=l=>l.reduce((s,q)=>s+q.t,0)/l.length;return{n:M.length,sivuun:Math.max(...M.map(q=>Math.hypot(q.b.x-q.x,q.b.y-q.y))),lehti:Math.max(...L.map(q=>Math.hypot(q.b.x-q.x,q.b.y-q.y))),marja_s:ka(M),lehti_s:ka(L),maassa:M.every(q=>q.b.z===0)}}""")
    ok(r['n'] > 3 and r['sivuun'] == 0 and r['lehti'] > 0.05 and r['marja_s'] < 0.6 * r['lehti_s'] and r['maassa'], f'marjat leijailevat: {r}'); print('     ', r)

@test('summer')
async def kadet_liikkuvat_ohjauksen_mukana(pg):
    r = await pg.evaluate("""()=>{const G=__game,o={};for(const n of ['reino','murray']){const M=G[n],s=M.steer;o[n]=[0,.3,-.3].map(a=>{M.steer=a;return[G.wheelHand(M,1),G.wheelHand(M,-1)]});M.steer=s}
      const Q=G.quad,s=Q.steer;o.quad=[0,.4,-.4].map(a=>{Q.steer=a;return[G.barHand(Q,1),G.barHand(Q,-1)]});Q.steer=s;return o}""")
    for n in ('reino', 'murray'):
        (l0, r0), (l1, r1), (l2, r2) = r[n]; ok(max(map(abs, l0 + r0)) < 1e-9 and r1[1] > .03 and l1[0] < -.03 and l2[1] > .03 and r2[0] < -.03, f'{n}: kädet eivät seuraa rattia: {r[n]}')
    (l0, r0), (l1, r1), (l2, r2) = r['quad']; ok(r1[0] > r0[0] + .05 and l1[0] < l0[0] - .05 and l2[0] > l0[0] + .05 and r2[0] < r0[0] - .05, f'mönkijän kädet eivät seuraa tankoa: {r}')

POCKET = """kind=>{const G=__game,M=G[kind];G.setActive(M);G.FOX.st=G.STAG.st='done';G.FOX.nextAt=G.STAG.nextAt=1e9;for(const q of G.snowMachines)if(q!==M){q.x=60;q.y=-300}if(G.tractor.rr)G.detachRear(G.tractor);G.TL.blower.x=G.TL.trailer.x=-300;for(const b of G.BAGS())b.x=-300;T.run(.1);
 const sm=['quad','reino','murray'].includes(kind)?M.rect:[M.rect[0]+.3,M.rect[1]-.3,M.rect[2]-.25];const O=G.SNOW_OBST;let t=G.time(),n=0,cand=0;const bad=[];const dt=1/30;
 const put=(x,y,h)=>{M.x=x;M.y=y;M.h=h;M.steer=M.speed=M.sv=0;M.wsp=M.lx=M.ly=0;M.ghost=0;M.trapF=M.trapB=null;if('swing'in M)M.swing=0};
 const go=(o,s,x,y)=>{T.keys(o);for(let i=0;i<s/dt;i++){t+=dt;G.time(t);G.drive(M,dt,true);if(Math.hypot(M.x-x,M.y-y)>.4)return 1}return 0};
 for(let x=G.PX0+.8;x<G.PX1;x+=1){for(let y=G.PY0+.8;y<G.PY1-.8;y+=1){if(x>G.PX0+4&&y>G.PY0+4&&y<G.PY1-4)continue;
  for(let k=0;k<12;k++){const h=k*Math.PI/6+.07,q={x,y,h,steer:0,art:M.art,rect:sm};if(O.some(o=>o.x>-200&&G.hits(q,o)))continue;n++;put(x,y,h);if(go({up:1},1.2,x,y))continue;put(x,y,h);if(go({down:1},1.2,x,y))continue;cand++;put(x,y,h);let f=0;
   for(let r=0;r<4&&!f;r++)for(const o of [{up:1},{down:1},{up:1,left:1},{down:1,left:1},{up:1,right:1},{down:1,right:1}])if(go(o,1.5,x,y)){f=1;break}if(!f)bad.push([+x.toFixed(2),+y.toFixed(2),+h.toFixed(2)])}}}
 T.keys();return{n,cand,bad:bad.slice(0,20)}}"""      # kaikki mahdolliset asennot kartan reunoilla: reunapuun ja kartan rajan väliin ei saa jäädä jumiin
for lv, kind in (('snow', 'david'), ('snow', 'tractor'), ('snow', 'quad'), ('summer', 'reino'), ('summer', 'murray')):
    async def reunalta_paasee_irti(pg, kind=kind):
        r = await pg.evaluate(POCKET, kind); ok(r['n'] > 3000 and not r['bad'], f'kone jää jumiin kartan reunalle: {r}')
    reunalta_paasee_irti.__name__ = 'reunalta_paasee_irti_' + kind; TESTS.append((reunalta_paasee_irti, lv, True, {}))

@test('summer')
async def pelto_on_ruskea_eika_tien_varressa_ole_ruohosiivua(pg):
    r = await pg.evaluate("""()=>{const G=__game,o={siivu:0};for(let a=684;a<=698;a+=.5)for(let b=6;b<=18;b+=.5)if(G.zoneAt(G.gX(b),G.gY(a))>=5&&G.zoneAt(G.gX(b-4),G.gY(a))<5&&G.zoneAt(G.gX(b+4),G.gY(a))<5)o.siivu++;
      for(const [n,z] of [['pelto',6],['nurmi',5]]){let s=[0,0,0],k=0;for(let i=0;i<4000;i++){const c=G.hayPix(i*.1,i*.07,i,i*3,(i*.618)%1);if(z===6){s=s.map((v,j)=>v+c[j]);k++}}if(k)o[n]=s.map(v=>v/k)}return o}""")
    ok(r['siivu'] == 0, f'ruohosiivu hiekan ja tien välissä: {r}'); ok(r['pelto'][0] > r['pelto'][1] + 8 > r['pelto'][2] + 40, f'pelto ei ole ruskea: {r}')

@test('snow', frozen=False)
async def itch_versiossa_ei_kesaa(pg):
    with open(PAGE, encoding='utf-8') as f: h = f.read()
    ok(h.split('\n')[0].count('<html lang="fi">') == 1, 'itch.yml ei löydä html-tagia')
    with open(os.path.join(ROOT, '.github', 'workflows', 'itch.yml'), encoding='utf-8') as f: ok('class="itch"' in f.read(), 'itch.yml ei piilota kesää')
    o = {}
    for n, page in (('oma', h), ('itch', h.replace('<html lang="fi">', '<html lang="fi" class="itch">', 1))):
        q = await pg.context.new_page(); er = []; q.on('pageerror', lambda e: er.append(str(e)))
        await q.route('http://konehomma.test/', lambda r, _, page=page: r.fulfill(body=page, content_type='text/html; charset=utf-8')); await q.goto('http://konehomma.test/', wait_until='domcontentloaded'); await q.wait_for_function('window.__game')
        css = await q.evaluate("(()=>{const c=document.createElement('button');c.id='card3';c.className='card c3';document.body.append(c);const d=getComputedStyle(c).display;c.remove();return d})()"); ok((css == 'none') == (n == 'itch'), f'kesäkortti vilahtaa ennen skriptiä: {n} {css}')
        n0 = await q.evaluate("[...document.querySelectorAll('.card')].map(c=>c.dataset.lv).join()"); await q.keyboard.press('3'); await q.wait_for_timeout(700); a = await q.evaluate('__game.started')
        if not a: await q.keyboard.press('ArrowRight'); await q.keyboard.press('Enter'); await q.wait_for_function('__game.started')
        o[n] = [n0, a, await q.evaluate('__game.summer'), er]; await q.close()
    ok(o['oma'][0] == 'yard,snow,summer' and o['oma'][2] and not o['oma'][3], f'kesä puuttuu omasta versiosta: {o}'); ok(o['itch'] == ['yard,snow', False, False, []], f'kesä näkyy itch-versiossa: {o}')

def build_matches():
    """v2/index.html on rakennettu nykyisistä lähteistä (päivämäärää ei verrata)"""
    norm = lambda s: re.sub(r' · \d\d\.\d\d\.\d{4}', '', s)
    with open(PAGE, encoding='utf-8') as f: old = f.read()
    try:
        subprocess.run(['sh', os.path.join(ROOT, 'src', 'build.sh')], check=True, stdout=subprocess.DEVNULL)
        with open(PAGE, encoding='utf-8') as f: new = f.read()
    finally:
        with open(PAGE, 'w', encoding='utf-8') as f: f.write(old)
    ok(norm(old) == norm(new), 'v2/index.html ei vastaa src/-lähteitä: aja sh src/build.sh')

async def main():
    fails = 0
    def report(name, err, s=0):
        nonlocal fails
        print(('OK    ' if not err else 'VIKA  ') + name + f' ({s:.0f} s)' + (f': {err}' if err else ''), flush=True); fails += bool(err)
    only = sys.argv[1:]
    if not only:
        try: build_matches(); report('build_vastaa_lahteita', None)
        except Exception as e: report('build_vastaa_lahteita', e)
    todo = [t for t in TESTS if not only or any(o in t[0].__name__ for o in only)]
    async def run_one(b, f, level, frozen):
        errs = []; cx = await b.new_context(viewport={'width': 853, 'height': 664}); pg = await cx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route(re.compile(r'^https?://'), lambda r: r.abort())
        await pg.add_init_script((FROZEN if frozen else '') + LIB); t0 = time.time(); err = None
        try:
            await pg.goto('file://' + PAGE, wait_until='domcontentloaded')
            await pg.evaluate(f"__game.startLevel('{level}')"); await pg.wait_for_function('__game.started', polling=100)
            await f(pg); ok(not errs, f'JS-virheitä: {errs[:3]}')
        except Exception as e: err = str(e).split('\n')[0] + (f' {errs[:2]}' if errs else '')
        report(f.__name__, err, time.time() - t0); await cx.close()
    async def worker(p, queue):                              # oma selain = oma prosessi, joten ajot käyttävät kaikki ytimet
        b = await p.chromium.launch(executable_path=CHROME, args=ARGS)
        while queue: f, level, frozen, kw = queue.pop(0); await run_one(b, f, level, frozen)
        await b.close()
    slow = lambda t: not re.search(r'satunnaisajo|ei_voi_ajaa|jumit|jokeen|reunalta|kiertaa', t[0].__name__)      # pitkät ajot ensin
    async with async_playwright() as p:
        frozen = sorted((t for t in todo if t[2]), key=slow); n = min(len(frozen), int(os.environ.get('TYOT') or os.cpu_count() or 1))
        await asyncio.gather(*(worker(p, frozen) for _ in range(n)))
        await worker(p, [t for t in todo if not t[2]])       # oikealla kellolla ja äänellä ajettavat yksitellen, ettei kuorma häiritse
    print('KAIKKI KUNNOSSA' if not fails else f'{fails} VIKAA'); sys.exit(1 if fails else 0)
if __name__ == '__main__': asyncio.run(main())
