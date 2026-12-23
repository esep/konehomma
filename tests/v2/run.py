#!/usr/bin/env python3
"""Julkaisun estävät testit: python3 tests/v2/run.py   (paluuarvo 1 = jokin rikki, älä julkaise)
Vaatii Playwrightin ja Chromen. Kaikki testit ajetaan rakennetulle v2/index.html:lle; peliä ohjataan window.__game-kahvan kautta."""
import asyncio, os, re, shutil, subprocess, sys
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PAGE = os.path.join(ROOT, 'v2', 'index.html')
CHROME = next((p for p in (shutil.which(n) for n in ('google-chrome', 'google-chrome-stable', 'chromium')) if p), None)
ARGS = ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
FROZEN = "window.requestAnimationFrame=()=>0;window.AudioContext=undefined;window.webkitAudioContext=undefined;"   # kello seis, testi ajaa update():a itse; ei ääntä
LIB = """window.T={run:(s)=>{for(let i=0;i<Math.round(s*60);i++)__game.update(1/60)},
 keys:(o)=>Object.assign(__game.keys,{up:0,down:0,left:0,right:0,swl:0,swr:0},o||{}),
 rnd:(seed)=>{let s=seed;Math.random=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}},
 dig:()=>{const G=__game;G.action();T.run(4);return G.exc.slots.filter(Boolean).length},
 dump:()=>{__game.action();T.run(4)}};"""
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
async def kaivuri_kaivaa_ja_kuoppa_tayttyy(pg):
    r = await pg.evaluate("""()=>{const G=__game,E=G.exc;G.setActive(E);G.truck.x=20;G.loader.x=22;E.x=T.sx=0;for(let x=12;x<48&&!E.x;x+=.5)for(let y=12;y<48&&!E.x;y+=.5)if(G.digFree(x,y,1.6)&&G.digFree(x+3.02,y-.25,1.4)&&G.digFree(x+1,y+3,1.2)){E.x=x;E.y=y}E.h=0;E.swing=0;const n0=G.HOLES.length,g=[],R=[];
      for(let i=0;i<4;i++){g.push(T.dig());const H=G.HOLES[G.HOLES.length-1];R.push(H.r);E.swing=1.2;T.dump();E.swing=0;}
      const H=G.HOLES[G.HOLES.length-1],n1=G.HOLES.length,dug=!!H.dug;
      for(let i=0;i<70;i++)G.balls.push({x:H.x+(i%7-3)*.1,y:H.y+(i%5-2)*.1,z:1+i*.1,st:'fall',v:i%3,vx:0,vy:0,vz:0});T.run(9);const done=H.done;G.reset();
      return{n0,n1,g,R,dug,done,after:G.HOLES.length}}""")
    ok(r['n1'] == r['n0'] + 1 and r['dug'], f'kuoppaa ei syntynyt: {r}')
    ok(min(r['g']) >= 15, f'kauha jäi vajaaksi: {r}')
    ok(r['R'] == sorted(r['R']) and r['R'][-1] > r['R'][0], f'kuoppa ei kasva: {r}')
    ok(r['done'], f'kaivettu kuoppa ei täyty: {r}'); ok(r['after'] == r['n0'], f'nollaus ei poista kuoppaa: {r}')

@test('yard')
async def kaivuu_ei_riko_tieta(pg):
    r = await pg.evaluate("()=>{const G=__game,n=G.HOLES.length,o=[];for(const H of G.ROADHOLES){o.push(G.digAt(H.x+1.5,H.y));}o.push(G.digAt(30,30));o.push(G.digAt(5,5));o.push(G.digAt(G.loader.x,G.loader.y));return{o:o.filter(Boolean).length,d:G.HOLES.length-n}}")
    ok(r['o'] == 0 and r['d'] == 0, f'kuoppa väärään paikkaan: {r}')

@test('yard')
async def kone_ei_jaa_kuoppien_vangiksi(pg):
    r = await pg.evaluate("""()=>{const G=__game,L=G.truck;G.setActive(L);L.h=0;G.loader.x=14;G.exc.x=14;G.exc.y=42;L.x=0;for(let x=12;x<48&&!L.x;x+=.5)for(let y=12;y<48&&!L.x;y+=.5)if(G.digFree(x-3.4,y,1)&&G.digFree(x+3.4,y,1)&&G.digFree(x,y,1.6)){L.x=x;L.y=y}
      const a=G.digAt(L.x+3.4,L.y),b=G.digAt(L.x-3.4,L.y);if(!a||!b)return{setup:[!!a,!!b]};const x0=L.x;let mx=0;
      for(let k=0;k<12;k++){T.keys(k%2?{down:1}:{up:1});for(let i=0;i<90;i++){G.update(1/60);mx=Math.max(mx,Math.abs(L.x-x0))}}T.keys();return{mx}}""")
    ok('mx' in r and r['mx'] > 2.5, f'kuorma-auto jäi kuoppien väliin: {r}')

@test('snow')
async def lumisade_seuraa_davidia(pg):
    r = await pg.evaluate("""()=>{const G=__game,c=()=>{T.run(3);G.render();return G.SF.filter(f=>{const q=G.P([f.x,f.y,f.z]);return q[0]>0&&q[1]>0&&q[0]<G.IW&&q[1]<G.IH}).length};const a=c();G.setActive(G.david);G.david.x=80;G.david.y=100;T.run(5);return[a,c()]}""")
    ok(r[1] > r[0] * 0.5, f'Davidilla ei sada lunta: {r}')

@test('snow')
async def reitti_valmis_ilotulitus(pg):
    r = await pg.evaluate("()=>{const G=__game;T.run(1);for(const s of G.RT.lines)for(const p of s)if(!p.d){p.d=1;G.RT.done++}G.tractor.bw=1;T.run(1.5);G.render();return[G.RT.win,G.RT.sparks.length]}")
    ok(r[0] > 0 and r[1] > 5, f'reitin ilotulitus puuttuu: {r}')

RANDOM = """a=>{const [snow,seed,mins]=a,G=__game;T.rnd(seed);const R=Math.random,ms=snow?G.snowMachines:G.machines,stuck=[];let t=0;
 while(t<mins*60){if(R()<.12)G.setActive(ms[R()*ms.length|0]);const u=R()<.7;T.keys({up:u,down:!u,left:R()<.3,right:R()<.3,swl:R()<.15,swr:R()<.15});
  if(R()<.35){G.actPress();T.run(R()<.15?2.4:.13);G.actRelease()}const s=.5+R()*2;T.run(s);t+=s;
  for(const m of ms)if(!isFinite(m.x+m.y+m.h))return{nan:m.kind};
  if(R()<.2){const m=G.active,x=m.x,y=m.y;let mx=0;for(let k=0;k<4&&mx<.4;k++)for(const o of [{up:1},{down:1},{up:1,left:1},{down:1,left:1},{up:1,right:1},{down:1,right:1}]){T.keys(o);for(let i=0;i<90;i++){G.update(1/60);mx=Math.max(mx,Math.hypot(m.x-x,m.y-y))}}if(mx<.4){stuck.push([m.kind,m.x,m.y,m.h,mx,ms.concat(G.CR,G.HOLES.filter(h=>!h.done)).filter(o=>o!==m&&Math.hypot(o.x-m.x,o.y-m.y)<5).map(o=>(o.kind||(o.dug?'dug':o.cap?'hole':'CR'))+' '+o.x.toFixed(1)+','+o.y.toFixed(1)).join(' | ')]);if(stuck.length>2)return{stuck}}}}
 T.keys();G.render();return{stuck,holes:G.HOLES.length,balls:G.balls.length}}"""
for lv, seeds in (('yard', (1, 2, 3, 4)), ('snow', (2, 3, 4))):
    for seed in seeds:
        async def satunnaisajo(pg, lv=lv, seed=seed):
            r = await pg.evaluate(RANDOM, [lv == 'snow', seed, 8])
            ok('nan' not in r and not r['stuck'], f'kone jumissa tai rikki: {r}')
        satunnaisajo.__name__ = f'satunnaisajo_{lv}_{seed}'
        TESTS.append((satunnaisajo, lv, True, {}))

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
    await pg.mouse.down(); await pg.wait_for_timeout(1500); await pg.mouse.up(); ok(abs(await pg.evaluate('__game.loader.x') - 17) < .1, 'pitkä painallus ei nollaa')

@test('snow', frozen=False)
async def kuva_palaa_kun_gl_katoaa(pg):
    ok(await pg.evaluate('!!window.__gl'), 'WebGL ei käytössä')
    await pg.evaluate("window.__l=document.getElementById('cv').getContext('webgl').getExtension('WEBGL_lose_context');__l.loseContext()")
    await pg.wait_for_timeout(500); await pg.evaluate('__l.restoreContext()'); await pg.wait_for_timeout(1500)
    # luetaan pikseleitä piirron jälkeen samassa kehyksessä: kuvassa on oltava monta sävyä
    n = await pg.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.drawImage(document.getElementById('cv'),0,0,64,64);const d=g.getImageData(0,0,64,64).data,s=new Set;for(let i=0;i<d.length;i+=4)s.add((d[i]>>4)+','+(d[i+1]>>4)+','+(d[i+2]>>4));r(s.size)}))")
    ok(n > 12, f'kuva jäi tyhjäksi ({n} sävyä)')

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
    def report(name, err):
        nonlocal fails
        print(('OK    ' if not err else 'VIKA  ') + name + (f': {err}' if err else ''), flush=True); fails += bool(err)
    only = sys.argv[1:]
    if not only:
        try: build_matches(); report('build_vastaa_lahteita', None)
        except Exception as e: report('build_vastaa_lahteita', e)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=ARGS)
        for f, level, frozen, kw in TESTS:
            if only and not any(o in f.__name__ for o in only): continue
            errs = []; cx = await b.new_context(viewport={'width': 853, 'height': 664}); pg = await cx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.route(re.compile(r'^https?://'), lambda r: r.abort())
            await pg.add_init_script((FROZEN if frozen else '') + LIB)
            try:
                await pg.goto('file://' + PAGE, wait_until='domcontentloaded')
                await pg.evaluate(f"__game.startLevel('{level}')"); await pg.wait_for_function('__game.started', polling=100)
                await f(pg); ok(not errs, f'JS-virheitä: {errs[:3]}'); report(f.__name__, None)
            except Exception as e: report(f.__name__, str(e).split('\n')[0] + (f' {errs[:2]}' if errs else ''))
            await cx.close()
        await b.close()
    print('KAIKKI KUNNOSSA' if not fails else f'{fails} VIKAA'); sys.exit(1 if fails else 0)
if __name__ == '__main__': asyncio.run(main())
