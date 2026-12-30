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



def poly(pts, w=W, h=H, k=K):
    m = np.zeros((h, w), np.uint8)
    cv2.fillPoly(m, [np.int32(np.array(pts) * k)], 255)
    return m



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


def tiers(img, name, crop=None, q=82, sh=1512, lw=2688, mw=1920):
    """l: genis ekran, m: dizustu, s: telefon kesiti."""
    h, w = img.shape[:2]
    save(img, f'{name}-l', (lw, round(lw * h / w)), q + 6)
    save(img, f'{name}-m', (mw, round(mw * h / w)), q + 4)
    x0, x1 = crop or (0, 1)
    c = img[:, int(x0 * w):int(x1 * w)]
    save(c, f'{name}-s', (round(c.shape[1] * sh / h), sh), q - 4)


yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
xx /= W
yy /= H


def job_earth():
    tiers(load('1-dunya.jpeg'), 'earth', (0.27, 1.0), 80)


def job_frame():
    """Ince cerceve resmin kenarina kadar gelir; yalniz ici bosaltilir. Kose ve kenarlar ekranda ayri ayri oturtulur."""
    f = load('2-cerceve-ince.jpeg').astype(np.float32)
    m = (f.max(2) - f.min(2) < 18) & (f.mean(2) > 185)
    row, colm = np.where(m[H // 2])[0], np.where(m[:, W // 2])[0]
    x0, x1, y0, y1 = row.min(), row.max() + 1, colm.min(), colm.max() + 1
    print('opening', x0 / W, x1 / W, y0 / H, y1 / H)
    a = np.ones((H, W), np.float32)
    # gri zeminle karisan 4 piksel de atilir
    a[y0 - 4:y1 + 4, x0 - 4:x1 + 4] = 0
    a = cv2.GaussianBlur(a, (0, 0), 0.8)
    hole = cv2.erode((a < 0.02).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    f[hole] = 0
    # yari saydam pikselin rengi altindan gelsin
    solid = (a > 0.99).astype(np.float32)
    num, den = cv2.GaussianBlur(f * solid[..., None], (0, 0), 3), cv2.GaussianBlur(solid, (0, 0), 3)
    f = np.where((solid < 0.5)[..., None] & (den > 0.01)[..., None], num / np.maximum(den, 1e-3)[..., None], f)
    out = np.dstack([np.clip(f, 0, 255), a * 255]).astype(np.uint8)
    save(out, 'frame-l', q=84)
    save(out, 'frame-m', (1920, 1080), 84)
    save(out, 'frame-s', (1600, 900), 82)


def job_newton():
    a, b = load('3-newton-uzak.jpeg'), load('4-newton-dank.jpeg')
    # Dusecek elma boyali agactan alinir; yerini cevresindeki yapraklar doldurur.
    ax, ay, r = 895, 569, 21
    hole = np.zeros((H, W), np.uint8)
    cv2.circle(hole, (ax, ay), r, 255, -1)
    c = cv2.inpaint(a, hole, 7, cv2.INPAINT_TELEA)
    src = a[ay - 110 - r - 8:ay - 110 + r + 8, ax - 70 - r - 8:ax - 70 + r + 8]
    mk = np.zeros(src.shape[:2], np.uint8)
    cv2.circle(mk, (r + 8, r + 8), r, 255, -1)
    c = cv2.seamlessClone(src, c, mk, (ax, ay), cv2.MIXED_CLONE)
    print('elma', ax / W, ay / H)
    tiers(c, 'newton', (0.0, 0.86), 80, mw=2304)
    # Carpma ani: 4. resimdeki Newton'un tamami. Zemin 3. resimden kalir ki doku titremesin.
    o = np.array([(110, 330), (150, 300), (290, 310), (340, 360), (385, 420), (380, 480), (320, 520), (330, 540), (400, 510), (465, 520), (470, 565), (435, 590),
                  (470, 660), (540, 710), (630, 755), (625, 800), (580, 805), (565, 838), (470, 830), (390, 770), (330, 715), (200, 750), (140, 822), (20, 750),
                  (85, 660), (85, 500), (105, 450), (105, 400)], np.float32) + (660, 560)
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.int32(o)], 255)
    m = cv2.GaussianBlur(cv2.dilate(m, np.ones((9, 9), np.uint8)).astype(np.float32) / 255, (0, 0), 7)
    ys, xs = np.where(m > 0.004)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    p = np.dstack([b, np.clip(m * 1.04, 0, 1) * 255]).astype(np.uint8)[y0:y1, x0:x1]
    save(p, 'idea', q=86, exact=True)
    print('idea', x0 / W, y0 / H, (x1 - x0) / W, (y1 - y0) / H, p.shape)
    crown = poly([(40, 560), (50, 400), (230, 190), (470, 90), (820, 60), (1010, 150), (1190, 210), (1250, 330), (1200, 440), (1390, 510), (1390, 750), (1340, 840), (1270, 920),
                  (1160, 870), (1050, 840), (860, 770), (790, 850), (720, 830), (560, 910), (430, 940), (270, 860), (80, 810), (40, 740)])
    trunk = poly([(520, 740), (740, 740), (760, 950), (740, 1180), (780, 1380), (260, 1390), (540, 1170), (570, 1000)])
    man = np.zeros((H, W), np.uint8)
    cv2.fillPoly(man, [np.int32(o)], 255)
    # agac, elma ve Newton tek derinlikte: dusen elma ve degisen resim hic kaymaz
    f = cv2.max(cv2.max(crown, trunk), man)
    f = cv2.GaussianBlur(cv2.dilate(f, np.ones((31, 31), np.uint8)).astype(np.float32) / 255, (0, 0), 16)
    hill = np.clip((yy - 0.62) / 0.06, 0, 1) * 0.16
    near = 0.16 + 0.44 * np.clip((yy - 0.74 - 0.10 * np.clip((xx - 0.5) / 0.4, 0, 1)) / 0.10, 0, 1)
    d = np.maximum(0.03 + hill, np.where(yy > 0.74, near, 0))
    d = d * (1 - f) + 0.6 * f
    d = np.maximum(d, 0.6 + 0.32 * np.clip((yy - 0.90) / 0.10, 0, 1) - (1 - np.clip((yy - 0.86) / 0.04, 0, 1)))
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
    a = load('6-atolye-genis.jpeg')
    h, w = a.shape[:2]
    save(a, 'workshop-l', q=88)
    save(a, 'workshop-m', (2560, round(2560 * h / w)), 84)
    save(a, 'workshop-s', (2560, round(2560 * h / w)), 76)
    k = w / 2576
    pl = lambda pts, grow, soft: cv2.GaussianBlur(cv2.dilate(poly(pts, w, h, k), np.ones((grow, grow), np.uint8)).astype(np.float32) / 255, (0, 0), soft)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    x, y = x / w, y / h
    d = 0.14 + 0.31 * np.clip((0.21 - x) / 0.06, 0, 1) + 0.12 * np.clip((x - 0.88) / 0.12, 0, 1)
    d = np.maximum(d, np.clip((y - 0.80) / 0.20, 0, 1) * 0.6)
    d = np.maximum(d, np.clip((0.14 - y) / 0.14, 0, 1) * 0.36)
    for v, pts in [
        (0.50, [(1845, 300), (2020, 300), (2030, 240), (2140, 290), (2160, 95), (2200, 95), (2210, 280), (2330, 225), (2340, 290), (2515, 275), (2500, 745), (2310, 745), (2380, 1080), (1940, 1040), (2010, 770), (1990, 705), (1835, 705)]),
        (0.45, [(200, 310), (300, 320), (320, 420), (400, 390), (420, 260), (490, 235), (560, 260), (570, 370), (625, 410), (650, 640), (615, 730), (645, 830), (575, 860), (560, 1080), (480, 1080), (430, 1020), (330, 1070), (390, 980), (355, 810), (400, 600), (380, 510), (270, 470)]),
        (0.70, [(625, 890), (700, 790), (880, 700), (870, 640), (950, 620), (1035, 690), (1035, 790), (1140, 790), (1140, 650), (1330, 650), (1330, 555), (1565, 680), (1510, 800), (1620, 830), (1710, 675), (1825, 840), (1915, 900), (1870, 1104), (690, 1104)]),
    ]:
        m = pl(pts, 45, 16)
        d = d * (1 - m) + v * m
    save_depth(d, 'workshop-depth')


def job_room():
    a = load('7-tuval.jpeg')
    tiers(a, 'room', (0.0, 1.0), 80, sh=1080, mw=2240)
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
