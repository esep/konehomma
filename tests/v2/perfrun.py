# Mittausajo headlessinä (toimivuuden tarkistus; FPS-luvut ovat vain suuntaa-antavia, oikea mittaus on puhelimella).
# Käyttö: python3 tests/v2/perfrun.py [yard|snow] [sekunnit] [lisäkysely esim. gl=3]
# Puhelimella (S21): avaa  <osoite>/index.html?go=yard&rec=1&auto=1&stop=30&perf=1   ->  lataa konehomma_run_*.txt  ->  adb pull /sdcard/Download/konehomma_run_*.txt
import asyncio, sys
from playwright.async_api import async_playwright
LV = sys.argv[1] if len(sys.argv) > 1 else 'yard'
SEC = int(sys.argv[2]) if len(sys.argv) > 2 else 8
EXTRA = ('&' + sys.argv[3]) if len(sys.argv) > 3 else ''
PATH = '/home/claude/konehomma/v2/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 853, 'height': 664}, accept_downloads=True)
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: print(m.text) if m.text.startswith('LOGR') and ('TOTAL' in m.text or 'START' in m.text or 'GOERR' in m.text) else None)
        await pg.goto(f'file://{PATH}?go={LV}&rec=1&auto=1&stop={SEC}&perf=1{EXTRA}')
        await pg.wait_for_function('window.__perfDone === true', timeout=(SEC + 30) * 1000)
        await pg.screenshot(path=f'/tmp/perf_{LV}.png')
        log = await pg.evaluate('window.__perfLog')
        print('rows', len(log), 'spikes', sum(1 for l in log if l.startswith('SPIKE')), 'errors', errs)
        print('\n'.join([l for l in log if l.startswith('s=')][:3]))
        await b.close()
asyncio.run(main())
