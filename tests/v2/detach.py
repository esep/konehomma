# Irrotus pitämällä välilyöntiä (palkki) ja linko/kärry kumpaan tahansa traktoriin. Kuvat /tmp/t/d*.png
import asyncio, json, sys, os
from playwright.async_api import async_playwright
PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../v2/index.html')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await (await b.new_context(viewport={'width':853,'height':664}, device_scale_factor=2)).new_page()
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        ev = pg.evaluate
        st = "(()=>{const G=__game,T=G.tractor,D=G.david,R=G.TL.trailer,B=G.TL.blower,f=v=>+v.toFixed(2);return JSON.stringify({T:[f(T.x),f(T.y),T.rr],D:[f(D.x),f(D.y),D.rr],R:[R.own===T?'T':R.own===D?'D':null,f(R.x),f(R.y)],B:[B.own===T?'T':B.own===D?'D':null,f(B.x),f(B.y)],bar:+G.AH.bar.toFixed(2),rings:G.ringInfo().map(r=>r.n+':'+(r.ok?'GREEN':'o'))})})()"
        async def shot(n, c=(150,120,560,420)): await pg.screenshot(path=f'/tmp/t/{n}.png', clip={'x':c[0],'y':c[1],'width':c[2],'height':c[3]})
        async def back(until, who='tractor', tmax=80):
            await ev(f"__game.keys.down=1")
            for i in range(tmax):
                await pg.wait_for_timeout(100)
                if any(until in r for r in json.loads(await ev(st))['rings'] if 'GREEN' in r): break
            await ev("__game.keys.down=0"); await pg.wait_for_timeout(500)
        await pg.goto('file://' + PATH); await pg.wait_for_timeout(500)
        await ev("__game.startLevel('snow')"); await pg.wait_for_timeout(2000)
        await ev("__game.zoom(1.5)")
        await ev("(()=>{const T=__game.tractor;T.x=42.41;T.y=83;T.h=Math.PI/2;T.speed=0;})()"); await pg.wait_for_timeout(600)
        print('0 start', await ev(st))
        # 1. napautus: toimii (asento vaihtuu), ei irrota
        s0 = await ev("__game.tractor.state"); await ev("__game.actPress()"); await pg.wait_for_timeout(80); await ev("__game.actRelease()"); await pg.wait_for_timeout(200)
        print('1 tap: state', s0, '->', await ev("__game.tractor.state"), 'rr', await ev("__game.tractor.rr"))
        # 2. pito: palkki täyttyy ja linko irtoaa
        await ev("__game.actPress()")
        await pg.wait_for_timeout(700); print('2 hold 0.7s', await ev(st)); await shot('d1', (0,0,853,664))
        await pg.wait_for_timeout(300); print('2 hold 1.0s', json.loads(await ev(st))['bar'])
        await pg.wait_for_timeout(1100); print('2 hold 2.1s (detached)', await ev(st)); await shot('d2')
        await ev("__game.actRelease()"); await pg.wait_for_timeout(200); print('2 released', await ev(st))
        # 3. aja pois eteen ja takaisin renkaaseen
        await ev("__game.keys.up=1"); await pg.wait_for_timeout(1500); await ev("__game.keys.up=0"); await pg.wait_for_timeout(800); print('3 away', await ev(st)); await shot('d3')
        await ev("__game.keys.down=1")
        for i in range(80):
            await pg.wait_for_timeout(100)
            if 'GREEN' in await ev(st): break
        await ev("__game.keys.down=0"); await pg.wait_for_timeout(500); print('3 at ring', await ev(st)); await shot('d4')
        await ev("__game.actPress()"); await pg.wait_for_timeout(80); await ev("__game.actRelease()"); await pg.wait_for_timeout(500); print('3 reattached', await ev(st))
        # 4. irrota uudestaan, sitten Davidille
        await ev("__game.actPress()"); await pg.wait_for_timeout(2200); await ev("__game.actRelease()"); await pg.wait_for_timeout(300); print('4 detached again', await ev(st))
        # keskeytetty pito (0.6 s) ei irrota
        await ev("__game.tractor.rr || __game.swapRear(__game.tractor,'blower')")
        await ev("__game.actPress()"); await pg.wait_for_timeout(700); await ev("__game.actRelease()"); await pg.wait_for_timeout(200); print('4b aborted hold: rr stays', await ev("__game.tractor.rr"))
        await ev("__game.detachRear(__game.tractor)")
        # 5. David: aja lingon renkaaseen (peruuttaen), kytke, aja, irrota
        await ev("(()=>{const T=__game.tractor;T.x=55;T.y=100;})()")
        await ev("(()=>{const G=__game,B=G.TL.blower,D=G.david;D.h=Math.PI/2;D.x=B.x+0.2;D.y=B.y+4;D.speed=0;G.setActive(D);})()"); await pg.wait_for_timeout(600)
        print('5 David near', await ev(st)); await shot('d5')
        await ev("__game.keys.down=1")
        for i in range(100):
            await pg.wait_for_timeout(100)
            if 'blower:GREEN' in await ev(st): break
        await ev("__game.keys.down=0"); await pg.wait_for_timeout(500); print('5 David at blower ring', await ev(st)); await shot('d6')
        await ev("__game.actPress()"); await pg.wait_for_timeout(80); await ev("__game.actRelease()"); await pg.wait_for_timeout(700); print('5 David attached', await ev(st)); await shot('d7')
        await ev("__game.keys.up=1"); await pg.wait_for_timeout(1800); await ev("__game.keys.up=0"); await pg.wait_for_timeout(300); print('5 David drove', await ev(st)); await shot('d8', (50,60,760,540))
        await ev("__game.actPress()"); await pg.wait_for_timeout(800); print('5 David hold', await ev(st)); await shot('d9', (0,0,853,664))
        await pg.wait_for_timeout(1400); await ev("__game.actRelease()"); await pg.wait_for_timeout(300); print('5 David detached', await ev(st))
        # 6. David + kärry
        await ev("(()=>{const G=__game,R=G.TL.trailer,D=G.david;D.h=Math.PI/2;D.x=R.x;D.y=R.y+8;D.speed=0;})()"); await pg.wait_for_timeout(500)
        await ev("__game.keys.down=1")
        for i in range(100):
            await pg.wait_for_timeout(100)
            if 'trailer:GREEN' in await ev(st): break
        await ev("__game.keys.down=0"); await pg.wait_for_timeout(500); print('6 David at trailer', await ev(st))
        await ev("__game.actPress()"); await pg.wait_for_timeout(80); await ev("__game.actRelease()"); await pg.wait_for_timeout(600)
        await ev("__game.keys.up=1; __game.keys.left=1"); await pg.wait_for_timeout(1500); await ev("__game.keys.up=0; __game.keys.left=0"); await pg.wait_for_timeout(400); print('6 David towing', await ev(st)); await shot('d10', (50,60,760,540))
        print(errs); await b.close()
asyncio.run(main())
