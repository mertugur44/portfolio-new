import { FRUIT_SIZE, type Film, type Mark } from './film';
import { clamp, glide, lerp, ramp, range, type Pt } from './math';
import { APPLE_END, DROP, HOME, LEAVE, READS, rewind, SWAP, WALL_AT } from './timeline';

/** Etiketin eni / boyu (build.py, job_label). */
export const PLATE = 4.452;
/** Etiketin yarı eni ve sol vidasının kenardan payı (etiketin boyu cinsinden; gölgelendiriciyle aynı). */
const HALF = PLATE / 2;
const PIN = 0.2565;
/** Bir logonun en küçük dokunma alanı, CSS pikseli. */
const TOUCH = 48;

/** Örtünün kesimi ve drape-on-frame görselinde altındaki çerçeve; o görselin pikseli. sheet-*.webp bu kesimdir (build.py). */
const SHEET = { x: 300, y: 185, w: 1432, h: 1077, right: 1703 };
const FRAMED = { x: 436, y: 240, w: 1838, h: 1037 };

/** Çayırdan uzaklaşırken açılışın saati bu hızla geri akar; bulutlar SWAP'in iki yanında aynı hızda geçer. */
const CLOUDY = 1.18;
/** Bulutlar, elma dalına varmak üzereyken ROLL sürede (film saati) kamerayı sarar; o ana kadar GATHER kadar uzakta beklerler. */
const GATHER = 0.95;
const ROLL = 0.62;
/** Elma dalına varmak üzere: ilk bulutların kadraja girdiği an. */
const NEARLY = APPLE_END + 0.58;
/** Elmanın dalına vardığı manzara, resmin tamamına kalan yol olarak: geniş ve dikey ekranda. */
const VIEW = [0.13, 0.1];
/** Kapanışta çerçevenin üstünde ve sarkan plakanın altında kalan duvar, ekranın boyuna oran. */
const ABOVE = 0.026;
const BELOW = 0.024;

/** Kapanıştaki duvar: sergi kapalı, ışıklar sönük, tablo örtülü. */
export interface Shut {
  wall: { w: number; h: number; cy: number; ph: number; py: number; mark: number };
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

  private road?: { key: string; meadow: number; all: number; swap: number };
  /**
   * Geri sarmanın yolu: elmanın kabuğundan duvara kadar bütün uzaklaşma, büyütmenin logaritması olarak tek bir çizgidedir.
   * Kamera önce Newton'un okuduğu manzaraya gelir, orada ağırlaşır; sonra bulutların içinde SWAP, ardından çerçeve küçülür.
   * left: resmin tamamına kalan yol (eksi: çerçeveye geçildi). u: açılışın o yere denk düşen anı.
   */
  private way(t: number) {
    const { f } = this;
    const key = `${f.W} ${f.H}`;
    if (this.road?.key !== key) {
      const meadow = Math.log(f.after.last().px / (FRUIT_SIZE * f.meadowH));
      this.road = { key, meadow, all: meadow + Math.log(f.zoomOf(SWAP)), swap: APPLE_END };
      // çayırdan çerçeveye geçilen an
      while (this.gone(this.road.swap) < meadow) this.road.swap += 0.005;
    }
    const { meadow, all, swap } = this.road;
    const gone = this.gone(t);
    const left = meadow - gone;
    // bulutlar SWAP'in iki yanında aynı hızda geçer
    if (left >= 0) return { left, u: Math.min(3.93, SWAP + left * CLOUDY + GATHER * (this.f.reduced ? 1 : 1 - ramp(t, swap - ROLL, swap - 0.01))) };
    let [a, b] = [0, SWAP];
    for (let i = 0; i < 30; i++) {
      const m = (a + b) / 2;
      if (Math.log(f.zoomOf(m)) < all - gone) a = m;
      else b = m;
    }
    return { left, u: t >= WALL_AT ? 0 : Math.min(b, SWAP - 1e-6) };
  }

  /** t anına kadar alınan yol. */
  private gone(t: number) {
    const { meadow, all } = this.road!;
    const { back, out } = rewind(t);
    const view = meadow - VIEW[this.f.tall ? 1 : 0];
    return view * back + (all - view) * out;
  }

  /**
   * Son karenin yerleşimi: girişteki duvarın aynısı. Yalnız dik sarkan plaka kadraja sığsın diye biraz yukarı çıkar ve sığdığı kadar küçülür;
   * plakanın çerçeveye uzaklığı da aynı orandadır. Üstte örtünün çerçeveden kıvrıldığı yer görünür.
   */
  private wall() {
    const { open } = this.f;
    const base = this.f.hanging();
    const all = base.py - base.cy + base.h / 2 + base.ph * (PLATE - PIN);
    const g = Math.min(1, (open * (1 - ABOVE - BELOW)) / all);
    const h = base.h * g;
    const top = open * ABOVE;
    return { g, w: base.w * g, h, cy: top + h / 2, ph: base.ph * g, mark: base.mark * g, py: top + h / 2 + (base.py - base.cy) * g };
  }

  /**
   * Logoların durduğu yer: plakanın boşalttığı alanın ortası, sarkan plakanın sağı. CSS pikseli.
   * Küçük ekranda her logoya 48 piksel düşsün diye alan genişler; logolar yine ortada sıkı durur (globals.css, --in).
   */
  get shelf() {
    const { ph, mark, py } = this.wall();
    const { W, scale } = this.f;
    const h = mark / scale;
    const mid = W / 2 / scale;
    const w = Math.max(h * 2.74, 3 * TOUCH);
    const inward = clamp(w / 3 - h * 0.9133, 0, w / 6 - h * 0.29);
    const first = w / 6 + inward - h * 0.29;
    // çok basık ekranda logolar sarkan plakaya değmesin
    const x = Math.max(mid + h * 0.38 - w / 2, mid + (ph / scale) * (PIN + 0.5 - HALF) + h * 0.44 - first);
    return { x, y: py / scale, w, h };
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
      plate: 0.68,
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
    const { x, h } = this.shelf;
    const ph = this.wall().ph / this.f.scale;
    const a = this.f.reduced ? Math.PI / 2 : this.swing.a;
    // dik sarkarken logolara değmez; kesim kalkar ki dokunma alanları tam kalsın
    if (Math.abs(a - Math.PI / 2) < 0.04) return 'none';
    const c = Math.cos(a) * ph;
    const s = Math.sin(a) * ph;
    const px = this.f.W / 2 / this.f.scale + ph * (PIN - HALF) - x;
    const py = h / 2;
    const at = (u: number, v: number) => `${(px + u * c - v * s).toFixed(1)}px ${(py + u * s + v * c).toFixed(1)}px`;
    const end = 2 * HALF - PIN;
    const corners = [at(-PIN, -0.5), at(end, -0.5), at(end, 0.5), at(-PIN, 0.5), at(-PIN, -0.5)];
    return `polygon(evenodd, -50vw -50vh, 100vw -50vh, 100vw 100vh, -50vw 100vh, -50vw -50vh, ${corners.join(', ')})`;
  }

  draw(t: number) {
    const { f } = this;
    const { left, u } = this.way(t);
    if (left >= 0) this.meadow(t, left, u);
    else {
      const s = this.shut(t);
      f.earth(u, s, () => this.sheet(u, s));
      if (u < 0.3) this.dust(t);
    }
    // elma dalına birkaç milimetre kala bulutlar önce köşelerden süzülür, sonra kamerayı sarar
    const come = ramp(t, NEARLY, NEARLY + 0.3);
    if (left >= 0 && !f.reduced) f.corners(0.85 - 1.35 * come, 0.9 * ramp(come, 0, 0.3));
    if (u > 1.25 && u < 3.3) f.clouds(u);
  }

  /**
   * Çerçevenin üstüne atılmış toz örtüsü, drape-on-frame görselindeki yerinde: üst kenardan kıvrılır, çapraz iner,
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
    gl.uniform4f(p.u('uLamp'), W / 2 + wall.mark * 0.4 * zoom, cy + (wall.py - wall.cy) * zoom, wall.mark * 3.2 * zoom, 0.16 * s.lit);
    f.fill();
  }

  /** Kabuktan geri çekiliş; elma Newton'un başına çarptığı andadır, oradan kalkıp yaprakların altındaki yerine oturur. */
  private meadow(t: number, left: number, u: number) {
    const { f } = this;
    const { W, H, reduced } = f;
    // kamerayla birlikte kalkar, dalına yumuşakça oturur
    const r = range(t, LEAVE, HOME);
    const low = reduced && t >= READS ? 0 : 1 - glide(r, 0.36, 0.46);
    // elma bize yakındır, çayır uzakta: açılışta kameraya geldiği gibi, elma hızla küçülürken çayır ağır ağır uzaklaşır.
    // Kamera resme iki kattan fazla girmediği için arka plan net kalır; elma dalına yaklaştıkça ikisi aynı düzleme oturur
    const x = Math.max(0, left - 0.2);
    const ahead = 0.9 * (x - 0.32 * (1 - Math.exp(-x / 0.32)));
    f.close = Math.exp(left - ahead);
    if (ahead > 0) {
      const from = f.after.last();
      const goal = f.fruit(u, low);
      const px = goal.px * Math.exp(ahead);
      const s = px / from.px;
      const w = 1 - ramp(left, 0.7, 3.6);
      const at = {
        x: lerp(W / 2 + (from.at.x - W / 2) * s, goal.at.x, w),
        y: lerp(H / 2 + (from.at.y - H / 2) * s, goal.at.y, w),
      };
      f.newton(u, { to: at, low, bare: true });
      f.apple(at, px, goal.rot, 1 - ramp(-left, -3.2, -1.6), 0, 1, 0.25 * (1 - ramp(-left, -4.4, -2.4)), goal.kin * w);
    } else f.newton(u, { low, air: ramp(t, READS - 0.45, READS - 0.15) * (1 - ramp(t, READS + 0.2, READS + 0.4)), shake: reduced ? 0 : 0.7 * ramp(r, 0.86, 0.97) * (1 - ramp(t, HOME, HOME + 0.12)) });
    if (!reduced) this.leaves(r, u);
  }

  /** Elmayla birlikte yerden dala dönen yaprak ve çimen kırıntıları. */
  private leaves(k: number, u: number) {
    const { f } = this;
    const { H, seeds, time } = f;
    const on = ramp(k, 0, 0.15) * (1 - ramp(k, 0.8, 1));
    if (on <= 0) return;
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
