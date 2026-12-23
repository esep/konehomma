#!/usr/bin/env python3
"""Julkaisun estävät testit: python3 tests/v2/run.py   (paluuarvo 1 = jokin rikki, älä julkaise)
Vaatii Playwrightin ja Chromen. Kaikki testit ajetaan rakennetulle v2/index.html:lle; peliä ohjataan window.__game-kahvan kautta."""
import asyncio, os, re, shutil, subprocess, sys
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
    r = await pg.evaluate("""()=>{const G=__game,Q=G.quad;T.run(1);G.setActive(Q);const x0=Q.x,s0=JSON.stringify([G.exc.state,G.tractor.state,G.david.mode]);G.actPress();G.actRelease();T.keys({up:1});let v=0;for(let i=0;i<8;i++){T.run(.4);v=Math.max(v,Q.speed)}const d=Q.x-x0,hel=Q.helmet;T.keys();T.run(8);G.render();
      return{d,v,hel,off:!Q.helmet,tv:G.tractor.vmax,same:s0===JSON.stringify([G.exc.state,G.tractor.state,G.david.mode]),keys:document.querySelectorAll('.mb[data-s]').length}}""")
    ok(r['v'] > 1.8 * r['tv'] and r['d'] > 9, f'mönkijä on hidas tai jumissa: {r}'); ok(r['hel'] and r['off'] and r['same'] and r['keys'] == 3, f'mönkijän tila väärin: {r}')

RANDOM = """a=>{const [snow,seed,mins]=a,G=__game;T.rnd(seed);const R=Math.random,ms=snow?G.snowMachines:G.machines,stuck=[];let t=0;
 while(t<mins*60){if(R()<.12)G.setActive(ms[R()*ms.length|0]);const u=R()<.7;T.keys({up:u,down:!u,left:R()<.3,right:R()<.3,swl:R()<.15,swr:R()<.15});
  if(R()<.35){G.actPress();T.run(R()<.15?2.4:.13);G.actRelease()}const s=.5+R()*2;T.run(s);t+=s;
  for(const m of ms)if(!isFinite(m.x+m.y+m.h))return{nan:m.kind};
  if(R()<.2){const m=G.active,x=m.x,y=m.y;let mx=0;for(let k=0;k<4&&mx<.4;k++)for(const o of [{up:1},{down:1},{up:1,left:1},{down:1,left:1},{up:1,right:1},{down:1,right:1}]){T.keys(o);for(let i=0;i<90;i++){G.update(1/60);mx=Math.max(mx,Math.hypot(m.x-x,m.y-y))}}if(mx<.4){stuck.push([m.kind,m.x,m.y,m.h,mx,ms.concat(G.CR,G.HOLES.filter(h=>!h.done)).filter(o=>o!==m&&Math.hypot(o.x-m.x,o.y-m.y)<5).map(o=>(o.kind||(o.cap?'hole':'CR'))+' '+o.x.toFixed(1)+','+o.y.toFixed(1)).join(' | ')]);if(stuck.length>2)return{stuck}}}}
 T.keys();G.render();return{stuck,holes:G.HOLES.length,balls:G.balls.length}}"""
for lv, seeds in (('yard', (1, 2, 3, 4)), ('snow', (2, 3, 4, 15))):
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
