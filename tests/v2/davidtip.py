# David + peräkärry: nosturi pois käytöstä, välilyönti kippaa kärryä. Kuvat /tmp/t/k*.png
import asyncio, json, os
from playwright.async_api import async_playwright
PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../v2/index.html')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await (await b.new_context(viewport={'width':853,'height':664}, device_scale_factor=2)).new_page()
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        st = "(()=>{const G=__game,D=G.david,R=G.TL.trailer,f=v=>+v.toFixed(2);return JSON.stringify({rr:D.rr,tip:D.tip,cz:f(D.cz),swing:f(D.swing),tilt:f(R.tilt),load:Math.round(R.load),mode:D.mode})})()"
        await pg.goto('file://' + PATH); await pg.wait_for_timeout(500)
        await ev("__game.startLevel('snow')"); await pg.wait_for_timeout(1500); await ev("__game.zoom(1.5)")
        await ev("(()=>{const G=__game,D=G.david,T=G.tractor;T.x=70;T.y=100;D.x=45;D.y=100;D.h=0;D.speed=0;G.setActive(D);G.swapRear(D,'trailer');G.TL.trailer.load=120;})()")
        await pg.wait_for_timeout(800); print('attached', await ev(st))
        await ev("__game.keys.swl=1"); await pg.wait_for_timeout(600); await ev("__game.keys.swl=0"); print('swing key (no move):', await ev(st))
        await ev("__game.actPress(); __game.actRelease()"); await pg.wait_for_timeout(50); print('tap: crane stays', await ev(st))
        await pg.wait_for_timeout(1200); await pg.screenshot(path='/tmp/t/k1.png', clip={'x':100,'y':100,'width':650,'height':450}); print('tipping', await ev(st))
        await pg.wait_for_timeout(1500); await pg.screenshot(path='/tmp/t/k2.png', clip={'x':100,'y':100,'width':650,'height':450}); print('tipped', await ev(st))
        await ev("__game.actPress(); __game.actRelease()"); await pg.wait_for_timeout(2500); print('tap again: down', await ev(st))
        await ev("__game.actPress()"); await pg.wait_for_timeout(1500); await ev("__game.actRelease()"); await pg.wait_for_timeout(200); print('hold: detached; crane works again', await ev(st))
        await ev("__game.actPress(); __game.actRelease()"); await pg.wait_for_timeout(100); print('crane tap', await ev(st))
        print(errs); await b.close()
asyncio.run(main())
