# Tiivistää lokiajojen tulokset taulukoksi: python3 tests/v2/perfsum.py <kansio> [...]
# Vakaa tila = sekunnit s>=4 (ensimmäisen sekunnin latauspiikki jää pois). Sarakkeet: fps (keskiarvo), upd/rnd (ms, keskiarvo ja max), p95, kivet (max), hitaat >20 ms vakaassa tilassa.
import sys, os, re
rows = []
for d in sys.argv[1:]:
    for f in sorted(os.listdir(d)):
        if not f.endswith('.txt'): continue
        S = []; tot = ''; spikes = []
        for l in open(f'{d}/{f}'):
            m = re.match(r's=(\d+) fps=([\d.]+) iv=([\d.]+) p95=(\d+) max=(\d+) upd=([\d.]+) rnd=([\d.]+) balls=(\d+)', l)
            if m and int(m.group(1)) >= 4: S.append(tuple(float(x) for x in m.groups()))
            if l.startswith('TOTAL'): tot = l
            if l.startswith('SPIKE'):
                t = float(re.search(r't=([\d.]+)', l).group(1))
                if t >= 4: spikes.append(t)
        if not S: continue
        n = len(S); avg = lambda i: sum(s[i] for s in S) / n
        mx = lambda i: max(s[i] for s in S)
        rows.append((f[:-4], avg(1), min(s[1] for s in S), avg(5), mx(5), avg(6), mx(6), max(s[3] for s in S), mx(7), len(spikes)))
print('| ajo | fps ka | fps min | upd ka ms | upd max | rnd ka ms | rnd max | p95 max ms | kiviä max | hitaita kehyksiä (>25 ms, t>=4 s) |')
print('|---|---|---|---|---|---|---|---|---|---|')
for r in rows: print('| {} | {:.1f} | {:.1f} | {:.1f} | {:.1f} | {:.1f} | {:.1f} | {:.0f} | {:.0f} | {} |'.format(*r))
