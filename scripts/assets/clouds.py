"""Boyanmis bulutlar: 5 alfali kume + 1 tam kaplayan bulut duvari. Kullanim: clouds.py <cikis> <index>"""
import sys
import cv2
import numpy as np
from painter import *

OUT, idx = sys.argv[1], int(sys.argv[2])
rng = np.random.default_rng(100 + idx)
brushes = bristle_brushes(rng)
# Palet resimlerden: Dunya'daki krem bulut, alacakaranlik laciverti, sag ustteki altin isik
STOPS = [(0.0, hexc('#28324a')), (0.22, hexc('#4b566d')), (0.42, hexc('#83878f')), (0.6, hexc('#b9ae9c')),
         (0.78, hexc('#e2d3b6')), (0.92, hexc('#f4e7ca')), (1.0, hexc('#fff6e0'))]


def finish(shade, alpha, z, passes, name, opaque=False):
    H, W = alpha.shape
    s = cv2.GaussianBlur(shade, (0, 0), H / 90) * 0.6 + cv2.GaussianBlur(shade, (0, 0), H / 22) * 0.4
    zf = cv2.GaussianBlur(np.where(z < -500, 0, z), (0, 0), H / 60)
    gx, gy = cv2.Sobel(zf, cv2.CV_32F, 1, 0, ksize=5), cv2.Sobel(zf, cv2.CV_32F, 0, 1, ksize=5)
    J = [cv2.GaussianBlur(q, (0, 0), H / 70) for q in (gx * gx, gy * gy, gx * gy)]
    ang = 0.5 * np.arctan2(2 * J[2], J[0] - J[1]) + np.pi / 2
    ang = ang + (noise((H, W), H / 3, rng, 2) - 0.5) * 3.2
    t = np.clip((s - 0.42) * 1.15 + 0.52 + (noise((H, W), H / 3, rng) - 0.5) * 0.42, 0, 1)
    ref = ramp(t, STOPS)
    col, acc, hgt = paint(ref, alpha, ang, passes, rng, brushes, jitter=0.06, relief=0.8)
    if opaque:
        thick = cv2.GaussianBlur(t, (0, 0), H / 60) * 0.45 + noise((H, W), H / 3, rng, 5) * 0.55 + (hgt - 0.35) * 0.10
        thick = (thick - np.percentile(thick, 1)) / (np.percentile(thick, 99) - np.percentile(thick, 1))
        rgb = np.clip(col / np.maximum(acc, 1e-3)[..., None], 0, 1)
        out = np.dstack([rgb[..., ::-1], np.clip(thick, 0, 1)])
    else:
        a = np.clip(acc, 0, 1)
        edge = np.minimum.reduce([np.linspace(0, 1, W)[None, :].repeat(H, 0), np.linspace(1, 0, W)[None, :].repeat(H, 0),
                                  np.linspace(0, 1, H)[:, None].repeat(W, 1), np.linspace(1, 0, H)[:, None].repeat(W, 1)])
        a = a * np.clip(edge / 0.03, 0, 1)
        rgb = np.clip(col / np.maximum(acc, 1e-3)[..., None], 0, 1)
        out = np.dstack([rgb[..., ::-1], a])
    cv2.imwrite(f'{OUT}/{name}.png', (out * 255 + 0.5).astype(np.uint8))


if idx < 5:
    H, W = 768, 1280
    lobes = [(rng.uniform(0.25, 0.75), rng.uniform(0.36, 0.66), rng.uniform(0.14, 0.3), rng.uniform(0.10, 0.2)) for _ in range(5)]

    def env(u, v):
        e = max(np.exp(-(((u - a) / c) ** 2 + ((v - b) / d) ** 2)) for a, b, c, d in lobes)
        m = min(u, 1 - u, v, 1 - v)
        return e * min(1, max(0, (m - 0.10) / 0.12))

    sh, al, z = cloud_field(H, W, rng, 210, env)
    # kenarda tuy gibi dagilan firca izleri
    al2 = np.clip(cv2.GaussianBlur(al, (0, 0), 20) * 1.1, 0, 1)
    finish(sh, al2, z, [(190, 100, 900, 0.14, 0.05), (150, 74, 1400, 0.30, 0.22), (120, 52, 2200, 0.62, 0.45), (78, 32, 3400, 0.75, 0.6), (46, 19, 2600, 0.7, 0.78)], f'cloud{idx}')
else:
    H, W = 1152, 2048
    sh, al, z = cloud_field(H, W, rng, 620, lambda u, v: 0.85)
    al[:] = 1
    finish(sh, al, z, [(300, 140, 1500, 1.0, 0), (200, 86, 2600, 0.8, 0), (130, 52, 4200, 0.75, 0), (80, 32, 4200, 0.7, 0)], 'wall', opaque=True)
