# Konehomma: 2D-piirron suorituskyky S21:llä (lähtötaso ennen WebGL-refaktoria)

Mitattu 2026-12-03, haara `exp/webgl`, versio v2.25-gl0s (piirto vielä Canvas 2D). Laite: Samsung Galaxy S21 (SM-G991B), Chrome, canvas 540×1004 (dpr 3), 60 Hz.
Ajo: `?go=yard|snow&rec=1&auto=1&stop=14&perf=1` + stressiparametrit. Autopilotti ajaa ympyrää, vaihtaa konetta 8 s välein ja murskaa Tietyössä lohkareen 3 s välein. Raakalokit tässä kansiossa (`*.txt`), taulukko: `python3 tests/v2/perfsum.py tests/v2/perf/2d_s21_2026-12-03`.
Vakaa tila = sekunnit ≥ 4 (ensimmäisen sekunnin latauspiikki ~0,5 s jää pois; se on joka ajossa).

## Tulokset
| ajo | fps ka | fps min | upd ka ms | upd max | rnd ka ms | rnd max | p95 max ms | kiviä max | hitaita kehyksiä (>25 ms, t>=4 s) |
|---|---|---|---|---|---|---|---|---|---|
| snow_baseline | 59.9 | 59.9 | 1.2 | 1.6 | 4.0 | 4.6 | 17 | 431 | 0 |
| snow_smoke300 | 35.4 | 32.0 | 1.7 | 2.2 | 10.1 | 11.6 | 50 | 431 | 235 |
| yard_all | 35.9 | 21.3 | 8.0 | 11.5 | 13.6 | 19.3 | 67 | 1431 | 188 |
| yard_baseline | 59.8 | 59.6 | 2.7 | 4.6 | 3.5 | 4.8 | 17 | 802 | 0 |
| yard_smoke300 | 52.1 | 36.9 | 2.9 | 4.4 | 6.6 | 10.1 | 34 | 616 | 92 |
| yard_smoke800 | 40.5 | 31.0 | 3.1 | 3.6 | 11.2 | 13.5 | 50 | 628 | 168 |
| yard_snow3000 | 50.1 | 34.2 | 3.2 | 4.1 | 7.2 | 9.9 | 34 | 624 | 115 |
| yard_stone1500 | 43.1 | 21.3 | 10.3 | 14.0 | 10.8 | 18.6 | 67 | 1931 | 127 |

(upd = pelilogiikka/fysiikka ms, rnd = piirto ms JS-puolella; GPU-aika ei näy näissä, mutta FPS kertoo kokonaisuuden. 16,7 ms = 60 FPS.)

## Stressiparametrit (mitä "kuormat" tarkoittavat)
- `smoke=N`: N pehmeää alpha-savuhiukkasta (pikselidither-sprite, skaalattu 24–140 px, globalAlpha 0,1–0,45), jotka leijuvat ylös. Esikuva tulevalle pehmeälle savulle/pölylle.
- `snow=N`: N lumihiutaletta (1–2 px fillRect alpha 0,8).
- `stone=N`: N ylimääräistä kiveä soraläjän ympärille (oikea fysiikka ja piirto).

## Havainnot
- Nykyinen peli (ei stressiä) pyörii S21:llä 60 FPS:llä molemmilla kentillä: update 1–5 ms, piirto 3,5–5 ms, ~800 kiveä.
- Pehmeä alpha-savu on kallein: 300 hiukkasta Tietyössä pudottaa ~52 FPS:ään (min 37) ja 800 hiukkasta ~40 FPS:ään; Mikkolan talvella 300 savua + 2000 lunta antaa ~35 FPS. Kehykset hyppäävät 33 ms:iin (vsync-portaat 16,7 → 33), eli GPU/rasterointi on ratkaiseva, ei JS.
- 3000 lumihiutaletta: ~50 FPS, +3,7 ms piirtoa.
- 1500 ylimääräistä kiveä: update 10 ms + piirto 11 ms → ~43 FPS (min 21). Tässä puolet on fysiikkaa, jota WebGL ei nopeuta.
- Kaikki yhdessä (600 savua + 2000 lunta + 1000 kiveä): ~36 FPS, min 21.

## Mitä WebGL:llä tavoitellaan
Tavoite: sama tai parempi taso kuin yllä stressiajoissa → esim. 300–800 savuhiukkasta ja 3000 lumihiutaletta 60 FPS:llä. Vertaa uuden version lukuja tähän taulukkoon samalla `perfsum.py`:llä ja samoilla parametreilla (`yard_smoke300`, `yard_smoke800`, `yard_snow3000`, `yard_stone1500`, `yard_all`, `snow_smoke300`).

## GL (exp/webgl, v2.26-gl2), S21, 2026-12-03 (540x1004, dpr 3, 14 s ajot)
Syy aiempaan hitauteen (GL 30 fps / lumi 10 fps): stencil-täytöt flushasivat (lumessa ~187 flushia/kehys, Mali). Korjaus: ei-kuperat monikulmiot korvaleikkauksella, päällekkäiset kuperat (varjot, renkaat) CPU:lla paloiksi -> flushit ~187 -> ~20/kehys.

| ajo | 2D fps | GL avg ms | GL p95 ms | hitaat >20 ms |
|---|---|---|---|---|
| yard baseline | 60 | 17.6 | 16.8 | 10 / 796 |
| snow baseline | 60 | 18.9 | 16.8 | 29 / 741 |
| yard smoke300 | 52 | 17.7 | 16.8 | 7 / 792 |
| yard smoke800 | 40.5 | 17.7 | 16.8 | 5 / 789 |
| yard stone1500 | 43.1 | 17.9 | 16.8 | 19 / 783 |
| yard snow3000 | 50.1 | 17.6 | 16.8 | 6 / 794 |
| yard all (smoke 600, snow 2000, stone 1000) | 35.9 | 17.9 | 16.8 | 18 / 782 |
| snow smoke300 (+snow 2000) | 35.4 | 19.0 | 16.8 | 24 / 738 |

GL pitää 60 fps kaikissa stressitapauksissa. Debug-kytkimet: `?glaa=0` (ei MSAA), `?gldirty=0`; lokirivillä fl/vt/up/st/tx = flushit, verteksit, uploadit, stencil-flushit, tekstuurivaihdot per kehys.

## Uusi lumi (exp/rengaslumi), S21, 2026-12-27 (540x1004, dpr 3, 27 s ajot, `?go=snow&rec=1&auto=4&stop=27`)
`auto=4` ajaa koskemattomassa hangessa samaa reittiä 9 s kerrallaan: linko, levy + linko, mönkijä. Keskiarvo sekunneista 5–27 ilman kohdan vaihtoa (s=10, s=19). flushit = draw-kutsujen erät/kehys.

| versio | fps ka | hitain sekunti | flushit/kehys | hitaat >20 ms |
|---|---|---|---|---|
| v2.72 (vanha lumi) | 58.3 | 44.8 | 21 | 11 / 1447 |
| v2.79 (main) | 58.4 | 50.9 | 38 | 40 / 1398 |
| v2.81 (lumi maalattu renkaiden päälle) | 28.0 | 16.9 | 123 | 547 / 672 |
| v2.82 (renkaat leikataan, 2 ajoa) | 59.7 | 59.7 | 22 | 11 / 1414 ja 10 / 1434 |

v2.82:n hitaat kehykset osuvat vain käynnistykseen ja kohdan vaihtoon (lumen nollaus). Flushit pitää pysyä noin 20–25:ssä.
