"""gorseller/ -> public/film. Asil dosyalara dokunmaz. Kullanim: build.py <ham-firca-klasoru> [is]"""
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np
from PIL import Image

RAW = sys.argv[1]
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC, OUT = os.path.join(ROOT, 'gorseller'), os.path.join(ROOT, 'public', 'film')
os.makedirs(OUT, exist_ok=True)
W, H = 2688, 1512
K = W / 2576  # olcumler 2576 genislikli onizlemede alindi
load = lambda n: cv2.imread(os.path.join(SRC, n))


def guided(I, p, r, eps):
    I = I.astype(np.float32) / 255
    b = lambda x: cv2.blur(x, (r, r))
    mI, mp = b(I), b(p)
    a = (b(I * p) - mI * mp) / (b(I * I) - mI * mI + eps)
    return np.clip(b(a) * I + b(mp - a * mI), 0, 1)


def poly(pts, w=W, h=H):
    m = np.zeros((h, w), np.uint8)
    cv2.fillPoly(m, [np.int32(np.array(pts) * K)], 255)
    return m


def cut(img, pts, grow=26):
    """Elle cizilen kabaca sinir + GrabCut."""
    s = 4
    small = cv2.resize(img, (W // s, H // s), interpolation=cv2.INTER_AREA)
    m = cv2.resize(poly(pts), (W // s, H // s))
    k = lambda n: np.ones((n // s * 2 + 1,) * 2, np.uint8)
    g = np.full(m.shape, cv2.GC_BGD, np.uint8)
    g[cv2.dilate(m, k(grow)) > 0] = cv2.GC_PR_BGD
    g[m > 127] = cv2.GC_PR_FGD
    g[cv2.erode(m, k(grow * 2)) > 0] = cv2.GC_FGD
    cv2.grabCut(small, g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
    r = np.where((g == 1) | (g == 3), 255, 0).astype(np.uint8)
    r = cv2.morphologyEx(r, cv2.MORPH_OPEN, np.ones((5, 5)))
    r = cv2.morphologyEx(r, cv2.MORPH_CLOSE, np.ones((9, 9)))
    r = cv2.max(r, cv2.erode(m, k(8)))  # GrabCut'in yuttugu sac ve kagit uclari geri gelsin
    # derinlik siniri nesnenin biraz disinda dursun: esneme zemine dussun, kenara degil
    r = cv2.dilate(r, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    return cv2.resize(r, (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255


def save(arr, name, size=None, q=82, exact=False, aq=92):
    im = arr if size is None else cv2.resize(arr, size, interpolation=cv2.INTER_AREA)
    if im.ndim == 2:
        pil = Image.fromarray(im)
    elif im.shape[2] == 4:
        pil = Image.fromarray(cv2.cvtColor(im, cv2.COLOR_BGRA2RGBA))
    else:
        pil = Image.fromarray(cv2.cvtColor(im, cv2.COLOR_BGR2RGB))
    pil.save(os.path.join(OUT, name + '.webp'), quality=q, method=5, alpha_quality=aq, exact=exact)


def save_depth(d, name):
    d = cv2.resize(np.clip(d, 0, 1), (512, 288), interpolation=cv2.INTER_AREA)
    d = cv2.GaussianBlur(d, (0, 0), 1.6)
    save((d * 255).astype(np.uint8), name, q=92)


def tiers(img, name, crop=None, q=82, sh=1512, lw=2688):
    """l: genis ekran, m: dizustu, s: telefon kesiti."""
    h, w = img.shape[:2]
    save(img, f'{name}-l', (lw, round(lw * h / w)), q + 6)
    save(img, f'{name}-m', (1920, round(1920 * h / w)), q + 4)
    x0, x1 = crop or (0, 1)
    c = img[:, int(x0 * w):int(x1 * w)]
    save(c, f'{name}-s', (round(c.shape[1] * sh / h), sh), q - 4)


yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
xx /= W
yy /= H


def job_earth():
    tiers(load('1-dunya.jpeg'), 'earth', (0.27, 1.0), 80)


def job_frame():
    f = load('2-cerceve.jpeg').astype(np.float32)
    # zemin: nötr ve parlak gri. altin her zaman doygun ya da koyu.
    sat = f.max(2) - f.min(2)
    lum = f.mean(2)
    bg = ((sat < 16) & (lum > 172)).astype(np.uint8)
    n, lab = cv2.connectedComponents(bg, connectivity=4)
    keep = np.zeros(n, bool)
    for y, x in [(1, 1), (1, W - 2), (H - 2, 1), (H - 2, W - 2), (H // 2, 1), (H // 2, W - 2), (1, W // 2), (H - 2, W // 2), (H // 2, W // 2)]:
        keep[lab[y, x]] = True
    keep[0] = False
    m = keep[lab].astype(np.uint8)
    # disaridaki yumusak golge de zemine ait
    m[:14] = m[-14:] = 1
    m[:, :14] = m[:, -14:] = 1
    solid = 1 - cv2.dilate(m, np.ones((5, 5), np.uint8))
    solid = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    a = cv2.GaussianBlur(solid.astype(np.float32), (0, 0), 1.1)
    a = np.clip((a - 0.25) / 0.6, 0, 1)
    # kenar pikselinin rengini iceriden al: gri sacak kalmasin
    core = cv2.erode(solid, np.ones((7, 7), np.uint8)).astype(np.float32)
    num = cv2.GaussianBlur(f * core[..., None], (0, 0), 4)
    den = cv2.GaussianBlur(core, (0, 0), 4)
    inner = num / np.maximum(den, 1e-3)[..., None]
    fc = np.where((core < 0.5)[..., None] & (den > 0.02)[..., None], np.minimum(f, inner * 1.05), f)
    fc[a <= 0] = 0
    out = np.dstack([np.clip(fc, 0, 255), a * 255]).astype(np.uint8)
    ys, xs = np.where(m[H // 4:3 * H // 4, W // 4:3 * W // 4] == 1)
    row, colm = np.where(m[H // 2] == 0)[0], np.where(m[:, W // 2] == 0)[0]
    gapx = np.where(np.diff(row) > 500)[0][0]
    gapy = np.where(np.diff(colm) > 400)[0][0]
    print('opening', row[gapx] / W, row[gapx + 1] / W, colm[gapy] / H, colm[gapy + 1] / H)
    save(out, 'frame-l', (2560, 1440), 82)
    save(out, 'frame-m', (1920, 1080), 82)
    save(out, 'frame-s', (1600, 900), 80)


def job_newton():
    a, b = load('3-newton-okuyor.jpeg'), load('4-newton-fikir.jpeg')
    tiers(a, 'newton', (0.06, 0.80), 80)
    # Fikir ani: 4. resmin basi. Kalan yer iki resimde ayni; doku titremesin diye yalniz bas degisir.
    d = cv2.GaussianBlur(np.abs(a.astype(np.float32) - b).mean(2), (0, 0), 9)
    reg = poly([(800, 640), (790, 520), (850, 400), (900, 320), (1000, 300), (1130, 330), (1160, 480), (1120, 640), (1060, 670), (960, 665)])
    m = ((d > 9) & (reg > 0)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((61, 61), np.uint8))
    m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
    m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 8)
    ys, xs = np.where(m > 0.004)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    p = np.dstack([b, (np.clip(m * 1.1, 0, 1) * 255)]).astype(np.uint8)[y0:y1, x0:x1]
    save(p, 'head', q=86, exact=True)
    print('head', x0 / W, y0 / H, (x1 - x0) / W, (y1 - y0) / H, p.shape)
    # elmanin arkasindan ciktigi yaprak obegi
    X0, Y0, X1, Y1 = 900, 40, 1180, 320
    c = a[Y0:Y1, X0:X1].astype(np.float32)
    leaf = np.clip((c[..., 2] + c[..., 1] * 0.5 - c[..., 0] * 1.38 + 3) / 9, 0, 1)
    leaf = cv2.GaussianBlur(cv2.morphologyEx(leaf, cv2.MORPH_CLOSE, np.ones((5, 5))), (0, 0), 0.9)
    # yalniz elmanin onundeki yapraklar; kesitin kenari hic gorunmesin
    ly, lx = np.mgrid[Y0:Y1, X0:X1].astype(np.float32)
    leaf *= np.clip((86 - np.abs(lx - 1038)) / 22, 0, 1) * np.clip((ly - 118) / 22, 0, 1)
    save(np.dstack([c, leaf * 255]).astype(np.uint8), 'leaf', q=88, exact=True)
    print('leaf', X0 / W, Y0 / H, (X1 - X0) / W, (Y1 - Y0) / H)
    man = cut(a, [(905, 345), (985, 335), (1070, 360), (1112, 430), (1105, 560), (1060, 640), (1130, 690), (1210, 790), (1300, 765), (1400, 730), (1440, 700), (1510, 722),
                  (1440, 830), (1510, 870), (1560, 980), (1720, 1160), (1890, 1235), (1880, 1270), (1760, 1290), (1770, 1360), (1680, 1370), (1560, 1310),
                  (1290, 1130), (1240, 1190), (1000, 1200), (900, 1230), (830, 1330), (610, 1210), (690, 1000), (720, 700), (760, 640), (830, 600), (840, 450)])
    tree = cut(a, [(0, 100), (330, 270), (560, 0), (1200, 0), (1130, 90), (900, 160), (740, 300), (710, 480), (770, 640), (720, 1000), (600, 1290), (380, 1400),
                   (170, 1290), (330, 1050), (430, 900), (420, 700), (340, 430), (0, 260)])
    bough = poly([(1130, 60), (1360, 110), (1600, 200), (1900, 100), (2280, 180), (2260, 240), (2080, 300), (2170, 420), (2030, 560), (1880, 580), (1560, 420), (1350, 200)]).astype(np.float32) / 255
    # yapraklar ve dallardaki elmalar bagli olduklari agacla birlikte hareket etsin
    crown = poly([(0, 0), (900, 0), (900, 110), (720, 230), (560, 260), (300, 270), (330, 480), (290, 600), (0, 640)]).astype(np.float32) / 255
    tree = np.maximum(tree, cv2.GaussianBlur(crown, (0, 0), 18))
    ground = np.clip((yy - 0.66) / 0.34, 0, 1)
    d = 0.02 + 0.12 * np.clip((yy - 0.6) / 0.1, 0, 1)
    d = np.maximum(d, ground * 0.95 * np.clip((yy - 0.70 - 0.12 * np.clip((xx - 0.55) / 0.4, 0, 1)) / 0.06, 0, 1))
    d = np.maximum(d, cv2.GaussianBlur(cv2.dilate(bough, np.ones((131, 131), np.uint8)), (0, 0), 40) * 0.42)
    d = d * (1 - tree) + np.maximum(0.42, ground * 0.9) * tree
    d = d * (1 - man) + np.maximum(0.60, ground * 0.95) * man
    # yaprak obegi, elmanin dusus yolu ve bas ayni derinlikte: ustteki yaprak kesiti kaymasin
    bump = np.exp(-(((xx - 0.387) / 0.052) ** 6 + ((yy - 0.14) / 0.135) ** 6))
    d = d * (1 - bump) + 0.60 * bump
    save_depth(d, 'newton-depth')


def job_apple():
    e = load('5-elma.jpeg').astype(np.float32)
    n = e.shape[0]
    bgc = np.array([203, 203, 203], np.float32)
    dist = np.abs(e - bgc).max(2)
    sat = e.max(2) - e.min(2)
    m = ((dist > 40) | (sat > 24)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    k, lab, st, _ = cv2.connectedComponentsWithStats(m)
    m = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
    inv = cv2.copyMakeBorder(1 - m, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=1)
    _, lab = cv2.connectedComponents(inv)
    m = (lab[1:-1, 1:-1] != lab[0, 0]).astype(np.uint8)
    body = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (161, 161)))
    stem = m & (1 - cv2.dilate(body, np.ones((3, 3), np.uint8)))
    stem = cv2.erode(stem | (body & (np.mgrid[0:n, 0:n][0] < 520).astype(np.uint8)), np.ones((5, 5), np.uint8))
    # govdenin kenari: gri zeminle karisan 9 piksel atilir, kontur yumusatilir
    bs = cv2.GaussianBlur(body.astype(np.float32), (0, 0), 7) > 0.5
    bd = cv2.distanceTransform(bs.astype(np.uint8), cv2.DIST_L2, 5)
    al = np.maximum(np.clip((bd - 9) / 2.2, 0, 1), cv2.GaussianBlur(stem.astype(np.float32), (0, 0), 0.9) * (bd < 40))
    # kabuga yansiyan gri zemini kirmizi golgeye cevir (yalniz kenar kusagi)
    rim = np.clip(1 - (bd - 9) / 190, 0, 1) ** 1.2 * (bd > 0)
    L = (e * [0.114, 0.587, 0.299]).sum(2)
    greyness = np.clip(1 - (sat - 20) / 95, 0, 1)
    warm = np.dstack([L * 0.30 + 4, L * 0.24 + 2, L * 0.92 + 14]) * 0.62
    w = np.clip(rim * (0.35 + 0.9 * greyness), 0, 1)[..., None]
    c = e * (1 - w) + warm * w
    c *= (1 - 0.38 * np.clip(1 - (bd - 9) / 70, 0, 1) * (bd > 0))[..., None]
    c[al <= 0] = 0
    X0, Y0, S = 244, 240, 1560  # kare kesit
    out = np.dstack([np.clip(c, 0, 255), al * 255]).astype(np.uint8)[Y0:Y0 + S, X0:X0 + S + 0]
    print('apple rect', X0 / n, Y0 / n, S / n, 'highlight', (0.64 * n - X0) / S, (0.41 * n - Y0) / S)
    ys, xs = np.where(out[..., 3] > 128)
    print('apple bbox', xs.min() / S, xs.max() / S, ys.min() / S, ys.max() / S)
    save(out, 'apple-l', q=88)
    save(out, 'apple-m', (1100, 1100), 84)
    save(out, 'apple-s', (900, 900), 84)


def job_workshop():
    a = load('6-atolye.jpeg')
    tiers(a, 'workshop', (0.16, 1.0), 80)
    man = cut(a, [(870, 250), (930, 180), (1010, 155), (1100, 175), (1165, 260), (1182, 420), (1175, 520), (1190, 580), (1220, 640), (1420, 620), (1460, 690), (1430, 790), (1420, 930),
                  (1340, 990), (1240, 960), (1290, 1449), (640, 1449), (700, 1050), (660, 940), (680, 680), (720, 570), (810, 500), (840, 380)])
    hands = poly([(1000, 780), (1100, 680), (1130, 630), (1400, 615), (1460, 670), (1440, 800), (1400, 930), (1300, 860), (1180, 760), (1060, 930), (960, 940)]).astype(np.float32) / 255
    table = poly([(0, 1010), (330, 1000), (720, 1020), (1240, 1025), (1420, 1060), (1600, 1130), (1590, 1200), (1520, 1449), (0, 1449)]).astype(np.float32) / 255
    d = 0.10 + 0.10 * np.clip((0.2 - xx) / 0.2, 0, 1) + 0.16 * np.clip((xx - 0.72) / 0.28, 0, 1)
    d = np.maximum(d, np.clip((yy - 0.8) / 0.2, 0, 1) * 0.6)
    scope = poly([(200, 880), (520, 670), (590, 720), (470, 850), (500, 1100), (300, 1130), (350, 900)]).astype(np.float32) / 255
    d = np.maximum(d, cv2.GaussianBlur(scope, (0, 0), 8) * 0.5)
    d = np.maximum(d, cv2.GaussianBlur(table, (0, 0), 10) * (0.35 + 0.6 * np.clip((yy - 0.7) / 0.3, 0, 1)))
    d = d * (1 - man) + man * 0.6
    d = np.maximum(d, cv2.GaussianBlur(hands, (0, 0), 30) * 0.8)
    save_depth(d, 'workshop-depth')


def job_room():
    a = load('7-tuval.jpeg')
    tiers(a, 'room', (0.0, 1.0), 80, sh=1080)
    easel = poly([(664, 357), (1062, 357), (1062, 232), (1092, 232), (1092, 298), (1250, 298), (1262, 80), (1310, 80), (1325, 298), (1480, 298), (1482, 232), (1512, 232), (1512, 357),
                  (1914, 357), (1914, 973), (1537, 973), (1537, 1075), (1545, 1395), (1035, 1395), (1037, 973), (664, 973)]).astype(np.float32) / 255
    table = poly([(0, 1160), (560, 1140), (740, 1150), (1000, 1320), (985, 1449), (0, 1449)]).astype(np.float32) / 255
    pots = poly([(290, 1240), (280, 1140), (335, 985), (545, 985), (585, 1130), (560, 1300), (290, 1300)]).astype(np.float32) / 255
    d = 0.16 + 0.26 * np.clip((xx - 0.76) / 0.24, 0, 1) + 0.10 * np.clip((0.2 - xx) / 0.2, 0, 1)
    d = np.maximum(d, np.clip((yy - 0.74) / 0.26, 0, 1) * 0.62)
    d = np.maximum(d, np.clip((0.12 - yy) / 0.12, 0, 1) * 0.35)
    # sinir duvara dussun ki tuvalin kenari dumduz kalsin
    e = cv2.GaussianBlur(cv2.dilate(easel, np.ones((49, 49), np.uint8)), (0, 0), 5)
    d = d * (1 - e) + e * 0.5
    near = cv2.dilate(np.maximum(table, pots), np.ones((41, 41), np.uint8))
    near = cv2.GaussianBlur(near, (0, 0), 14)
    d = d * (1 - near) + near * 0.66
    save_depth(d, 'room-depth')


def job_clouds():
    for i in range(5):
        c = cv2.imread(f'{RAW}/cloud{i}.png', -1)
        save(c, f'cloud{i}', (1152, 691), 78)
        save(c, f'cloud{i}-s', (768, 461), 76)
    w = cv2.imread(f'{RAW}/wall.png', -1)
    save(w, 'wall', (1920, 1080), 62, exact=True, aq=40)
    save(w, 'wall-s', (1280, 720), 60, exact=True, aq=40)
    save(cv2.imread(f'{RAW}/strokes.png', 0), 'strokes', q=66)
    save(cv2.imread(f'{RAW}/dabs.png', 0), 'dabs', (512, 512), 86)


def job_placeholders():
    import base64
    import io
    out = {}
    for n in ['earth', 'newton', 'workshop', 'room', 'wall', 'cloud0', 'apple', 'frame']:
        p = os.path.join(OUT, n + ('-l' if n not in ('wall', 'cloud0') else '') + '.webp')
        im = Image.open(p)
        im.thumbnail((112, 112))
        b = io.BytesIO()
        im.save(b, 'WEBP', quality=45, method=6)
        out[n] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
    with open(os.path.join(ROOT, 'lib', 'film', 'placeholders.ts'), 'w', encoding='utf8') as f:
        f.write('// scripts/assets/build.py uretir. Asil gorsel inene kadar gosterilen minik kopyalar.\n')
        f.write('export const PLACEHOLDERS: Record<string, string> = ' + json.dumps(out, indent=2) + ';\n')


jobs = {k[4:]: v for k, v in globals().items() if k.startswith('job_')}
pick = sys.argv[2:] or list(jobs)
for k in pick:
    jobs[k]()
