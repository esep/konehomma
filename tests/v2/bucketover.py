# Kauha ylhäällä pääsee Davidin vetämän kärryn päälle ja tiputtaa lunta. Kuvat /tmp/t/b*.png
import asyncio, json, os
from playwright.async_api import async_playwright
PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../v2/index.html')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await (await b.new_context(viewport={'width':853,'height':664}, device_scale_factor=2)).new_page()
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        st = "(()=>{const G=__game,T=G.tractor,R=G.TL.trailer,f=v=>+v.toFixed(2);return JSON.stringify({T:[f(T.x),f(T.y)],R:[f(R.x),f(R.y)],bl:f(T.bl),bb:f(T.bb),load:Math.round(T.load),trl:Math.round(R.load)})})()"
        await pg.goto('file://' + PATH); await pg.wait_for_timeout(500)
        await ev("__game.startLevel('snow')"); await pg.wait_for_timeout(1500); await ev("__game.zoom(1.5)")
        # David vetää kärryä, traktorilla kauha
        await ev("(()=>{const G=__game,D=G.david,T=G.tractor;D.x=45;D.y=100;D.h=0;D.speed=0;G.setActive(D);G.swapRear(D,'trailer');T.x=40.7;T.y=88;T.h=Math.PI/2;T.speed=0;G.setActive(T);})()")
        await ev("(()=>{const T=__game.tractor;T.rr&&__game.detachRear(T);})()"); await pg.wait_for_timeout(500)
        await ev("__game.swapFront && 0"); 
        # kauha: vaihda renkaalla -> pakota
        await ev("(()=>{const G=__game,T=G.tractor,K=G.TL;T.fr='bucket';K.bucket.on=true;K.plate.on=false;T.load=40;T.state=1;})()")
        await pg.wait_for_timeout(1500); print('bucket up', await ev(st))
        await ev("__game.keys.up=1")
        for i in range(120):
            await pg.wait_for_timeout(100)
            if json.loads(await ev(st))['T'][1] > 97.2: break
        await ev("__game.keys.up=0"); await pg.wait_for_timeout(300); print('drove', await ev(st)); await pg.screenshot(path='/tmp/t/b1.png', clip={'x':100,'y':100,'width':650,'height':450})
        await ev("__game.actPress(); __game.actRelease()"); await pg.wait_for_timeout(2500); print('dumped', await ev(st)); await pg.screenshot(path='/tmp/t/b2.png', clip={'x':100,'y':100,'width':650,'height':450})
        print(errs); await b.close()
asyncio.run(main())
