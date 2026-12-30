"""Firca vuruslariyla resim yapan kucuk motor: bulutlari ve isik dokusunu uretir."""
import cv2
import numpy as np


def noise(shape, cell, rng, octaves=4, wrap=False):
    h, w = shape
    out = np.zeros(shape, np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        c = max(2, cell / 2**o)
        gh, gw = max(2, round(h / c)), max(2, round(w / c))
        g = rng.random((gh, gw)).astype(np.float32)
        if wrap:
            g = np.pad(g, 2, mode='wrap')
            sy, sx = h / gh, w / gw
            big = cv2.resize(g, (round((gw + 4) * sx), round((gh + 4) * sy)), interpolation=cv2.INTER_CUBIC)
            oy, ox = round(2 * sy), round(2 * sx)
            layer = big[oy:oy + h, ox:ox + w]
        else:
            layer = cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC)
        out += layer * amp
        tot += amp
        amp *= 0.5
    return out / tot


def bristle_brushes(rng, n=14, w=192, h=64):
    """Kil izleri belli olan vurus kaliplari: (alfa, yukseklik)."""
    out = []
    for _ in range(n):
        y = np.linspace(-1, 1, h)[:, None]
        x = np.linspace(0, 1, w)[None, :]
        hairs = cv2.resize(rng.random((h // 2, 5)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
        fine = cv2.resize(rng.random((h, 9)).astype(np.float32), (w, h), interpolation=cv2.INTER_LINEAR)
        hair = np.clip(hairs * 0.8 + fine * 0.2, 0, 1)
        start = rng.uniform(0.0, 0.10, (h, 1)) + 0.05 * y**2
        end = 1 - rng.uniform(0.0, 0.30, (h, 1)) - 0.10 * y**2
        start = cv2.GaussianBlur(start.astype(np.float32), (1, 5), 0).reshape(h, 1)
        end = cv2.GaussianBlur(end.astype(np.float32), (1, 5), 0).reshape(h, 1)
        body = np.clip((x - start) / 0.05, 0, 1) * np.clip((end - x) / 0.16, 0, 1)
        side = np.clip((1 - np.abs(y)) / 0.22, 0, 1)
        dry = np.clip((hair - 0.10 - 0.42 * x**2) / 0.25 + 0.75, 0, 1)
        a = (body * side * dry).astype(np.float32)
        out.append((a, (hair * a).astype(np.float32)))
    return out


def paint(ref, alpha, angle, passes, rng, brushes, jitter=0.05, relief=0.5, wrap=False, start=None):
    """ref: HxWx3 0..1, alpha: HxW, angle: HxW radyan. Buyukten kucuge vuruslar."""
    H, W = alpha.shape
    col = np.zeros((H, W, 3), np.float32) if start is None else start[0].copy()
    acc = np.zeros((H, W), np.float32) if start is None else start[1].copy()
    hgt = np.zeros((H, W), np.float32)
    for (length, width, count, opacity, thr) in passes:
        xs, ys = rng.integers(0, W, count), rng.integers(0, H, count)
        for x, y in zip(xs, ys):
            al = alpha[y, x]
            if al < thr:
                continue
            L = length * rng.uniform(0.65, 1.25)
            T = width * rng.uniform(0.7, 1.25)
            th = angle[y, x] + rng.normal(0, 0.16)
            b, bh = brushes[rng.integers(len(brushes))]
            bh_, bw_ = b.shape
            R = int(np.ceil((L + T) / 2)) + 1
            M = cv2.getRotationMatrix2D((bw_ / 2, bh_ / 2), -np.degrees(th), 1.0)
            Sm = np.diag([L / bw_, T / bh_, 1.0])
            c, s = np.cos(th), np.sin(th)
            A = np.array([[c * L / bw_, -s * T / bh_, R - c * L / 2 + s * T / 2],
                          [s * L / bw_, c * T / bh_, R - s * L / 2 - c * T / 2]], np.float32)
            sz = (2 * R, 2 * R)
            a = cv2.warpAffine(b, A, sz, flags=cv2.INTER_AREA if L < bw_ else cv2.INTER_LINEAR) * opacity
            bb = cv2.warpAffine(bh, A, sz, flags=cv2.INTER_LINEAR)
            color = ref[y, x] * (1 + rng.normal(0, jitter)) + rng.normal(0, jitter * 0.25, 3)
            y0, x0 = y - R, x - R
            if wrap:
                iy = np.arange(y0, y0 + 2 * R) % H
                ix = np.arange(x0, x0 + 2 * R) % W
                sel = np.ix_(iy, ix)
                a3 = a[..., None]
                col[sel] = col[sel] * (1 - a3) + color * a3
                acc[sel] = acc[sel] * (1 - a) + a
                hgt[sel] = hgt[sel] * (1 - a) + bb * a
            else:
                ya, yb, xa, xb = max(0, y0), min(H, y0 + 2 * R), max(0, x0), min(W, x0 + 2 * R)
                if ya >= yb or xa >= xb:
                    continue
                sa = a[ya - y0:yb - y0, xa - x0:xb - x0]
                sb = bb[ya - y0:yb - y0, xa - x0:xb - x0]
                a3 = sa[..., None]
                col[ya:yb, xa:xb] = col[ya:yb, xa:xb] * (1 - a3) + color * a3
                acc[ya:yb, xa:xb] = acc[ya:yb, xa:xb] * (1 - sa) + sa
                hgt[ya:yb, xa:xb] = hgt[ya:yb, xa:xb] * (1 - sa) + sb * sa
    gx = cv2.Sobel(hgt, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(hgt, cv2.CV_32F, 0, 1, ksize=3)
    light = np.clip((-gx + gy) * relief * 0.12, -0.12, 0.16)
    col = col + light[..., None] * np.clip(acc, 0, 1)[..., None]  # col on-carpimli
    return col, acc, hgt


def cloud_field(H, W, rng, puffs, envelope, light=(0.62, -0.62, 0.48)):
    """Kabarik kumelerden yukseklik/isik alani. envelope(u,v)->0..1 yogunluk."""
    z = np.full((H, W), -1e3, np.float32)
    shade = np.zeros((H, W), np.float32)
    alpha = np.zeros((H, W), np.float32)
    lx, ly, lz = np.array(light) / np.linalg.norm(light)
    n = 0
    tries = 0
    warpx = (noise((H, W), H / 6, rng, 4) - 0.5) * H * 0.16
    warpy = (noise((H, W), H / 6, rng, 4) - 0.5) * H * 0.16
    gy, gx = np.mgrid[0:H, 0:W].astype(np.float32)
    gx = gx + warpx
    gy = gy + warpy
    while n < puffs and tries < puffs * 40:
        tries += 1
        u, v = rng.random(2)
        e = envelope(u, v)
        if rng.random() > e:
            continue
        r = H * (0.035 + 0.15 * e * rng.random() ** 1.4)
        cx, cy = u * W, v * H
        cz = rng.uniform(-0.3, 0.6) * H * 0.18 + (v - 0.5) * H * 0.22
        pad = int(r + H * 0.1)
        ya, yb = max(0, int(cy) - pad), min(H, int(cy) + pad)
        xa, xb = max(0, int(cx) - pad), min(W, int(cx) + pad)
        dx, dy = (gx[ya:yb, xa:xb] - cx) / r, (gy[ya:yb, xa:xb] - cy) / r
        d2 = dx * dx + dy * dy
        inside = d2 < 1
        nz = np.sqrt(np.clip(1 - d2, 0, 1))
        zz = cz + nz * r
        s = np.clip(dx * lx + dy * ly + nz * lz, -0.4, 1)
        # alttakiler golgede, isiga bakanlar aydinlik
        s = s * 0.72 + 0.30 * (1 - v) + 0.10 * (u - 0.5)
        win = inside & (zz > z[ya:yb, xa:xb])
        z[ya:yb, xa:xb][win] = zz[win]
        shade[ya:yb, xa:xb][win] = s[win]
        alpha[ya:yb, xa:xb] = np.maximum(alpha[ya:yb, xa:xb], np.clip((1 - d2) * 3.2, 0, 1))
        n += 1
    return shade, alpha, z


def ramp(t, stops):
    t = np.clip(t, 0, 1)
    xs = [s[0] for s in stops]
    return np.stack([np.interp(t, xs, [s[1][i] for s in stops]) for i in range(3)], -1).astype(np.float32)


def hexc(h):
    return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
