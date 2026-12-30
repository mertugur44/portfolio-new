import type { Film, Mark } from './film';
import { clamp, lerp, ramp, range, type Pt } from './math';
import { APPLE_END, DROP, HANG, HIT, SWAP, T, WALL_AT } from './timeline';

/** Elmanın geri takıldığı yer (çayır resminde): kalın dalın altı. */
const HOOK: Pt = { x: 0.3325, y: 0.4812 };
/** Plakanın enine göre yarısı ve sol vidasının kenardan payı (plaka boyu cinsinden; gölgelendiriciyle aynı). */
const HALF = 1.75;
const PIN = 0.2;

/** Kapanıştaki duvar: sergi kapalı, ışıklar sönük, tablo örtülü. */
export interface Shut {
  wall: { w: number; h: number; cy: number; ph: number; py: number };
  /** Tablonun girişteki boyuna oranı. */
  g: number;
  /** Duvarın, tablonun ve plakanın aydınlığı; girişte hepsi 1. */
  lamp: number;
  paint: number;
  plate: number;
  /** Plakanın açısı (radyan); a = 90 derece, tam aşağı. */
  tilt: number;
  /** Logoların yandığı ışık (0..1) ve ortası, plaka boyu cinsinden. */
  lit: number;
  /** Düşen vida: yerinden ne kadar uzakta (plaka boyu cinsinden). */
  screw: Pt & { turn: number };
}

/** Elmadan çıkış, zamanın geri akışı ve kapalı müze. Çizim araçlarını Film'den alır. */
export class Finale {
  constructor(private f: Film) {}

  /** Newton'un başındaki aydınlanma: elma geri kalkınca kitabına döner. */
  awake(t: number) {
    return T.back(t) > 3.84;
  }

  /**
   * Son karenin yerleşimi: girişteki tablo, neredeyse aynı boyda. Dik sarkan plakaya yer kalsın diye
   * kamera uzaklaşmaz, biraz aşağı kayar; çerçevenin üstü kadrajdan taşar.
   */
  private wall() {
    const { open } = this.f;
    const base = this.f.hanging();
    const g = 0.91;
    const h = base.h * g;
    const ph = base.ph * g;
    const py = open * 0.982 - ph * (2 * HALF - PIN);
    return { g, w: base.w * g, h, cy: py - ph * 0.5 - open * 0.016 - h / 2, ph, py };
  }

  /** Logoların durduğu yer: plakanın boşalttığı alan, sarkan plakanın sağı. CSS pikseli. */
  get shelf() {
    const { ph, py } = this.wall();
    const { W, scale } = this.f;
    return { x: (W / 2 + ph * (PIN + 0.56 - HALF)) / scale, y: py / scale, w: (ph * (2 * HALF - PIN - 0.56)) / scale, h: ph / scale };
  }

  /** Plaka gerçek zamanda savrulur: vida düşünce ağırlığıyla iner, tek vidada sallanıp dik durulur. */
  private swing = { a: 0, v: 0, since: 0, lit: 0 };
  step(t: number, dt: number) {
    const s = this.swing;
    const loose = t >= DROP;
    let left = Math.min(0.1, dt / 1000);
    s.since = loose ? s.since + left : 0;
    // ışıklar plaka inerken yanar, yerine kalkarken söner
    s.lit = clamp(s.lit + (loose && (s.a > 0.5 || s.lit > 0.3) ? 1.5 : -4) * left);
    while (left > 0) {
      const h = Math.min(0.004, left);
      left -= h;
      // geri kaydırılınca plaka yerine kalkar, vida geri takılır
      s.v += (loose ? 44 * Math.cos(s.a) - 2.3 * s.v : -90 * s.a - 19 * s.v) * h;
      s.a += s.v * h;
    }
    if (!loose && Math.abs(s.a) + Math.abs(s.v) < 1e-4) s.a = s.v = 0;
  }

  private shut(t: number): Shut {
    const { reduced } = this.f;
    const { g, ...wall } = this.wall();
    const down = t >= DROP;
    const fell = reduced ? (down ? 9 : 0) : this.swing.since;
    return {
      wall,
      g,
      lamp: 0.6,
      paint: 0.8,
      plate: 0.86,
      tilt: reduced ? (down ? Math.PI / 2 : 0) : this.swing.a,
      lit: reduced ? (down ? 1 : 0) : this.swing.lit,
      screw: { x: 0.35 * fell, y: 9.5 * fell * fell - 0.4 * fell, turn: fell * 9 },
    };
  }

  /** Logoların görünürlüğü ve parlaklığı. Baştan beri plakanın arkasındadırlar; onları plaka örter (mask). */
  marks(t: number, k: number): Mark[] {
    const s = this.shut(t);
    const a = t >= DROP && s.tilt > 0.01 ? k : 0;
    return [0, 1, 2].map(() => ({ x: 0, y: 0, a, s: s.lit }));
  }

  /** Plakanın o an örttüğü yer, rafın sol üstüne göre CSS pikseli: logolar yalnız bunun dışında görünür. */
  get mask() {
    const { x, y, h: ph } = this.shelf;
    const a = this.f.reduced ? Math.PI / 2 : this.swing.a;
    const c = Math.cos(a) * ph;
    const s = Math.sin(a) * ph;
    const px = this.f.W / 2 / this.f.scale + ph * (PIN - HALF) - x;
    const py = y - (y - ph / 2);
    const at = (u: number, v: number) => `${(px + u * c - v * s).toFixed(1)}px ${(py + u * s + v * c).toFixed(1)}px`;
    const end = 2 * HALF - PIN;
    const corners = [at(-PIN, -0.5), at(end, -0.5), at(end, 0.5), at(-PIN, 0.5), at(-PIN, -0.5)];
    return `polygon(evenodd, -50vw -50vh, 100vw -50vh, 100vw 100vh, -50vw 100vh, -50vw -50vh, ${corners.join(', ')})`;
  }

  draw(t: number) {
    const { f } = this;
    const u = T.back(t);
    if (u >= SWAP) this.meadow(t, u);
    else {
      const s = this.shut(t);
      f.earth(u, s, () => this.drape(u, s));
      if (u < 0.3) this.dust(t);
    }
    if (u > 1.25 && u < 3.3) f.clouds(u);
  }

  /**
   * Tablonun sol yarısına atılmış toz örtüsü. Üstü ve solu kadrajın dışında kalır, kesik kenarı hiç görünmez.
   * Tablonun önündedir: kamera çekilirken çerçeveden önce, soldan kadraja girer.
   */
  private drape(u: number, s: Shut) {
    const { f } = this;
    const { gl, W, tall } = f;
    const { wall } = s;
    const near = 1 + 0.9 * ramp(u, 0, 1.1);
    const zoom = f.zoomOf(u) * near;
    const cy = lerp(wall.cy, f.H / 2, ramp(u, 0, 1.2));
    const w = Math.max(wall.h * (tall ? 2.7 : 2.35), W * 1.12) * zoom;
    const x = W / 2 - (wall.w * (tall ? 0.03 : 0.035) + W * 0.24 * range(u, 0.04, 1) ** 1.3) * zoom;
    const turn = tall ? 0.66 : 0.35;
    const p = f.use('drape');
    f.bind(p, 'uTex', f.tex.drape, 0);
    f.bind(p, 'uDabs', f.tex.dabs, 1);
    gl.uniform2f(p.u('uAt'), x, cy + (tall ? 0 : 0.03 * wall.h) * zoom);
    gl.uniform2f(p.u('uSize'), w, (w * 9) / 16);
    gl.uniform2f(p.u('uTurn'), Math.cos(turn), Math.sin(turn));
    gl.uniform4f(p.u('uFrame'), W / 2, cy, (wall.w / 2) * f.zoomOf(u), (wall.h / 2) * f.zoomOf(u));
    gl.uniform1f(p.u('uUnit'), wall.h * f.zoomOf(u));
    f.fill();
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
    const on = ramp(t, WALL_AT - 0.15, WALL_AT + 0.15);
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
