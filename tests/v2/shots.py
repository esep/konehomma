# Deterministiset kuvakaappaukset 2D-vs-GL-vertailuun (pikselivertailun "oikea vastaus").
# Käyttö: python3 tests/v2/shots.py <ulos-kansio> [lisäkysely esim. gl=3]   ->  kuvat <kansio>/*.png
# Determinismi: siemennetty Math.random + käsin ajettu rAF (ei oikeaa aikaa). Sama koodi kahdesti = identtiset kuvat.
import asyncio, sys, os
from playwright.async_api import async_playwright
OUT = sys.argv[1]; EXTRA = ('&' + sys.argv[2]) if len(sys.argv) > 2 else ''
PATH = '/home/claude/konehomma/v2/index.html'
os.makedirs(OUT, exist_ok=True)
INIT = """
(() => { let s = 123456789; Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const q = []; let T = 1000; window.requestAnimationFrame = f => { q.push(f); return q.length; };
  window.__tick = n => { for (let i = 0; i < n; i++) { const c = q.splice(0); T += 1000 / 60; for (const f of c) f(T); } };
})();
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await (await b.new_context(viewport={'width': 853, 'height': 664}, device_scale_factor=1)).new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script(INIT)
        async def shot(name, ticks=0):
            if ticks: await pg.evaluate(f'__tick({ticks})')
            await pg.screenshot(path=f'{OUT}/{name}.png')
        await pg.goto(f'file://{PATH}?x=1{EXTRA}'); await pg.wait_for_timeout(300)
        await pg.evaluate('__tick(2)')
        await pg.evaluate("__game.startLevel('yard')"); await pg.wait_for_timeout(100)
        await shot('y0_loader', 30)
        # kuormaaja, kuorma-auto, kaivuri ajossa
        for i, nm in enumerate(['loader', 'truck', 'exc']):
            await pg.evaluate(f"__game.setActive(__game.{nm}); __game.keys.up=1; __game.keys.left=0")
            await shot(f'y{i+1}_{nm}_drive', 45)
            await pg.evaluate("__game.keys.up=0")
        # murskaus: pölyä, kiviä hihnalla
        await pg.evaluate("__game.crushRock()"); await shot('y4_crush_a', 40); await shot('y5_crush_b', 80)
        await pg.evaluate("__game.startLevel && 0")
        # Mikkolan talvi
        await pg.evaluate("document.getElementById('menubtn').click()"); await pg.wait_for_timeout(50)
        await pg.evaluate("__game.startLevel('snow')"); await pg.wait_for_timeout(600)
        await pg.evaluate('__tick(3)')
        await shot('s0_start', 60)
        await pg.evaluate("__game.keys.up=1; __game.keys.left=1"); await shot('s1_drive', 90)
        await pg.evaluate("__game.keys.up=0; __game.keys.left=0; __game.setActive(__game.david)"); await shot('s2_david', 30)
        await pg.evaluate("__game.setActive(__game.tractor)"); await shot('s3_tractor', 30)
        print('shots in', OUT, 'GL:', await pg.evaluate('!!window.__gl'), 'errors', errs)
        await b.close()
asyncio.run(main())
