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
    # kadraj buraya cok yaklasir: yamanin gogundeki ince firca cizikleri cizik gibi gorunur, gok duzlenir
    f = b.astype(np.float32)
    sky = ((f[..., 0] - f[..., 2] > 3) & (f.max(2) < 120)).astype(np.uint8)
    sky[y0 + 168:] = 0
    sky = cv2.morphologyEx(cv2.medianBlur(sky, 5), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    sky = cv2.erode(sky, np.ones((3, 3), np.uint8)).astype(np.float32)
    calm = cv2.GaussianBlur(f * sky[..., None], (0, 0), 9) / np.maximum(cv2.GaussianBlur(sky, (0, 0), 9), 1e-3)[..., None]
    k = cv2.GaussianBlur(sky, (0, 0), 1.2)[..., None] * sky[..., None] * 0.9
    b = np.clip(f + (calm - f) * k, 0, 255)
    p = np.dstack([b, np.clip(m * 1.04, 0, 1) * 255]).astype(np.uint8)[y0:y1, x0:x1]
    save(p, 'strike', q=86, exact=True)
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


def job_objects():
    """9-esyalar: sekiz esya, gri zemin tamamen atilir. Cam yari saydam kalir."""
    e = load('9-esyalar.jpeg').astype(np.float32)
    # zemin hafifce degisir; bos yerlerden yumusak bir yuzey cikarilir
    far = np.abs(e - np.median(e[:60].reshape(-1, 3), 0)).max(2)
    free = (cv2.dilate((far > 9).astype(np.uint8), np.ones((25, 25), np.uint8)) == 0).astype(np.float32)
    den = cv2.GaussianBlur(free, (0, 0), 90)
    bg = np.dstack([cv2.GaussianBlur(e[..., i] * free, (0, 0), 90) / np.maximum(den, 1e-4) for i in range(3)])
    diff = e - bg
    dist = np.sqrt((diff ** 2).sum(2))
    sat = e.max(2) - e.min(2)
    L = (e * [0.114, 0.587, 0.299]).sum(2)
    Lb = (bg * [0.114, 0.587, 0.299]).sum(2)
    k = W / 1600
    box = lambda x0, y0, x1, y1: (slice(int(y0 * k), int(y1 * k)), slice(int(x0 * k), int(x1 * k)))
    # zemin ve delikler: zeminle ayni renkte, genis ve duz bolgeler. Pirincteki acik parilti delik sayilmaz.
    def ground(limit, flat, small, blur):
        q, lab, st, _ = cv2.connectedComponentsWithStats((cv2.GaussianBlur(dist, (0, 0), blur) < limit).astype(np.uint8), connectivity=4)
        mean = np.bincount(lab.ravel(), dist.ravel()) / np.maximum(np.bincount(lab.ravel()), 1)
        ok = (st[:, 4] > small) & (mean < flat)
        ok[0] = False
        return ok[lab].astype(np.uint8)
    hole = ground(24, 9, 70, 0.6)
    # kucuk delikler (zincir, yarik, halka arasi) biraz farkli gri: renksizlik ayirt eder, pirinc parlaginda sari vardir
    q, lab, st, _ = cv2.connectedComponentsWithStats(((cv2.GaussianBlur(sat, (0, 0), 0.6) < 13) & (L > 178)).astype(np.uint8), connectivity=4)
    mean = np.bincount(lab.ravel(), sat.ravel()) / np.maximum(np.bincount(lab.ravel()), 1)
    ok = (st[:, 4] > 8) & (mean < 9.5)
    ok[0] = False
    hole |= ok[lab].astype(np.uint8)
    r = box(190, 470, 385, 655)
    hole[r] = ground(11, 5.5, 160, 0.9)[r]
    for r in [box(800, 100, 1220, 415), box(410, 485, 820, 830)]:
        q, lab = cv2.connectedComponents(hole[r])
        hole[r] = (lab == lab[0, 0]).astype(np.uint8)
    # kenarda gercek renk: yakindaki, zeminden en uzak piksel
    n = 5
    best, col = dist.copy(), e.copy()
    for dy in range(-(n // 2), n // 2 + 1):
        for dx in range(-(n // 2), n // 2 + 1):
            d2 = np.roll(dist, (dy, dx), (0, 1))
            m = d2 > best
            best[m] = d2[m]
            col[m] = np.roll(e, (dy, dx), (0, 1))[m]
    rim = cv2.distanceTransform(1 - hole, cv2.DIST_L2, 5)
    soft = np.clip((dist / np.maximum(best, 1) - 0.22) / 0.6, 0, 1)
    a = np.where(rim > 3, 1, np.where(rim > 0, np.maximum(soft, np.clip(rim - 2, 0, 1)), 0)).astype(np.float32)
    c = np.where((rim <= 3)[..., None], col, e)
    # cam: gri yok; koyu yer golge, acik yer parilti olur
    glass = np.zeros((H, W), np.uint8)
    for pts in [[(1352, 150), (1440, 160), (1444, 200), (1428, 235), (1396, 258), (1386, 268), (1402, 300), (1412, 330), (1404, 362), (1380, 376), (1330, 370), (1308, 345), (1312, 310), (1336, 280), (1372, 262), (1370, 252), (1350, 222), (1342, 185)],
                [(178, 655), (238, 658), (228, 690), (250, 715), (244, 745), (232, 808), (180, 812), (128, 795), (134, 705), (170, 690)]]:
        cv2.fillPoly(glass, [np.int32(np.array(pts) * k)], 1)
    sand = np.zeros((H, W), np.uint8)
    for pts in [[(1350, 206), (1368, 196), (1400, 193), (1428, 199), (1432, 208), (1415, 232), (1386, 258), (1384, 312), (1404, 328), (1402, 350), (1380, 368), (1335, 366), (1314, 345), (1316, 322), (1345, 314), (1364, 309), (1368, 262), (1368, 248)]]:
        cv2.fillPoly(sand, [np.int32(np.array(pts) * k)], 1)
    q, lab = cv2.connectedComponents(hole)
    glass &= ((lab != lab[0, 0]) | (hole == 0)).astype(np.uint8)
    glass &= 1 - (sand & (sat > 9))
    a = np.where((sand > 0) & (sat > 9), 1, a)
    grey = np.clip(1 - (sat - 12) / 14, 0, 1) * cv2.GaussianBlur(glass.astype(np.float32), (0, 0), 1.2) * np.clip((L - 70) / 60, 0, 1)
    dark, lite = np.clip((Lb - L) / Lb, 0, 1), np.clip((L - Lb - 3) / (250 - Lb), 0, 1)
    ga = np.clip(np.maximum(dark * 0.95, lite * 0.9) + 0.07, 0, 1)
    gc = np.where((lite > dark)[..., None], np.float32([255, 250, 244]), np.float32([92, 80, 70]))
    a = a * (1 - grey) + ga * grey
    c = c * (1 - grey[..., None]) + gc * grey[..., None]
    # halkali kurenin arka halkalari soluk gri boyanmis; pirincin golgede kalani sayilir
    r = box(478, 85, 742, 425)
    g = np.clip(1 - (sat[r] - 26) / 22, 0, 1) * np.clip((L[r] - 90) / 30, 0, 1) * (L[r] < Lb[r] + 4)
    c[r] = c[r] * (1 - g[..., None]) + (np.float32([30, 66, 94]) * (0.45 + L[r] / 260)[..., None]) * g[..., None]
    # pirincin icinde kalan tek tuk gri piksel golgeye doner
    for r in [box(80, 100, 340, 410), box(478, 85, 742, 425), box(880, 480, 1135, 830), box(1220, 480, 1515, 815)]:
        w = ((sat[r] < 14) & (L[r] > 165)).astype(np.float32)[..., None]
        c[r] = c[r] * (1 - w) + np.float32([30, 66, 94]) * w
    # zeminden kopuk toz lekeleri
    q, lab, st, _ = cv2.connectedComponentsWithStats((a > 0.06).astype(np.uint8))
    a[~np.isin(lab, 1 + np.where(st[1:, 4] > 900)[0])] = 0
    c = np.clip(c, 0, 255)
    f = a <= 0
    s = (a > 0.6).astype(np.float32)
    den = cv2.GaussianBlur(s, (0, 0), 4)
    c = np.where(f[..., None], np.dstack([cv2.GaussianBlur(c[..., i] * s, (0, 0), 4) for i in range(3)]) / np.maximum(den, 1e-3)[..., None], c)
    c[den < 0.002] = 0
    out = np.dstack([np.clip(c, 0, 255), a * 255]).astype(np.uint8)
    q, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate((a > 0.1).astype(np.uint8), np.ones((15, 15), np.uint8)))
    for b in sorted(st[1:].tolist(), key=lambda b: (b[1] > H / 2, b[0])):
        print('esya', [round(v, 4) for v in (b[0] / W, b[1] / H, b[2] / W, b[3] / H)])
    save(out, 'objects-l', q=86)
    save(out, 'objects-m', (1920, 1080), 84)
    save(out, 'objects-s', (1536, 864), 82)


def job_objects2():
    """14-esyalar-2: on esya. Fenerin ve merceğin cami yari saydam kalir; cep saatinin kollari silinir, sahnede donerler."""
    e = load('14-esyalar-2.jpeg').astype(np.float32)
    k = W / 1600
    box = lambda x0, y0, x1, y1: (slice(int(y0 * k), int(y1 * k)), slice(int(x0 * k), int(x1 * k)))
    def area(*shapes):
        m = np.zeros((H, W), np.uint8)
        for s in shapes:
            cv2.fillPoly(m, [np.int32(np.array(s) * k)], 1)
        return m
    far = np.abs(e - np.median(e[:60].reshape(-1, 3), 0)).max(2)
    free = (cv2.dilate((far > 9).astype(np.uint8), np.ones((25, 25), np.uint8)) == 0).astype(np.float32)
    den = cv2.GaussianBlur(free, (0, 0), 90)
    bg = np.dstack([cv2.GaussianBlur(e[..., i] * free, (0, 0), 90) / np.maximum(den, 1e-4) for i in range(3)])
    # saatin kollari: kadranin rengiyle doldurulur
    hands = area([(1355, 646), (1368, 642), (1386, 664), (1436, 664), (1436, 676), (1388, 680), (1376, 684), (1364, 672)])
    e = cv2.inpaint(np.clip(e, 0, 255).astype(np.uint8), hands * 255, 9, cv2.INPAINT_TELEA).astype(np.float32)
    dist = np.sqrt(((e - bg) ** 2).sum(2))
    sat = e.max(2) - e.min(2)
    L = (e * [0.114, 0.587, 0.299]).sum(2)
    Lb = (bg * [0.114, 0.587, 0.299]).sum(2)
    def pieces(m, small, score, limit):
        q, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=4)
        n = np.maximum(np.bincount(lab.ravel()), 1)
        ok = (st[:, 4] > small) & (np.bincount(lab.ravel(), score.ravel()) / n < limit)
        ok[0] = False
        return ok[lab].astype(np.uint8)
    hole = pieces(cv2.GaussianBlur(dist, (0, 0), 0.6) < 24, 70, dist, 9)
    # zincir halkalari ve tabure araliklari: kucuk ve renksiz
    chain = area([(1375, 585), (1530, 585), (1530, 820), (1375, 820)], [(1090, 80), (1195, 80), (1195, 175), (1090, 175)], [(750, 175), (975, 175), (975, 430), (750, 430)])
    hole |= pieces((cv2.GaussianBlur(sat, (0, 0), 0.5) < 15) & (L > 165), 5, sat, 11) & chain
    # kagit ve ahsap uzerindeki acik lekeler delik degildir
    for r in [box(85, 110, 362, 428), box(410, 120, 702, 415), box(1328, 90, 1478, 428), box(85, 500, 360, 812), box(395, 528, 686, 786), box(694, 500, 982, 808)]:
        q, lab = cv2.connectedComponents(hole[r])
        hole[r] = np.isin(lab, np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) & (lab > 0)
    lens = np.zeros((H, W), np.uint8)
    cv2.ellipse(lens, (int(1133 * k), int(588 * k)), (int(62 * k), int(61 * k)), 0, 0, 360, 1, -1)
    panes = area([(1077, 238), (1168, 246), (1167, 386), (1080, 370)], [(1176, 246), (1207, 236), (1208, 366), (1176, 384)])
    glass = lens | panes
    hole &= 1 - glass
    n, best, col = 5, dist.copy(), e.copy()
    for dy in range(-(n // 2), n // 2 + 1):
        for dx in range(-(n // 2), n // 2 + 1):
            d2 = np.roll(dist, (dy, dx), (0, 1))
            m = d2 > best
            best[m] = d2[m]
            col[m] = np.roll(e, (dy, dx), (0, 1))[m]
    rim = cv2.distanceTransform(1 - hole, cv2.DIST_L2, 5)
    soft = np.clip((dist / np.maximum(best, 1) - 0.22) / 0.6, 0, 1)
    a = np.where(rim > 3, 1, np.where(rim > 0, np.maximum(soft, np.clip(rim - 2, 0, 1)), 0)).astype(np.float32)
    c = np.where((rim <= 3)[..., None], col, e)
    # cam: arkasini gosterir, yalniz parlakligi ve mumun sicagi kalir
    grey = np.clip(1 - (sat - 26) / 26, 0, 1) * cv2.GaussianBlur(glass.astype(np.float32), (0, 0), 1.2) * np.clip((L - 96) / 50, 0, 1)
    dark, lite = np.clip((Lb - L) / Lb, 0, 1), np.clip((L - Lb - 2) / (250 - Lb), 0, 1)
    ga = np.clip(np.maximum(dark * 0.5, lite * 0.85) + np.where(lens > 0, 0.13, 0.08), 0, 1)
    gc = np.where((lite > dark)[..., None], np.float32([255, 250, 240]), np.float32([120, 108, 92]))
    a = a * (1 - grey) + ga * grey
    c = c * (1 - grey[..., None]) + gc * grey[..., None]
    # fenerin caminda yalniz mum, alev ve arka direk tam gorunur; kalan yansimalar hafif bir parilti olur
    keep = area([(1113, 306), (1160, 306), (1160, 392), (1113, 392)], [(1129, 308), (1131, 284), (1139, 262), (1148, 284), (1150, 308)], [(1112, 236), (1125, 236), (1125, 392), (1112, 392)], [(1070, 366), (1215, 366), (1215, 392), (1070, 392)])
    keep = np.clip(cv2.GaussianBlur(keep.astype(np.float32), (0, 0), 3) * 1.15, 0, 1)
    inside = cv2.erode(panes, np.ones((7, 7), np.uint8)).astype(np.float32)
    inside = cv2.GaussianBlur(inside, (0, 0), 1.2) * (1 - keep)
    a = a * (1 - inside) + (cv2.GaussianBlur(a, (0, 0), 7) * 0.34) * inside
    c = c * (1 - inside[..., None]) + np.float32([150, 196, 236]) * inside[..., None]
    # koyu parcalarin kenarinda kalan gri isilti
    fringe = (rim > 0) & (rim < 6) & (sat < 16) & (L > 150) & (glass == 0)
    ink = cv2.erode(np.clip(e, 0, 255).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(np.float32)
    c = np.where(fringe[..., None], ink, c)
    q, lab, st, _ = cv2.connectedComponentsWithStats((a > 0.06).astype(np.uint8))
    a[~np.isin(lab, 1 + np.where(st[1:, 4] > 900)[0])] = 0
    c = np.clip(c, 0, 255)
    s = (a > 0.6).astype(np.float32)
    den = cv2.GaussianBlur(s, (0, 0), 4)
    c = np.where((a <= 0)[..., None], np.dstack([cv2.GaussianBlur(c[..., i] * s, (0, 0), 4) for i in range(3)]) / np.maximum(den, 1e-3)[..., None], c)
    c[den < 0.002] = 0
    out = np.dstack([np.clip(c, 0, 255), a * 255]).astype(np.uint8)
    q, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate((a > 0.1).astype(np.uint8), np.ones((15, 15), np.uint8)))
    for b in sorted(st[1:].tolist(), key=lambda b: (b[1] > H / 2, b[0])):
        print('esya', [round(v, 4) for v in (b[0] / W, b[1] / H, b[2] / W, b[3] / H)])
    save(out, 'objects2-l', q=86)
    save(out, 'objects2-m', (1920, 1080), 84)
    save(out, 'objects2-s', (1536, 864), 82)


def job_planets():
    e = load('10-gezegenler.jpeg').astype(np.float32)
    bg = np.median(e[:60].reshape(-1, 3), 0)
    k = W / 1600
    dist = np.abs(e - bg).max(2)
    out = np.dstack([e, np.zeros((H, W), np.float32)])
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    for i, (cx, cy) in enumerate([(304, 246), (799, 246), (1291, 245), (304, 652), (799, 652), (1297, 652)]):
        cx, cy = cx * k, cy * k
        ring = i == 2
        # kurenin gercek merkezi ve yaricapi: zeminden ayrilan satir ve sutun
        g = dist > 40
        if ring:
            col = np.where(g[:, int(cx)])[0]
            col = col[(col > cy - 170 * k) & (col < cy + 170 * k)]
            cy, R = (col.min() + col.max()) / 2, (col.max() - col.min()) / 2
        else:
            col = np.where(g[int(cy - 190 * k):int(cy + 190 * k), int(cx)])[0] + int(cy - 190 * k)
            row = np.where(g[int(cy), int(cx - 200 * k):int(cx + 200 * k)])[0] + int(cx - 200 * k)
            cx, cy = (row.min() + row.max()) / 2, (col.min() + col.max()) / 2
            R = (row.max() - row.min() + col.max() - col.min()) / 4
        r = np.hypot(x - cx, y - cy)
        a = np.clip(R - 3 - r, 0, 1)
        if ring:
            w = (np.abs(x - cx) < 262 * k) & (np.abs(y - cy) < 150 * k)
            sat = e.max(2) - e.min(2)
            ra = np.clip((np.maximum(sat - 10, (dist - 14) * 0.6)) / 30, 0, 1) * w
            q, lab, st, _ = cv2.connectedComponentsWithStats((ra > 0.15).astype(np.uint8))
            ra = ra * (lab == 1 + np.argmax(st[1:, 4]))
            # yari saydam halka pikselinden zemin cikarilir
            un = np.clip((e - bg * (1 - ra[..., None])) / np.maximum(ra, 0.25)[..., None], 0, 255)
            out[..., :3] = np.where(((a < 1) & w)[..., None], un, out[..., :3])
            a = np.maximum(a, ra)
        out[..., 3] = np.maximum(out[..., 3], a)
        print('gezegen', round(cx / W, 5), round(cy / H, 5), round(R / H, 5))
    s = (out[..., 3] > 0.98).astype(np.float32)
    den = cv2.GaussianBlur(s, (0, 0), 4)
    c = np.dstack([cv2.GaussianBlur(out[..., i] * s, (0, 0), 4) for i in range(3)]) / np.maximum(den, 1e-3)[..., None]
    c[den < 0.002] = 0
    out[..., :3] = np.where((out[..., 3] <= 0.02)[..., None], c, out[..., :3])
    out[..., 3] *= 255
    out = np.clip(out, 0, 255).astype(np.uint8)
    save(out, 'planets-l', q=86)
    save(out, 'planets-m', (1920, 1080), 84)
    save(out, 'planets-s', (1536, 864), 82)


def job_observatory():
    """12-gozlemevi-acik: kubbenin acikligindaki gok saydam olur; teleskop ve kemer onde kalir."""
    a = load('12-gozlemevi-acik.jpeg').astype(np.float32)
    B, G, R = a[..., 0], a[..., 1], a[..., 2]
    # gok mavidir, ahsap ve pirinc kahverengi: ustteki tek buyuk mavi bolge ve icindeki yildizlar
    blue = ((cv2.GaussianBlur(B, (0, 0), 1.0) - cv2.GaussianBlur(R, (0, 0), 1.0)) > 9).astype(np.uint8)
    blue[int(H * 0.43):] = 0
    q, lab, st, _ = cv2.connectedComponentsWithStats(blue, connectivity=4)
    sky = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8)
    q, lab, st, _ = cv2.connectedComponentsWithStats(1 - sky, connectivity=4)
    for n in range(1, q):
        if st[n, 4] < 2600 and st[n, 1] > 0:
            sky[lab == n] = 1
    sky = cv2.morphologyEx(sky, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    # kemerin mavimsi kenar pikseli de goge katilir, rengi icerideki ahsaptan gelir
    wide = cv2.dilate(sky, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    alpha = np.clip(1 - cv2.GaussianBlur(wide.astype(np.float32), (0, 0), 0.9), 0, 1)
    solid = 1 - cv2.dilate(sky, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))
    _, idx = cv2.distanceTransformWithLabels(1 - solid, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.where(solid > 0)
    look = np.zeros((idx.max() + 1, 3), np.float32)
    look[idx[ys, xs]] = a[ys, xs]
    near = cv2.dilate(sky, np.ones((3, 3), np.uint8)) > 0
    c = np.where((solid == 0)[..., None] & near[..., None], cv2.GaussianBlur(look[idx], (0, 0), 1.2), a)
    # gorunen yerin altina ahsap rengi yayilir ki kucultulunce kenara mavi sizmasin
    out = np.dstack([c, alpha * 255]).clip(0, 255).astype(np.uint8)
    out[cv2.erode(wide, np.ones((41, 41), np.uint8)) > 0] = 0
    save(out, 'observatory-l', q=86)
    save(out, 'observatory-m', (2240, 1260), 84)
    save(out[:, int(0.22 * W):int(0.78 * W)], 'observatory-s', (round(0.56 * 16 / 9 * 1350), 1350), 80)
    # derinlik: yan duvarlar yakin, arka duvar uzak; masa ve teleskop ortada
    d = 0.30 + 0.5 * np.clip(np.abs(xx - 0.5) / 0.5 - 0.30, 0, 1) ** 1.1
    d = np.maximum(d, 0.34 + 0.6 * np.clip((yy - 0.77) / 0.23, 0, 1) - np.clip((0.77 - yy) / 0.03, 0, 1))
    k = W / 1600
    def mask(pts, grow):
        m = np.zeros((H, W), np.uint8)
        cv2.fillPoly(m, [np.int32(np.array(pts) * k)], 1)
        return cv2.GaussianBlur(cv2.dilate(m, np.ones((grow, grow), np.uint8)).astype(np.float32), (0, 0), 10)
    for pts, v in [([(585, 630), (650, 612), (950, 612), (1010, 635), (1010, 655), (980, 660), (985, 840), (950, 840), (940, 690), (660, 690), (650, 840), (615, 840), (615, 655), (585, 650)], 0.62),
                   ([(862, 290), (890, 275), (1265, 520), (1200, 760), (1190, 805), (1000, 785), (1060, 570), (995, 600), (1060, 450)], 0.66)]:
        m = mask(pts, 31)
        d = d * (1 - m) + v * m
    save_depth(d, 'observatory-depth')


def job_sky():
    """13-gokyuzu: uzayda tam ekran, odada kubbenin arkasinda ayni resim."""
    a = load('13-gokyuzu.jpeg')
    # resmin en kenarindaki ince cizgi atilir
    a = cv2.resize(a[10:-10, 18:-18], (W, H), interpolation=cv2.INTER_CUBIC)
    save(a, 'sky-l', q=84)
    save(a, 'sky-m', (1920, 1080), 80)
    save(a[:, int(0.22 * W):int(0.78 * W)], 'sky-s', (round(0.56 * 16 / 9 * 1350), 1350), 78)


def job_sheet():
    """Sergi ortusu (16): yesil zemin saydama doner. Kenardaki yesil ve koyu cizgi, iceriden gelen kumas rengiyle degisir.
    Kesim, 15 numaradaki cerceveye gore yerini bilir: finale.ts SHEET ayni sayilari kullanir."""
    a = load('16-ortu-yesil.jpeg').astype(np.float32)
    green = a[..., 1] - np.maximum(a[..., 0], a[..., 2])
    body = (green < 14).astype(np.uint8)
    _, lab, st, _ = cv2.connectedComponentsWithStats(body)
    body = (lab == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
    body = cv2.morphologyEx(body, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    disc = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    alpha = np.clip(cv2.GaussianBlur(cv2.erode(body, disc).astype(np.float32), (0, 0), 0.9), 0, 1)
    solid = cv2.erode(body, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
    _, idx = cv2.distanceTransformWithLabels(1 - solid, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.where(solid > 0)
    look = np.zeros((idx.max() + 1, 3), np.float32)
    look[idx[ys, xs]] = a[ys, xs]
    c = np.where(solid[..., None] > 0, a, look[idx])
    c[..., 1] = np.minimum(c[..., 1], np.maximum(c[..., 0], c[..., 2]))
    out = np.dstack([c, alpha * 255]).clip(0, 255).astype(np.uint8)[185:1262, 300:1732]
    save(out, 'sheet-l', None, 90)
    save(out, 'sheet-m', (1100, 827), 86)
    save(out, 'sheet-s', (760, 572), 84)


def rail(img, to, end):
    """Cercevenin iki kosesi arasindaki kenari (yatay) 'to' piksele getirir. Agac gerilmez: soldan ve sagdan alinan iki parca,
    en az gorunen yerden (en ucuz dikis) birlesir; koselere (end) dokunulmaz.
    Isigin kenar boyunca degisimi dokudan ayrilir ve yeni boya yayilir ki dikisin iki yani ayni aydinlikta olsun."""
    h, w = img.shape[:2]
    light = cv2.GaussianBlur(img, (0, 0), sigmaX=38, sigmaY=0.6, borderType=cv2.BORDER_REPLICATE)[..., :3] + 6
    img = np.dstack([(img[..., :3] + 6) / light * 128, img[..., 3:]]).astype(np.float32)
    x = np.arange(to, dtype=np.float32)
    at = np.interp(x, [0, end, to - end, to - 1], [0, end, w - end, w - 1]).astype(np.float32)
    # koselerden ortaya geciste isigin egimi kirilmasin
    at = np.where((x > end) & (x < to - end), cv2.GaussianBlur(at[None], (0, 0), 12, borderType=cv2.BORDER_REPLICATE)[0], at)
    light = cv2.remap(light, np.tile(at, (h, 1)).astype(np.float32), np.repeat(np.arange(h, dtype=np.float32)[:, None], to, 1), cv2.INTER_LINEAR)
    both = min(w, to) if to <= w else 2 * w - to
    lap = min(both - 2 * end, 220)
    if lap < 24:
        raise ValueError(f'kenar cok uzuyor: {w} -> {to}')
    x0 = (to - lap) // 2
    left, right = img[:, x0:x0 + lap], img[:, w - to + x0:w - to + x0 + lap]
    cost = np.abs(cv2.GaussianBlur(left, (0, 0), 2) - cv2.GaussianBlur(right, (0, 0), 2)).sum(2)
    # dikis yukaridan asagi, her satirda en cok bir piksel kayar
    sums = cost.copy()
    for y in range(1, h):
        up = np.pad(sums[y - 1], 1, constant_values=1e9)
        sums[y] += np.minimum(np.minimum(up[:-2], up[1:-1]), up[2:])
    seam = np.zeros(h, int)
    seam[-1] = 6 + sums[-1, 6:-6].argmin()
    for y in range(h - 2, -1, -1):
        lo = max(6, seam[y + 1] - 1)
        seam[y] = lo + sums[y, lo:min(lap - 6, seam[y + 1] + 2)].argmin()
    k = np.clip((np.arange(lap)[None] - seam[:, None]) / 8 + 0.5, 0, 1)[..., None]
    out = np.hstack([img[:, :x0], left * (1 - k) + right * k, img[:, w - to + x0 + lap:]]).astype(np.float32)
    out[..., :3] = out[..., :3] / 128 * light - 6
    return out


def refit(img, w, h, end):
    """Cerceveyi w x h yapar; koseler oldugu gibi kalir, yalniz aradaki duz kenarlar uzar ya da kisalir."""
    top, low = rail(img[:end], w, end), rail(img[-end:], w, end)
    side = lambda a: rail(a.transpose(1, 0, 2), h, end).transpose(1, 0, 2)
    lft, rgt = side(img[:, :end]), side(img[:, -end:])
    out = np.zeros((h, w, img.shape[2]), np.float32)
    out[end:-end, :end], out[end:-end, -end:] = lft[end:-end], rgt[end:-end]
    out[:end], out[-end:] = top, low
    return out


def job_certificates():
    """20-sertifika-cerceve: bes cerceve, icinde sertifikalar (pdf.ps1 ciktisi). Hepsi tek dokuda; kutulari certificates.ts'tedir.
    Cercevenin acikligi belgenin oranina birebir uydurulur; belge dort kenara oturur."""
    a = load('20-sertifika-cerceve.jpeg').astype(np.float32)
    # onizlemede cercevelerin kutusu; ceyrek donus dikey belge icindir
    shots = {'ibm': (948, 786, 1629, 1306, 0), 'oracle': (146, 146, 826, 666, 0), 'cisco': (1751, 786, 2431, 1304, 0),
             'sap': (951, 148, 1625, 664, 1), 'hp': (146, 786, 826, 1306, 0)}
    # belgenin kendi tasariminin disinda kalan bos kagit: soldan, ustten, sagdan, alttan (piksel)
    blank = {'ibm': (0, 0, 0, 86), 'oracle': (132, 115, 132, 118), 'cisco': (44, 44, 42, 48), 'sap': (0, 0, 0, 57), 'hp': (0, 0, 0, 0)}
    # dokudaki yeri: sol ust kose ve en
    LW, GAP = 704, 12
    # cercevenin kalinligi, asil gorseldekine oran (en LW iken); kose parcasi asil gorselin pikselidir
    THIN, END = 0.74, 118
    row = 2 * GAP + 576
    seats = {'ibm': (GAP, GAP), 'oracle': (2 * GAP + LW, GAP), 'cisco': (3 * GAP + 2 * LW, GAP), 'hp': (GAP, row), 'sap': (2 * GAP + LW, row)}
    sheet = np.zeros((row + 776 + GAP, 4 * GAP + 3 * LW, 4), np.float32)
    disc = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
    rng = np.random.default_rng(7)
    for name, (x0, y0, x1, y1, turn) in shots.items():
        pad = 14
        c = a[int(y0 * K) - pad:int(y1 * K) + pad, int(x0 * K) - pad:int(x1 * K) + pad]
        if turn:
            c = cv2.rotate(c, cv2.ROTATE_90_CLOCKWISE)
        # yesil zemin hem disarida hem icerdedir; kenarin yesile calan pikselleri de atilir, rengi icerdeki ahsaptan gelir
        green = c[..., 1] - np.maximum(c[..., 0], c[..., 2])
        body = (green < 16).astype(np.uint8)
        _, lab, st, _ = cv2.connectedComponentsWithStats(body)
        body = (lab == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
        holes, hl, hs, _ = cv2.connectedComponentsWithStats(1 - body, connectivity=4)
        for n in range(1, holes):
            if hs[n, 4] < 4000 and hs[n, 0] > 0:
                body[hl == n] = 1
        cut = cv2.erode(body, disc(5))
        # duz kenar duz kalsin: tek tek piksellerin girintisi yumusatilir
        alpha = np.clip((cv2.GaussianBlur(cut.astype(np.float32), (0, 0), 3) - 0.5) * 4 + 0.5, 0, 1)
        solid = cv2.erode(body, disc(9))
        _, idx = cv2.distanceTransformWithLabels(1 - solid, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        ys, xs = np.where(solid > 0)
        look = np.zeros((idx.max() + 1, 3), np.float32)
        look[idx[ys, xs]] = c[ys, xs]
        wood = np.where(solid[..., None] > 0, c, look[idx])
        wood[..., 1] = np.minimum(wood[..., 1], np.maximum(wood[..., 0], wood[..., 2]))
        ox, oy = np.where(cut.max(0))[0], np.where(cut.max(1))[0]
        box = slice(oy[0] - 1, oy[-1] + 2), slice(ox[0] - 1, ox[-1] + 2)
        wood, alpha, cut = wood[box], alpha[box], cut[box]
        doc = cv2.imread(os.path.join(RAW, f'cert-{name}.png')).astype(np.float32)
        l, t, r, b = blank[name]
        doc = doc[t:doc.shape[0] - b, l:doc.shape[1] - r]
        ratio = doc.shape[1] / doc.shape[0]
        # iki kat boyda dizilir, sonra kucultulur
        tw = 560 if turn else LW
        k = 2 * THIN * LW / 710
        ring = np.dstack([wood, alpha * 255])
        ring = cv2.resize(ring, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
        W2, H2 = 2 * tw, 2 * round(tw / ratio)
        # aciklik olculur, boy belgenin oranina gelene kadar duzeltilir
        for _ in range(4):
            made = refit(ring, W2, H2, round(END * k))
            _, il, ist, _ = cv2.connectedComponentsWithStats((made[..., 3] < 128).astype(np.uint8))
            n = il[H2 // 2, W2 // 2]
            ix, iy, iw, ih = ist[n, :4]
            if abs(ih - iw / ratio) <= 1:
                break
            H2 += 2 * round((iw / ratio - ih) / 2)
        th = H2 // 2
        wood, alpha = made[..., :3].clip(0, 255), (made[..., 3] / 255).clip(0, 1)
        grain = cv2.GaussianBlur(rng.normal(0, 1, (H2, W2)).astype(np.float32), (0, 0), 1.6)
        stain = cv2.resize(rng.normal(0, 1, (7, 9)).astype(np.float32), (W2, H2), interpolation=cv2.INTER_CUBIC)
        tone = 1 + 0.035 * grain / grain.std() * 0.5 + 0.018 * stain
        # belge acikligin tam boyundadir; altina tasan pay kendi kenarinin rengidir
        doc = cv2.resize(doc, (iw, ih), interpolation=cv2.INTER_AREA)
        doc = cv2.copyMakeBorder(doc, iy, H2 - iy - ih, ix, W2 - ix - iw, cv2.BORDER_REPLICATE)
        # beyaz sicak ve mat bir kagida doner; koyu yazilar koyu kalir
        inside = doc * np.array([0.800, 0.885, 0.930], np.float32) * tone[..., None] + np.array([4, 6, 8], np.float32)
        # cercevenin ic kenari, isik yukaridan geldigi icin en cok uste golge birakir
        edge = (il != n).astype(np.float32)
        for (sx, sy), blur, dark in [((0, 7), 7, 0.42), ((0, 0), 4, 0.30)]:
            inside *= (1 - dark * cv2.GaussianBlur(np.roll(edge, (sy, sx), (0, 1)), (0, 0), blur))[..., None]
        room = (cv2.dilate((il == n).astype(np.uint8), disc(15)) > 0).astype(np.float32)
        rgb = wood * alpha[..., None] + inside * (1 - alpha[..., None])
        out = np.where(room[..., None] > 0, rgb, wood)
        full = np.where(room > 0, 1, alpha)
        tile = cv2.resize(np.dstack([out * full[..., None], full * 255]), (tw, th), interpolation=cv2.INTER_AREA)
        tile[..., :3] /= np.maximum(tile[..., 3:] / 255, 1e-3)
        # kucuk yazilar bir tik keskinlesir
        soft = cv2.GaussianBlur(tile[..., :3], (0, 0), 0.8)
        tile[..., :3] = np.where(tile[..., 3:] > 250, tile[..., :3] + 0.45 * (tile[..., :3] - soft), tile[..., :3])
        x, y = seats[name]
        # kenarin rengi saydam yere tasar ki kucultulunce koyu ya da yesil cizgi cikmasin
        around = cv2.copyMakeBorder(tile, 6, 6, 6, 6, cv2.BORDER_REPLICATE)
        around[..., 3] = cv2.copyMakeBorder(tile[..., 3], 6, 6, 6, 6, cv2.BORDER_CONSTANT, value=0)
        sheet[y - 6:y + th + 6, x - 6:x + tw + 6] = around
        SH, SW = sheet.shape[:2]
        print(f"{name}: rect [{x / SW:.5f}, {y / SH:.5f}, {tw / SW:.5f}, {th / SH:.5f}], aspect {tw / th:.4f}, belge {ratio:.4f}, aciklik {iw / ih:.4f}, eni {iw / W2:.3f}")
    out = sheet.clip(0, 255).astype(np.uint8)
    SH, SW = out.shape[:2]
    print('doku', SW, SH)
    save(out, 'certificates-l', None, 88, exact=True)
    save(out, 'certificates-m', (round(SW * 0.75), round(SH * 0.75)), 88, exact=True)
    save(out, 'certificates-s', (round(SW * 0.6), round(SH * 0.6)), 86, exact=True)


def job_label():
    """Duvardaki bos etiket ve ayri duran vidasi, tek dokuda yan yana. Zemin ve iki vida deliginin ici saydamdir."""
    a = load('21-etiket.jpeg').astype(np.float32)
    green = a[..., 1] - np.maximum(a[..., 0], a[..., 2])
    alpha = 1 - np.clip((green - 6) / 150, 0, 1)
    # yesile degen ince serit atilir, rengi iceriden tasar
    alpha = np.clip((cv2.GaussianBlur(cv2.erode(alpha, np.ones((3, 3), np.uint8)), (0, 0), 0.8) - 0.12) / 0.88, 0, 1)
    solid = (cv2.erode((green < 2).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0).astype(np.float32)
    num, den = cv2.GaussianBlur(a * solid[..., None], (0, 0), 5), cv2.GaussianBlur(solid, (0, 0), 5)
    c = np.where((solid < 0.5)[..., None], np.where((den > 1e-3)[..., None], num / np.maximum(den, 1e-3)[..., None], a), a)
    # kalan yesil yansima
    c[..., 1] = np.minimum(c[..., 1], np.maximum(c[..., 0], c[..., 2]))
    n, lab, stat, _ = cv2.connectedComponentsWithStats((alpha > 0.5).astype(np.uint8))
    order = sorted(range(1, n), key=lambda i: -stat[i][4])[:2]
    out = np.zeros((256, 1168, 4), np.float32)
    for i, x, wide, pad, name in [(order[0], 12, 1024, 12, 'levha'), (order[1], 1060, 96, 6, 'vida')]:
        x0, y0, w, h = stat[i][:4]
        m = alpha * (cv2.dilate((lab == i).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
        k = wide / w
        tall = round(h * k)
        # pay da kaynaktan gelir ki kenar yumusakligi kesilmesin
        M = np.float32([[k, 0, pad - x0 * k], [0, tall / h, pad - y0 * tall / h]])
        big = np.dstack([c * m[..., None], m * 255])
        big = cv2.GaussianBlur(big, (0, 0), 0.45 / k)
        tile = cv2.warpAffine(big, M, (wide + 2 * pad, tall + 2 * pad), flags=cv2.INTER_LINEAR)
        tile[..., :3] /= np.maximum(tile[..., 3:] / 255, 1e-3)
        out[12 - pad:12 + tall + pad, x - pad:x + wide + pad] = tile
        print(f'{name}: rect [{x / 1168:.5f}, {12 / 256:.5f}, {wide / 1168:.5f}, {tall / 256:.5f}], eni/boyu {w / h:.4f}')
    hole = ((alpha < 0.5) & (lab == 0)).astype(np.uint8)
    n, _, st, at = cv2.connectedComponentsWithStats(hole)
    x0, y0, w, h = stat[order[0]][:4]
    for i in range(1, n):
        if 500 < st[i][4] < 9000:
            print('delik', (at[i][0] - x0) / h, (x0 + w - at[i][0]) / h, (at[i][1] - y0) / h, 'yaricap', st[i][2] / 2 / h)
    save(np.clip(out, 0, 255).astype(np.uint8), 'label', q=90, aq=100)


def job_plaster():
    """Tablonun asili oldugu sivali duvar. Resmin kendi isigi buyuk olcude alinir (sahneninkini golgelendirici verir), renk tek sicak tondur."""
    a = load('22-duvar.jpeg').astype(np.float32) / 255
    y = a @ np.float32([0.114, 0.587, 0.299])
    small = cv2.resize(y, (W // 8, H // 8), interpolation=cv2.INTER_AREA)
    base = cv2.resize(cv2.GaussianBlur(small, (0, 0), 34), (W, H), interpolation=cv2.INTER_CUBIC)
    mid = float(base.mean())
    y = y * (mid / base) ** 0.8
    # catlaklar ve mala izleri biraz belirginlesir
    y = y + 0.45 * (y - cv2.GaussianBlur(y, (0, 0), 3.2)) + 0.25 * (y - cv2.GaussianBlur(y, (0, 0), 18))
    y = np.clip(y / mid * 0.74, 0, 1)[..., None]
    # koyular biraz daha sicak, ton hep ayni
    c = y ** np.float32([1.16, 1.05, 1.0]) * np.float32([0.828, 0.931, 1.0])
    tiers((np.clip(c, 0, 1) * 255).astype(np.uint8), 'plaster', (0.24, 0.76), q=58)


def job_placeholders():
    import base64
    import io
    out = {}
    for n in ['earth', 'newton', 'workshop', 'room', 'wall', 'cloud0', 'apple', 'frame', 'sky', 'sheet', 'observatory', 'planets', 'objects', 'objects2', 'label', 'plaster']:
        p = os.path.join(OUT, n + ('-l' if n not in ('wall', 'cloud0', 'label') else '') + '.webp')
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
