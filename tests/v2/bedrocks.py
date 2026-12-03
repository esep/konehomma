"""Lavan pohja ei saa piirtyä lavalla olevien kivien päälle. Pudottaa kolme kiveä lavalle ja kuvaa (/tmp/bed_*.png) kahdesta suunnasta.
Aja: python3 tests/v2/bedrocks.py   (ensin sh src/build.sh)"""
import asyncio, os, sys
from playwright.async_api import async_playwright
URL = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '../../v2/index.html'))
DROP = """(h) => { const g = __game, T = g.truck; T.h = h; g.setActive(T);
  const c = Math.cos(T.h), s = Math.sin(T.h);
  for (const [pu, pv] of [[0.8, -0.35], [1.6, 0.3], [2.3, -0.2]]) {
    const lu = -2.0 + pu, x = T.x + lu * c - pv * s, y = T.y + lu * s + pv * c;
    g.rocks.push({ x, y, rad: 0.3, z: 0.95 + 1.2, vx: 0, vy: 0, vz: 0, st: 'fall', s: 0, lt: 1 });
  } }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await (await b.new_context(viewport={'width': 853, 'height': 664}, device_scale_factor=2)).new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(500)
        await pg.evaluate("__game.startLevel('yard')"); await pg.wait_for_timeout(1500)
        for i, h in enumerate([0.6, 2.4, 4.0, 5.5]):
            await pg.evaluate(DROP, h); await pg.wait_for_timeout(3500)
            n = await pg.evaluate("__game.truck.bed.length"); print(i, 'kiviä lavalla', n)
            await pg.screenshot(path=f'/tmp/bed_{i}.png')
        print('sivuvirheet', errs)
        await b.close()
asyncio.run(main())
