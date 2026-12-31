import type { Film, Mark } from './film';
import { clamp, lerp, ramp, range, type Pt } from './math';
import { APPLE_END, DROP, HANG, HOME, HOVER, SWAP, T, WALL_AT } from './timeline';

/** Plakanın enine göre yarısı ve sol vidasının kenardan payı (plaka boyu cinsinden; gölgelendiriciyle aynı). */
const HALF = 1.75;
const PIN = 0.2;

/** Örtünün kesimi ve 15 numaralı görselde altındaki çerçeve; o görselin pikseli. sheet-*.webp bu kesimdir (build.py). */
const SHEET = { x: 300, y: 185, w: 1432, h: 1077, right: 1703 };
const FRAMED = { x: 436, y: 240, w: 1838, h: 1037 };

/** Kapanıştaki duvar: sergi kapalı, ışıklar sönük, tablo örtülü. */
export interface Shut {
  wall: { w: number; h: number; cy: number; ph: number; py: number };
  /** Tablonun girişteki boyuna oranı. */
  g: number;
  /** Duvarın, tablonun, çerçevenin ve plakanın aydınlığı; girişte hepsi 1. */
  lamp: number;
  paint: number;
  gold: number;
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
    return T.back(t) > 3.9;
  }

  /**
   * Son karenin yerleşimi: girişteki tablo, ona olabildiğince yakın boyda. Üstte örtünün çerçeveden kıvrıldığı yer görünür;
   * altta dik sarkan plakanın yalnız boş ucu kadrajdan taşar, isim ve logolar içeride kalır.
   */
  private wall() {
    const { open } = this.f;
    const base = this.f.hanging();
    const g = 0.925;
    const h = base.h * g;
    const ph = base.ph * g;
    const top = open * 0.02;
    return { g, w: base.w * g, h, cy: top + h / 2, ph, py: top + h + open * 0.006 + ph * 0.5 };
  }

  /** Logoların durduğu yer: plakanın boşalttığı alan, sarkan plakanın sağı. CSS pikseli. */
  get shelf() {
    const { ph, py } = this.wall();
    const { W, scale } = this.f;
    return { x: (W / 2 + ph * (PIN + 0.56 - HALF)) / scale, y: py / scale, w: (ph * (2 * HALF - PIN - 0.56)) / scale, h: ph / scale };
  }

  /** Plaka gerçek zamanda savrulur: vida düşünce ağırlığıyla iner, tek vidada sallanıp dik durulur. */
  private swing = { a: 0, v: 0, since: 0, lit: 0 };
  /** Perde kapalıyken vida bekler; düşüşü görülsün. */
  held = false;
  step(t: number, dt: number) {
    if (this.held) return;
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
      lamp: 0.42,
      paint: 0.4,
      gold: 0.34,
      plate: 0.4,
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
      f.earth(u, s, () => this.sheet(u, s));
      if (u < 0.3) this.dust(t);
    }
    if (u > 1.25 && u < 3.3) f.clouds(u);
  }

  /**
   * Çerçevenin üstüne atılmış toz örtüsü, 15 numaralı görseldeki yerinde: üst kenardan kıvrılır, çapraz iner,
   * sol alt köşe altından görünür. Kamera tablodan çıkarken örtü önünden sola çekilmiş gibi kadraja girer.
   */
  private sheet(u: number, s: Shut) {
    const { f } = this;
    const { gl, W, H, tall } = f;
    const { wall } = s;
    const sy0 = wall.h / FRAMED.h;
    // dar ekranda kumaş ezilmesin: dikeyde tablonun üst yarısını örter
    const sx = tall ? (0.93 * wall.w) / (SHEET.right - FRAMED.x) : Math.max(wall.w / FRAMED.w, 0.92 * sy0);
    const sy = tall ? Math.min(sy0, sx * 1.55) : sy0;
    const zoom = f.zoomOf(u);
    const near = zoom * (1 + 0.8 * ramp(u, 0.35, 1.2));
    const cx = W / 2 - W * 0.42 * range(u, 0.35, 1) ** 1.3 * near;
    const cy = lerp(wall.cy, H / 2, ramp(u, 0, 1.2));
    const p = f.use('sheet');
    f.bind(p, 'uTex', f.tex.sheet, 0);
    const x = cx + (-wall.w / 2 + (SHEET.x - FRAMED.x) * sx) * near;
    const y = cy + (-wall.h / 2 + (SHEET.y - FRAMED.y) * sy) * near;
    const w = SHEET.w * sx * near;
    const h = SHEET.h * sy * near;
    if (x + w * 1.1 < 0) return;
    gl.uniform4f(p.u('uBox'), x, y, w, h);
    gl.uniform1f(p.u('uUnit'), wall.h * near);
    gl.uniform1f(p.u('uGlow'), 0.25);
    gl.uniform4f(p.u('uLamp'), W / 2 + wall.ph * 0.4 * zoom, cy + (wall.py - wall.cy) * zoom, wall.ph * 3.2 * zoom, 0.16 * s.lit);
    f.fill();
  }

  /** Elmanın yükselişi (0..1): kendi temposuyla çıkar, kamera uzaklaşırken de sürer, yavaşlayarak yerine oturur. */
  private rise(t: number) {
    // hareketi azalt açıkken ara duruşta havada kalmaz
    if (this.f.reduced) return t > HANG + 0.1 ? 1 : 0;
    return ramp(t, HANG, HOME);
  }

  /** Kabuktan geri çekiliş, havada asılı elma ve dalına dönüşü. */
  private meadow(t: number, u: number) {
    const { f } = this;
    const { W, H } = f;
    const low = HOVER * (1 - this.rise(t));
    const goal = f.fruit(u, low);
    if (t >= HANG) {
      f.newton(u, { low, shake: f.reduced ? 0 : 0.7 * ramp(t, HOME - 0.2, HOME - 0.06) * (1 - ramp(t, HOME - 0.04, HOME + 0.1)) });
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
    f.newton(u, { zoom: (px / goal.px) ** 0.42, to: at, low, bare: true });
    f.apple(at, px, 0, 1 - ramp(e, 0.5, 1), 0, 1, 0.25 * (1 - ramp(e, 0.1, 0.8)), goal.kin * w);
  }

  /** Elmayla birlikte yerden dala dönen yaprak ve çimen kırıntıları. */
  private leaves(t: number, u: number) {
    const { f } = this;
    const { H, seeds, time } = f;
    const on = ramp(t, HANG - 0.02, HANG + 0.08) * range(u, 2.95, 3.3);
    if (on <= 0) return;
    const k = range(t, HANG, HOME - 0.08);
    for (let i = 0; i < 70; i++) {
      const q = i * 5;
      const go = clamp(k * 1.5 - seeds[q] * 0.5);
      const a = f.meadowAt(u, 0.333 + (seeds[q + 1] - 0.5) * lerp(0.3, 0.15, go), lerp(0.93 - 0.12 * seeds[q + 2], 0.44 - 0.08 * seeds[q + 2], go ** 1.4));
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
