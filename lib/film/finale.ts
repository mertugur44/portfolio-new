import type { Film, Mark } from './film';
import { clamp, lerp, ramp, range, type Pt } from './math';
import { APPLE_END, DROP, HANG, HIT, LIGHTS_OUT, LOGOS, SWAP, T } from './timeline';

/** Elmanın geri takıldığı yer (çayır resminde): kalın dalın altı. */
const HOOK: Pt = { x: 0.3325, y: 0.4812 };
/** Plakanın tek vidada asılı kaldığı açı (radyan). */
const LEAN = 0.349;

/** Kapanıştaki duvar: girişteki tablonun biraz geriden görünüşü. */
export interface Shut {
  wall: { w: number; h: number; cy: number; ph: number; py: number };
  /** Tablonun girişteki boyuna oranı. */
  g: number;
  /** Duvarın, tablonun ve plakanın aydınlığı; girişte hepsi 1. */
  lamp: number;
  paint: number;
  plate: number;
  /** Duvarın sol ve sağ yanındaki ışıklar. */
  side: [number, number];
  /** Plakanın eğikliği (radyan) ve üstünde kalan sıcak ışık. */
  tilt: number;
  pool: number;
  /** Düşen vida: yerinden ne kadar uzakta (plaka boyu cinsinden). */
  screw: Pt & { turn: number };
}

/** Elmadan çıkış, zamanın geri akışı ve kapanan sergi. Çizim araçlarını Film'den alır. */
export class Finale {
  constructor(private f: Film) {}

  /** Newton'un başındaki aydınlanma: elma geri kalkınca kitabına döner. */
  awake(t: number) {
    return T.back(t) > 3.84;
  }

  /** Son karenin yerleşimi: girişteki tablo, aynı oranlarla biraz küçük; altında savrulan plakaya ve logolara yer kalır. */
  private wall() {
    const { tall, open } = this.f;
    const base = this.f.hanging();
    const g = tall ? 0.81 : 0.8;
    const h = base.h * g;
    const cy = open * (tall ? 0.034 : 0.03) + h / 2;
    return { g, w: base.w * g, h, cy, ph: base.ph, py: cy + h / 2 + base.ph * 0.5 + open * 0.024 };
  }

  /** Logoların ortası, CSS pikseli. */
  get logosAt() {
    const w = this.wall();
    // plakanın sarkan köşesiyle ekranın altı arası
    const low = w.py + w.ph * (3.3 * Math.sin(LEAN) + 0.5 * Math.cos(LEAN));
    return lerp(low, this.f.open, 0.47) / this.f.scale;
  }

  /** Plaka gerçek zamanda savrulur: vida düşünce ağırlığıyla iner, tek vidada sallanıp sürtünmeyle durur. */
  private swing = { a: 0, v: 0, since: 0 };
  step(t: number, dt: number) {
    const s = this.swing;
    const loose = t >= DROP;
    let left = Math.min(0.1, dt / 1000);
    s.since = loose ? s.since + left : 0;
    while (left > 0) {
      const h = Math.min(0.004, left);
      left -= h;
      // geri kaydırılınca plaka yerine kalkar, vida geri takılır
      s.v += (loose ? 62 * (LEAN - s.a) - 2.5 * s.v : -120 * s.a - 21 * s.v) * h;
      s.a += s.v * h;
    }
    if (!loose && Math.abs(s.a) + Math.abs(s.v) < 1e-4) s.a = s.v = 0;
  }

  private shut(t: number): Shut {
    const { reduced } = this.f;
    const { g, ...wall } = this.wall();
    // ışıklar birer birer söner: ampul bir an titrer, sonra kararır
    const off = (at: number) => {
      const k = range(t, at, at + 0.13);
      return clamp(1 - k * 1.15 + 0.3 * Math.sin(k * 15) * (1 - k) * k * 3);
    };
    const [l, r, all] = LIGHTS_OUT.map(off);
    const fell = reduced ? (t >= DROP ? 9 : 0) : this.swing.since;
    return {
      wall,
      g,
      side: [l, r],
      lamp: lerp(0.44, 1, all),
      paint: lerp(0.72, 1, all),
      plate: lerp(0.86, 1, all),
      tilt: reduced ? (t >= DROP ? LEAN : 0) : this.swing.a,
      pool: 0.5 * (1 - all),
      screw: { x: 0.35 * fell, y: 9.5 * fell * fell - 0.4 * fell, turn: fell * 9 },
    };
  }

  /** Logoların görünürlüğü: plaka durulmadan belirmezler. */
  marks(t: number, k: number): Mark[] {
    const still = this.f.reduced ? 9 : this.swing.since;
    return LOGOS.map((at, i) => ({ x: 0, y: 0, a: k * ramp(t, at, at + 0.12) * ramp(still, 1.15 + 0.16 * i, 1.6 + 0.16 * i) }));
  }

  draw(t: number) {
    const { f } = this;
    const u = T.back(t);
    if (u >= SWAP) this.meadow(t, u);
    else {
      f.earth(u, this.shut(t));
      if (u < 0.3) this.dust(t);
    }
    if (u > 1.25 && u < 3.3) f.clouds(u);
  }

  /** Kabuktan geri çekiliş, havada asılı elma ve dalına dönüşü. */
  private meadow(t: number, u: number) {
    const { f } = this;
    const { W, H } = f;
    const goal = f.fruit(u, HOOK);
    if (t >= HANG) {
      // yükselirken az önce durduğu yerlerde izi kalır: zaman geri akar
      const pace = ramp(t, HANG, HANG + 0.07) * range(u, 3.5, 3.62);
      f.newton(u, { hook: HOOK, echo: pace, shake: range(u, 3.62, 3.5) * range(u, 3.05, 3.42) });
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
    f.newton(u, { zoom: (px / goal.px) ** 0.42, to: at, hook: HOOK, bare: true });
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
      const a = f.meadowAt(u, 0.333 + (seeds[q + 1] - 0.5) * lerp(0.3, 0.15, go), lerp(0.93 - 0.12 * seeds[q + 2], 0.5 - 0.08 * seeds[q + 2], go ** 1.4));
      const sway = Math.sin(go * 9 + i + time * 0.6) * H * 0.012;
      f.put(a.x + sway, a.y, (3 + 4.5 * seeds[q + 3]) * (H / 900), on * Math.sin(Math.PI * clamp(go, 0.04, 0.97)) * 0.85, i % 3 ? [0.62, 0.66, 0.3] : [0.86, 0.7, 0.36]);
    }
    f.dots();
  }

  /** Duvarın önünde, tablo ışığında süzülen toz. */
  private dust(t: number) {
    const { f } = this;
    const { W, H, seeds, time } = f;
    const fr = (x: number) => x - Math.floor(x);
    const on = ramp(t, DROP - 0.1, DROP + 0.2);
    const { w } = this.wall();
    for (let i = 0; i < 80; i++) {
      const q = i * 5;
      const v = fr(seeds[q] - time * 0.006 * (0.3 + seeds[q + 1]));
      const x = seeds[q + 2] * W;
      const lit = Math.exp(-(((x - W / 2) / (w * 0.6)) ** 2));
      const tw = 0.5 + 0.5 * Math.sin(time * (0.4 + seeds[q + 1]) + i);
      f.put(x + Math.sin(time * 0.2 + i) * H * 0.006, v * H * 0.85, (1.7 + 2.4 * seeds[q + 4]) * (H / 900), on * lit * tw * 0.22, [1, 0.92, 0.78]);
    }
    f.dots();
  }
}
