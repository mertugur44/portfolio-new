"""Dosenebilir firca dokulari. strokes: uzun dikey vuruslar, dabs: her yone kisa vuruslar."""
import sys
import cv2
import numpy as np
from painter import *

OUT, which = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(7 if which == 'strokes' else 8)
br = bristle_brushes(rng, 20)
N = 1024 if which == 'strokes' else 768
g = noise((N, N), N / 9 if which == 'strokes' else N / 6, rng, 5, wrap=True)
g = (g - g.min()) / (g.max() - g.min())
if which == 'strokes':
    # dikey eksende uzayan leke: her sutun kendi parlakligini tasir
    c = noise((N, N), N / 40, rng, 3, wrap=True)[0]
    c = (c - c.min()) / (c.max() - c.min())
    g = np.clip(g * 0.45 + c[None, :] * 0.55, 0, 1)
    ang = np.full((N, N), np.pi / 2, np.float32)
    passes = [(420, 40, 900, 0.9, 0), (300, 20, 2600, 0.85, 0), (200, 9, 5200, 0.85, 0), (130, 4.5, 6000, 0.8, 0)]
else:
    ang = noise((N, N), N / 4, rng, 2, wrap=True) * 9.0
    passes = [(150, 44, 1600, 0.95, 0), (86, 22, 5200, 0.85, 0), (44, 10, 9000, 0.8, 0)]
ref = np.repeat(np.clip((g - 0.5) * 1.7 + 0.5, 0.02, 0.98)[..., None], 3, 2)
col, acc, h = paint(ref, np.ones((N, N), np.float32), ang, passes, rng, br, jitter=0.16, relief=0.9, wrap=True,
                    start=(ref.astype(np.float32), np.ones((N, N), np.float32)))
v = np.clip(col.mean(2), 0, 1)
v = (v - np.percentile(v, 0.5)) / (np.percentile(v, 99.5) - np.percentile(v, 0.5))
cv2.imwrite(f'{OUT}/{which}.png', (np.clip(v, 0, 1) * 255).astype(np.uint8))
