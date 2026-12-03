"""Hirvi (src/pstag.js): ajaa hirven käytöksen ilman piirtoa kolmessa tilanteessa ja kuvaa sen pelissä (/tmp/stag_*.png).
  still: traktori seisoo hallin ovella   far: traktori on kaukana   chase: traktori jahtaa hirveä
Tarkistaa, että hirvi tulee ruutuun, ei kävele rakennusten tai puiden läpi, pysähtyy syömään, poistuu ruudusta ja palaa myöhemmin.
Aja: python3 tests/v2/stag.py   (ensin sh src/build.sh)"""
import asyncio, os, sys
from playwright.async_api import async_playwright

URL = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '../../v2/index.html'))
SIM = """(mode) => {
  const g = __game, S = g.STAG, T = g.tractor; g.STAGPR.length = 0;
  S.st = 'wait'; S.wt = 0; T.x = 33.6; T.y = 84; T.h = 1.57; T.speed = 0;
  let t = 0, minD = 1e9, bad = 0, first = null, graze = 0, visits = 0, vbad = 0, prev = 'wait', maxPrints = 0, was = false;
  for (let i = 0; i < 12000; i++) {
    const dt = 0.05; t += dt;
    if (mode === 'chase' && S.st === 'go' && t > 40) { const dx = S.x - T.x, dy = S.y - T.y, d = Math.hypot(dx, dy) || 1; T.x += dx / d * 3.0 * dt; T.y += dy / d * 3.0 * dt; }
    if (mode === 'far') { T.x = 60; T.y = 100; }
    if (mode === 'chase' && S.st === 'done') { T.x = 33.6; T.y = 84; }   // jahtaaja palaa lähtöpaikalle ennen seuraavaa vierailua
    g.stagStep(dt);
    if (S.st === 'go') {
      if (first === null) first = t;
      if (!g.foxFree(S.x, S.y) && Math.abs(S.x) < 117 && Math.abs(S.y) < 117 && S.x > 2 && S.y > 2) bad++;
      minD = Math.min(minD, Math.hypot(S.x - T.x, S.y - T.y)); maxPrints = Math.max(maxPrints, g.STAGPR.length);
      if (S.pause > 0) graze += dt;
    }
    if (S.st === 'go' && prev !== 'go') visits++;
    prev = S.st;
    if (visits >= 3 && S.st === 'done') return { t, first, bad, minD, maxPrints, graze, visits };
  }
  return { t, first, bad, minD, maxPrints, graze, visits, st: S.st, fail: true };
}"""

async def main():
    fails = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await (await b.new_context(viewport={'width': 853, 'height': 664}, device_scale_factor=2)).new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(500)
        await pg.evaluate("__game.startLevel('snow')"); await pg.wait_for_timeout(1500)
        for mode in ['still', 'far', 'chase']:
            await pg.evaluate("(()=>{const T=__game.tractor;T.x=33.6;T.y=84;T.h=1.57;T.speed=0})()"); await pg.wait_for_timeout(2500)   # kamera seuraa traktoria
            r = await pg.evaluate(SIM, mode); print(mode, r)
            if r.get('fail'): fails.append(mode + ': hirvi ei tehnyt 3 vierailua (tila %s)' % r.get('st'))
            if r['bad']: fails.append(mode + ': hirvi oli esteen sisällä %d askelta' % r['bad'])
            if r['first'] is None: fails.append(mode + ': hirvi ei ilmestynyt')
            if r['minD'] < 3.5: fails.append(mode + ': kone pääsi hirven päälle (%.1f)' % r['minD'])
            if mode != 'chase' and r['graze'] < 4: fails.append(mode + ': hirvi ei syönyt (%.1f s)' % r['graze'])
        # kuvat oikeassa ajassa: hirvi tulee ruutuun
        await pg.evaluate("(()=>{const g=__game,T=g.tractor,S=g.STAG;g.FOX.st='done';T.x=33.6;T.y=84;T.h=1.57;T.speed=0;S.st='wait';S.wt=29.9;g.STAGPR.length=0})()")
        for i, w in enumerate([6000, 5000, 7000, 7000]):
            await pg.wait_for_timeout(w); await pg.screenshot(path=f'/tmp/stag_{i}.png')
            print(i, await pg.evaluate("(()=>{const s=__game.STAG;return [s.st,+s.x.toFixed(1),+s.y.toFixed(1),s.mv>0.05,s.pause>0|0,__game.STAGPR.length]})()"))
        if errs: fails.append('sivuvirheet: ' + '; '.join(errs))
        await b.close()
    print('VIRHEET:' if fails else 'OK', *fails, sep='\n')
    sys.exit(1 if fails else 0)
asyncio.run(main())
