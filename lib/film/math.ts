export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const range = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const ramp = (v: number, a: number, b: number) => smooth(range(v, a, b));

export type Track = (t: number) => number;

/**
 * [zaman, değer] noktalarından geçen monoton kübik eğri (Fritsch–Carlson).
 * Hız süreklidir; kamera noktalar arasında ne durur ne geri kaçar.
 */
export function track(points: [number, number][]): Track {
  const n = points.length;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const m: number[] = [d[0]];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m.push(0);
    else {
      const w1 = 2 * (xs[i + 1] - xs[i]) + (xs[i] - xs[i - 1]);
      const w2 = xs[i + 1] - xs[i] + 2 * (xs[i] - xs[i - 1]);
      m.push((w1 + w2) / (w1 / d[i - 1] + w2 / d[i]));
    }
  }
  m.push(d[n - 2]);
  return (t) => {
    if (t <= xs[0]) return ys[0];
    if (t >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (t > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const s = (t - xs[i]) / h;
    const s2 = s * s;
    const s3 = s2 * s;
    return (
      (2 * s3 - 3 * s2 + 1) * ys[i] +
      (s3 - 2 * s2 + s) * h * m[i] +
      (-2 * s3 + 3 * s2) * ys[i + 1] +
      (s3 - s2) * h * m[i + 1]
    );
  };
}

/** Büyütme oranları için: logaritmada yürür, böylece "içeri girme" hızı göze sabit gelir. */
export function zoomTrack(points: [number, number][]): Track {
  const t = track(points.map(([x, y]) => [x, Math.log(y)]));
  return (x) => Math.exp(t(x));
}

/**
 * Tek nefeslik hareket: yavaş kalkar, sabit hızla akar, yumuşak durur. x: geçen süre, dönen: alınan yol (0..1).
 * up, down: hızlanmanın ve yavaşlamanın süredeki payı. Büyütmenin logaritmasına uygulanınca her eşit kaydırma aynı oranda büyütür.
 */
export function glide(x: number, up: number, down: number): number {
  const v = 1 / (1 - (up + down) / 2);
  const rise = (k: number) => k * k * k * (1 - k / 2);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (x < up) return v * up * rise(x / up);
  if (x > 1 - down) return 1 - v * down * rise((1 - x) / down);
  return v * (x - up / 2);
}

export type Pt = { x: number; y: number };

/**
 * Kritik sönümlü yay: hedefe, hızı hiç sıçramadan ve aşmadan yetişir. lag: geriden izleme süresi (ms).
 * Kaydırma kesik adımlarla gelse de hareket süreklidir; kare süresi ne olursa olsun sonuç aynıdır.
 */
export class Spring {
  at = 0;
  private v = 0;
  jump(to: number) {
    this.at = to;
    this.v = 0;
  }
  step(to: number, dt: number, lag: number) {
    const w = 2 / lag;
    const e = this.at - to;
    const k = (this.v + w * e) * dt;
    const f = Math.exp(-w * dt);
    this.at = to + (e + k) * f;
    this.v = (this.v - w * k) * f;
  }
}
