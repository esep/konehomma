# Vertaa kahta kuvakansiota: python3 tests/v2/shotdiff.py A B [kynnys=0]
# Tulostaa jokaisesta kuvasta eroavien pikselien määrän ja suurimman värieron; kirjoittaa B/diff_*.png (eroavat pikselit punaisella).
import sys, os
import numpy as np
from PIL import Image
A, B = sys.argv[1], sys.argv[2]; TH = int(sys.argv[3]) if len(sys.argv) > 3 else 0
bad = 0
for f in sorted(os.listdir(A)):
    if not f.endswith('.png') or f.startswith('diff_'): continue
    if not os.path.exists(f'{B}/{f}'): print(f, 'PUUTTUU'); bad += 1; continue
    a = np.asarray(Image.open(f'{A}/{f}').convert('RGB')).astype(int); b = np.asarray(Image.open(f'{B}/{f}').convert('RGB')).astype(int)
    if a.shape != b.shape: print(f, 'KOKO ERI', a.shape, b.shape); bad += 1; continue
    d = np.abs(a - b).max(axis=2); n = int((d > TH).sum())
    print(f'{f:22s} eroavia pikseleitä {n:7d} ({100*n/d.size:.2f} %)  max {int(d.max())}')
    if n:
        bad += 1; o = (b.copy()).astype(np.uint8); o[d > TH] = [255, 0, 255]; Image.fromarray(o).save(f'{B}/diff_{f}')
print('EROJA' if bad else 'IDENTTISET')
