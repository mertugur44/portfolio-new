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

/**
 * Fare tekerleğinin tıkları. Tarayıcı sayfayı her tıkta kısa bir sıçramayla kaydırıp durur; burada her tıkın yolu,
 * tıkların kendi aralığı kadar süreye eşit hızla yayılır. Biri biterken öbürü başladığı için art arda tıklar tek ve sabit
 * hızlı bir harekete birleşir; tık kesilince hareket en çok bir aralık sonra biter. Hızlanıp yavaşlamasını Spring yumuşatır.
 */
export class Clicks {
  private parts: { by: number; age: number; span: number }[] = [];
  private beat = FIRST_BEAT;
  private at = -1e9;
  private smooth = -1e9;
  private known = false;
  /** Tekerlek olayı geldi (ms). Dokunmatik yüzeyin sürekli adımlarına karışılmaz. */
  hear(e: WheelEvent, now: number) {
    // deltaMode önce okunur: Firefox birimi ancak böyle satır olarak verir
    if (e.ctrlKey || (e.deltaMode === 0 && !e.deltaY)) return;
    if (!clicked(e)) this.smooth = now;
    if (now - this.smooth < 300) this.at = -1e9;
    else this.hit(now);
  }
  hit(now: number) {
    const gap = now - this.at;
    this.at = now;
    // uzun aradan sonraki tık tek başınadır; art arda gelenlerin aralığı ölçülür, tek bir aksama hızı bozmaz
    const alone = gap > ALONE_GAP;
    if (alone) this.beat = FIRST_BEAT;
    else this.beat = lerp(this.beat, clamp(gap, MIN_BEAT, MAX_BEAT), !this.known ? 1 : gap < this.beat ? 0.7 : 0.5);
    this.known = !alone;
    // el hızlanınca yolda olan tıklar da yeni aralığa sığar; birikip geride kalmaz
    for (const p of this.parts) {
      p.by *= 1 - p.age / p.span;
      p.span = Math.min(p.span - p.age, this.beat);
      p.age = 0;
    }
  }
  /** Sayfa şu an tekerlekle mi kayıyor? */
  turning(now: number) {
    return now - this.at < 400;
  }
  /** Sayfanın bu karede tekerlekle kaydığı yol. */
  add(by: number) {
    if (by) this.parts.push({ by, age: 0, span: this.beat });
  }
  /** Süreyi ilerletir; sayfanın gittiği ama kameranın henüz almadığı yolu verir. */
  step(dt: number) {
    let left = 0;
    for (const p of this.parts) left += p.by * Math.max(0, 1 - (p.age += dt) / p.span);
    this.parts = this.parts.filter((p) => p.age < p.span);
    return left;
  }
  get busy() {
    return this.parts.length > 0;
  }
  clear() {
    this.parts = [];
  }
}
/** Tek tıkın süresi ve ölçülen aralığın sınırları (ms). */
const FIRST_BEAT = 260;
const MIN_BEAT = 90;
const MAX_BEAT = 460;
const ALONE_GAP = 700;

/** Olay bir fare tekerleğinin tıkı mı? Bir tık 120 birimdir; dokunmatik yüzey ise ara değerlerle dolu, sürekli adımlar yollar. */
function clicked(e: WheelEvent) {
  if (e.deltaMode !== 0) return true;
  const raw = Math.abs((e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY ?? 0);
  return raw >= 120 && raw % 120 === 0;
}
