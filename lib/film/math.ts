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
 * Fare tekerleğinin tıkları. Tarayıcı sayfayı her tıkta kısa bir sıçramayla kaydırıp durur; el de tekerleği üç beş tık çevirip
 * parmağını yeniden yerleştirir. Burada her tıkın yolu span() kadar süreye eşit hızla yayılır: o süre içinde gelen tıklar ve
 * aralarındaki duraklar tek, kesintisiz bir harekete karışır. Başını ve sonunu Spring yumuşatır.
 */
export class Clicks {
  private parts: { by: number; age: number; span: number }[] = [];
  /** Son tıkların anı ve kaydırdığı yol (piksel). */
  private hits: { at: number; px: number }[] = [];
  /** Yakın geçmişteki aralar: el tekerleği çevirip parmağını yeniden yerleştirirken verdiği molalar da buradadır. */
  private gaps: { at: number; ms: number }[] = [];
  /** Elin çevirmeye başladığı ve son moladan döndüğü an. */
  private since = -1e9;
  private paused = -1e9;
  private smooth = -1e9;
  private span = LONE_SPAN;
  /** Yayın gecikmesine eklenen pay (ms): tıklar seyrekleştikçe artar, molaların izini siler. */
  drag = 0;
  private get at() {
    return this.hits.at(-1)?.at ?? -1e9;
  }
  /** Tekerlek olayı geldi (ms). Dokunmatik yüzeyin sürekli adımlarına karışılmaz. */
  hear(e: WheelEvent, now: number) {
    // deltaMode önce okunur: Firefox birimi ancak böyle satır olarak verir
    if (e.ctrlKey || (e.deltaMode === 0 && !e.deltaY)) return;
    if (!clicked(e)) this.smooth = now;
    if (now - this.smooth < 300) this.hits = this.gaps = [];
    else this.hit(now);
  }
  hit(now: number) {
    const gap = now - this.at;
    if (gap > PAUSE) this.paused = now;
    if (gap > REST) {
      this.hits = this.gaps = [];
      this.since = now;
    } else this.gaps = [...this.gaps.filter((g) => now - g.at < RHYTHM), { at: now, ms: gap }];
    this.hits = [...this.hits.filter((h) => now - h.at < MEMORY), { at: now, px: 0 }];
    // ilk tık hemen yanıt verir; el çevirmeyi sürdürdükçe hareket uzun soluklu olur
    const turned = now - this.since;
    const speed = this.hits.reduce((a, h) => a + h.px, 0) / Math.max(400, now - this.hits[0].at);
    const pause = Math.max(...this.gaps.map((g) => g.ms), 0);
    // mola henüz görülmediyse geleceği varsayılır; yoksa film her yeni çevirişin ilk molasında durur
    const longest = pause <= PAUSE && now - this.paused < STROKE ? LIKELY : pause;
    // hareket, elin son verdiği en uzun molayı da örter; aralıksız çeviren el ise geride bekletilmez
    const calm = Math.max(clamp(speed > 0 ? TRAIL / speed : LONG, SHORT, LONG), longest > PAUSE ? Math.min(LONGEST, longest * 1.4) : 0);
    this.span = lerp(LONE_SPAN, calm, ramp(turned, 0, 150));
    // el hızlanınca yolda olan tıklar da yeni süreye sığar; birikip geride kalmaz
    for (const p of this.parts) if (p.span - p.age > this.span) this.squeeze(p, this.span);
  }
  private squeeze(p: { by: number; age: number; span: number }, ms: number) {
    p.by *= 1 - p.age / p.span;
    p.age = 0;
    p.span = ms;
  }
  /** Sayfa şu an tekerlekle mi kayıyor? */
  turning(now: number) {
    return now - this.at < 400;
  }
  /** Sayfanın bu karede tekerlekle kaydığı yol: pay ve piksel olarak. */
  add(by: number, px: number) {
    if (!by) return;
    const hit = this.hits.at(-1);
    if (hit) hit.px += Math.abs(px);
    // yön değişince eski yönün kalanı beklenmez
    for (const p of this.parts) if (p.by * by < 0 && p.span - p.age > TURN) this.squeeze(p, TURN);
    this.parts.push({ by, age: 0, span: this.span });
  }
  /** Süreyi ilerletir; sayfanın gittiği ama kameranın henüz almadığı yolu verir. */
  step(dt: number) {
    let left = 0;
    for (const p of this.parts) left += p.by * Math.max(0, 1 - (p.age += dt) / p.span);
    this.parts = this.parts.filter((p) => p.age < p.span);
    this.drag += ((this.busy ? Math.max(30, this.span * 0.18) : 0) - this.drag) * (1 - Math.exp(-dt / 120));
    return left;
  }
  get busy() {
    return this.parts.length > 0;
  }
  clear() {
    this.parts = [];
  }
}
/** Bir tıkın yayıldığı süre (ms): tek tıkta; sakin, çok seyrek ve hızlı çevirmede. TRAIL: kameranın elden en çok kaldığı yolun iki katı (piksel). */
const LONE_SPAN = 520;
const LONG = 620;
const LONGEST = 1150;
const SHORT = 150;
const TRAIL = 600;
const TURN = 110;
/** Hızın ve ritmin ölçüldüğü süreler; PAUSE'dan uzun ara moladır, REST'ten uzunu elin tekerleği bıraktığı anlamına gelir (ms). */
const MEMORY = 900;
const RHYTHM = 2200;
const PAUSE = 200;
const REST = 1300;
/** Moladan beri STROKE'tan kısa süredir çeviren elin LIKELY kadar mola vereceği varsayılır; daha uzun çeviren aralıksız çeviriyordur (ms). */
const STROKE = 800;
const LIKELY = 450;

/** Olay bir fare tekerleğinin tıkı mı? Bir tık 120 birimdir; dokunmatik yüzey ise ara değerlerle dolu, sürekli adımlar yollar. */
function clicked(e: WheelEvent) {
  if (e.deltaMode !== 0) return true;
  const raw = Math.abs((e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY ?? 0);
  return raw >= 120 && raw % 120 === 0;
}
