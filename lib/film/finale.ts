import type { Film, Mark } from './film';
import { clamp, lerp, ramp, range, type Pt } from './math';
import { APPLE_END, CONTACT_AT, DIM, DRAPE, HANG, HIT, SWAP, T } from './timeline';

/** Kapanmış serginin duvarı: açılıştaki tablonun daha küçük, altında iletişime yer bırakan hali. */
export interface Shut {
  wall: { w: number; h: number; cy: number; ph: number; py: number };
  /** Tablonun açılıştakine göre boyu. */
  g: number;
  /** Duvarın, tablonun ve plakanın aydınlığı; açılışta hepsi 1. */
  lamp: number;
  paint: number;
  plate: number;
  /** Plakanın eğikliği (radyan) ve üstündeki zayıf ışık. */
  tilt: number;
  pool: number;
}

/** Elmadan çıkış, zamanın geri akışı ve kapanan sergi. Çizim araçlarını Film'den alır. */
export class Finale {
  constructor(private f: Film) {}

  /** Newton'un başındaki aydınlanma: elma geri kalkınca kitabına döner. */
  awake(t: number) {
    return T.back(t) > 3.84;
  }

  /** Son karenin yerleşimi, ekran pikseli. Tablo, plaka ve iletişim üst üste binmeden sığar. */
  private wall() {
    const { W, H, tall, open } = this.f;
    const o = open;
    const w = tall ? W * 0.84 : Math.min(W * 0.64, o * 1.2);
    const h = o * (tall ? 0.49 : 0.57);
    const cy = o * (tall ? 0.04 : 0.038) + h / 2;
    const ph = tall ? Math.min(o * 0.088, W * 0.19) : Math.min(o * 0.104, W * 0.1);
    const g = tall ? 0.86 : Math.min(h / (H * 0.805), 0.72);
    return { w, h, cy, ph, py: cy + h / 2 + ph * (tall ? 0.95 : 0.98), g };
  }

  /** İletişim satırlarının üst kenarı, CSS pikseli. Eğik plakanın en alt köşesinin altında kalır. */
  get contactTop() {
    const w = this.wall();
    return (w.py + w.ph * (this.f.tall ? 1.12 : 1.22)) / this.f.scale;
  }

  private shut(t: number): Shut {
    const { time, reduced } = this.f;
    const { g, ...wall } = this.wall();
    const dim = ramp(t, DIM[0], DIM[1]);
    // kamera durunca plaka tek vidada sallanır, gitgide yavaşlar; sonra belli belirsiz sürer
    const k = Math.max(0, t - 20.98);
    const swing = reduced ? 0 : 0.085 * Math.exp(-k * 4.2) * Math.cos(k * 15) + 0.0065 * Math.sin(time * 1.25) + 0.003 * Math.sin(time * 2.1 + 1);
    return {
      wall,
      g,
      lamp: lerp(0.62, 0.36, dim),
      paint: lerp(0.68, 0.45, dim),
      plate: lerp(0.86, 0.94, dim),
      tilt: 0.145 + swing,
      pool: lerp(0.3, 0.62, dim),
    };
  }

  /** İletişim yazılarının görünürlüğü. Yerlerini sayfa düzeni verir. */
  marks(t: number, k: number): Mark[] {
    return CONTACT_AT.map((at) => ({ x: 0, y: 0, a: k * ramp(t, at, at + 0.12) }));
  }

  draw(t: number) {
    const { f } = this;
    const u = T.back(t);
    if (u >= SWAP) this.meadow(t, u);
    else {
      const s = this.shut(t);
      f.earth(u, s);
      if (t > DRAPE[0]) this.drape(t, s);
      if (u < 0.3) this.dust(t, s);
    }
    if (u > 1.25 && u < 3.3) f.clouds(u);
  }

  /** Kabuktan geri çekiliş, havada asılı elma ve dalına dönüşü. */
  private meadow(t: number, u: number) {
    const { f } = this;
    const { W, H } = f;
    const goal = f.fruit(u);
    if (t >= HANG) {
      // yükselirken az önce durduğu yerlerde izi kalır: zaman geri akar
      const pace = ramp(t, HANG, HANG + 0.07) * range(u, 3.5, 3.62);
      f.newton(u, { echo: pace });
      this.leaves(t, u);
      return;
    }
    const from = f.after.last();
    const e = ramp(t, APPLE_END, HANG - 0.02);
    const px = Math.exp(lerp(Math.log(from.px), Math.log(goal.px), e));
    const s = px / from.px;
    const near: Pt = { x: W / 2 + (from.at.x - W / 2) * s, y: H / 2 + (from.at.y - H / 2) * s };
    const w = ramp(e, 0.35, 1);
    const at = { x: lerp(near.x, goal.at.x, w), y: lerp(near.y, goal.at.y, w) };
    // elma önde, çayır arkada: ikisi ayrı hızla uzaklaşır
    f.newton(u, { zoom: (px / goal.px) ** 0.42, to: at, bare: true });
    f.apple(at, px, goal.rot * w, 1 - ramp(e, 0.5, 1), 0, 1, 0.25 * (1 - ramp(e, 0.1, 0.8)));
  }

  /** Elmayla birlikte yerden dala dönen yaprak ve çimen kırıntıları. */
  private leaves(t: number, u: number) {
    const { f } = this;
    const { H, seeds, time } = f;
    const on = ramp(t, HANG - 0.02, HANG + 0.08) * range(u, 3.1, 3.4);
    if (on <= 0) return;
    const k = range(u, HIT, 3.42);
    for (let i = 0; i < 70; i++) {
      const q = i * 5;
      const go = clamp(k * 1.5 - seeds[q] * 0.5);
      const a = f.meadowAt(u, 0.333 + (seeds[q + 1] - 0.5) * lerp(0.3, 0.15, go), lerp(0.93 - 0.12 * seeds[q + 2], 0.33 - 0.14 * seeds[q + 2], go ** 1.4));
      const sway = Math.sin(go * 9 + i + time * 0.6) * H * 0.012;
      f.put(a.x + sway, a.y, (3 + 4.5 * seeds[q + 3]) * (H / 900), on * Math.sin(Math.PI * clamp(go, 0.04, 0.97)) * 0.85, i % 3 ? [0.62, 0.66, 0.3] : [0.86, 0.7, 0.36]);
    }
    f.dots();
  }

  /** Beyaz örtü: yukarıdan süzülür, çerçevenin üstüne oturur, eteği bir an sonra yerleşir. */
  private drape(t: number, s: Shut) {
    const { f } = this;
    const { gl, W } = f;
    const { w, h, cy, ph } = s.wall;
    const k = range(t, DRAPE[0], DRAPE[1]);
    const fall = 1 - (1 - k) ** 2.1;
    // eteğin eğimi Dünya'nın ortasından geçer: yarısı örtülü, yarısı açık
    const width = w * 0.88;
    const height = h * 0.85;
    const mid = W / 2 - w * 0.527 + width / 2;
    const top = cy - h / 2 - ph * 0.1;
    const y = lerp(-height * 1.12, top, fall);
    // inerken hava eteğini kaldırır, yerine gelince biraz uzayıp toparlanır
    const settle = range(t, DRAPE[1] - 0.12, DRAPE[1] + 0.2);
    const air = (1 - ramp(k, 0.55, 1)) * ramp(k, 0, 0.15) + 0.35 * Math.sin(Math.PI * settle) * (1 - settle);
    const p = f.use('drape');
    f.bind(p, 'uTex', f.tex.drape, 0);
    f.bind(p, 'uDabs', f.tex.dabs, 1);
    gl.uniform2f(p.u('uAt'), mid, y);
    gl.uniform2f(p.u('uSize'), width, height);
    gl.uniform1f(p.u('uAir'), air);
    gl.uniform1f(p.u('uDrop'), t * 9);
    gl.uniform1f(p.u('uLong'), 1 - 0.16 * air + 0.02 * Math.sin(Math.PI * settle));
    gl.uniform1f(p.u('uLight'), s.paint * 1.02);
    f.box(mid, y + height * 0.5, width * 1.15, height * 1.3, () => f.fill());
  }

  /** Kapanmış salonda süzülen toz; örtü oturunca bir an yoğunlaşır. */
  private dust(t: number, s: Shut) {
    const { f } = this;
    const { W, H, seeds, time } = f;
    const fr = (x: number) => x - Math.floor(x);
    const on = ramp(t, 21.11, 21.36);
    const puff = ramp(t, DRAPE[1] - 0.1, DRAPE[1] + 0.02) * (1 - ramp(t, DRAPE[1] + 0.15, DRAPE[1] + 0.5));
    const { w, h, cy } = s.wall;
    for (let i = 0; i < 170; i++) {
      const q = i * 5;
      const thick = i > 80;
      const v = fr(seeds[q] - time * 0.006 * (0.3 + seeds[q + 1]));
      const x = thick ? W / 2 + (seeds[q + 2] - 0.62) * w * 1.1 : seeds[q + 2] * W;
      const y = thick ? cy + (seeds[q + 3] - 0.5) * h * 1.15 - (t - DRAPE[1]) * H * 0.06 : v * H * 0.8;
      const lit = Math.exp(-(((x - W / 2) / (w * 0.6)) ** 2));
      const tw = 0.5 + 0.5 * Math.sin(time * (0.4 + seeds[q + 1]) + i);
      f.put(x + Math.sin(time * 0.2 + i) * H * 0.006, y, (1.7 + 2.4 * seeds[q + 4]) * (H / 900), on * lit * tw * (thick ? 0.4 * puff : 0.26 * s.lamp) * (thick ? 1 : 1.4), [1, 0.92, 0.78]);
    }
    f.dots();
  }
}
