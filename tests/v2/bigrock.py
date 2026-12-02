# isot kivet lavalle + kaivurin rengas vihreä aukon / murskaimen päällä
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await (await b.new_context(viewport={'width':853,'height':664}, device_scale_factor=2)).new_page()
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file:///home/claude/konehomma/v2/index.html'); await pg.wait_for_timeout(500)
        await pg.evaluate("__game.startLevel('yard')"); await pg.wait_for_timeout(1500)
        # 1) kolme isoa kiveä pudotetaan lavan päälle
        print(await pg.evaluate("""()=>{const G=__game,T=G.truck;T.speed=0;
          const c=Math.cos(T.h),s=Math.sin(T.h);
          for(let i=0;i<4;i++){const r=G.rocks[i];const u=-2.0+0.6+i*0.6,v=(i%2?0.3:-0.3);
            r.x=T.x+u*c-v*s;r.y=T.y+u*s+v*c;r.z=3+i*0.9;r.st='fall';r.vx=r.vy=r.vz=0;}
          return 'ok'}"""))
        await pg.wait_for_timeout(3500)
        print(await pg.evaluate("({bed:__game.truck.bed.filter(o=>o.rad).length, st:__game.rocks.slice(0,4).map(r=>r.st)})"))
        await pg.evaluate("__game.setActive(__game.truck)"); await pg.wait_for_timeout(2500)
        print(await pg.evaluate("[__game.truck.x,__game.truck.y]"))
        await pg.screenshot(path='/tmp/t/bed_rocks.png')
        # kippaus: kivet valuvat ulos
        await pg.evaluate("__game.action()"); await pg.wait_for_timeout(1200)
        await pg.screenshot(path='/tmp/t/bed_tip0.png'); await pg.wait_for_timeout(3800)
        print(await pg.evaluate("({bed:__game.truck.bed.length, st:__game.rocks.slice(0,4).map(r=>r.st)})"))
        await pg.screenshot(path='/tmp/t/bed_tip.png')
        await pg.evaluate("__game.action()"); await pg.wait_for_timeout(3000)
        # 2) rengas: kaivuri kauha ylhäällä, kuormattuna; pudotuskohta kohdistetaan maahan / kuoppaan / murskaimeen
        async def ring(tag, target):
            r = await pg.evaluate("""(t)=>{const G=__game,e=G.exc;G.setActive(e);
              e.h=0;e.swing=0;e.speed=0;e.x=0;e.y=0;e.slots[0]=G.balls.find(b=>b.st==='rest');e.state=3;e.j=[0.9,-1.2,-2.9];
              const g=G.excGeo(Object.assign({},e,{j:G.EXP[4].slice()})),dp=g.loc(0.3,0.2,0);
              e.x=t[0]-dp[0];e.y=t[1]-dp[1];e.slots[0]=G.balls.find(b=>b.st==='rest');return [e.x,e.y]}""", target)
            await pg.wait_for_timeout(1500); await pg.screenshot(path=f'/tmp/t/ring_{tag}.png')
        H = await pg.evaluate("__game.HOLES.filter(h=>!h.road).map(h=>[h.x,h.y])")
        RH = await pg.evaluate("__game.ROADHOLES.map(h=>[h.x,h.y])")
        CR = await pg.evaluate("(()=>{const CR=__game.CR,c=Math.cos(CR.h),s=Math.sin(CR.h);return [CR.x-2.0*c,CR.y-2.0*s]})()")
        print(H, RH, CR)
        await ring('maa',[H[0][0]+3,H[0][1]+3])
        await ring('kuoppa',H[0])
        await ring('tie',RH[0])
        await ring('murskain',CR)
        print('errs', errs); await b.close()
asyncio.run(main())
