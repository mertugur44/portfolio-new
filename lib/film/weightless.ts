import type { TexName } from './assets';
import { BANDS } from './bands';
import { PLANETS, THINGS } from './bodies';
import type { Film, Mark } from './film';
import { clamp, lerp, ramp, range, type Pt } from './math';
import { BURST, DIVE, FALL_IN, GATHER, SKILL_AT, T, TITLE, TOTAL } from './timeline';

const ASPECT = 16 / 9;
/** Elma: gözlemevi resminde ortası, masaya değdiği y ve boyu; dokusunda gövdenin altı ve girilen kabuk noktası. */
const APPLE = { x: 0.5, base: 0.703, size: 0.083, foot: 0.966, skin: [0.5, 0.58] as const };
/** Renk bulutları: her renkten kaç küme. */
const PUFFS = 5;
const BODIES = PLANETS.length + THINGS.length;
const SPARKS = 320;

interface Body {
  x: number;
  y: number;
  size: number;
  alpha: number;
}

/** Tuvale dalış, renk patlaması ve yerçekimsiz gözlemevi. Çizim araçlarını Film'den alır. */
export class Weightless {
  /** Fareyle itilme: konum ve hız (piksel). Önce gezegenler, sonra eşyalar. */
  private push = new Float32Array(BODIES * 4);
  private hand = { x: 0, y: 0, on: false };
  /** Yetenek yazılarının eni ve boyu, CSS pikseli. */
  boxes: [number, number][] = [];

  constructor(private f: Film) {}

  poke(x: number, y: number, on: boolean) {
    this.hand = { x: x * this.f.scale, y: y * this.f.scale, on };
  }

  /** Bir önceki kareden bu yana geçen sürede itilenler yavaşça yerine döner. */
  step(t: number, dt: number) {
    if (t < BURST || t > TOTAL) return;
    const { H } = this.f;
    const { push, hand } = this;
    const s = Math.min(0.05, dt / 1000);
    for (let i = 0; i < BODIES; i++) {
      const q = i * 4;
      let ax = -1.5 * push[q] - 1.7 * push[q + 2];
      let ay = -1.5 * push[q + 1] - 1.7 * push[q + 3];
      if (hand.on && t > 16.5 && t < FALL_IN + 0.2) {
        const b = i < PLANETS.length ? this.planet(t, i) : this.thing(t, i - PLANETS.length);
        const dx = b.x - hand.x;
        const dy = b.y - hand.y;
        const d = Math.hypot(dx, dy) || 1;
        const reach = b.size * (i < PLANETS.length ? 1 : 0.5) + H * 0.09;
        const k = Math.max(0, 1 - d / reach) * H * 0.5;
        ax += (dx / d) * k;
        ay += (dy / d) * k;
      }
      push[q + 2] += ax * s;
      push[q + 3] += ay * s;
      push[q] += push[q + 2] * s;
      push[q + 1] += push[q + 3] * s;
    }
  }

  // ---------------------------------------------------------------- kamera

  /** Gözlemevi kamerası. Sonda elmanın kabuğuna doğru iner. */
  private cam(t: number) {
    const { W, H, tall } = this.f;
    const z = T.obsZ(t);
    const h = Math.max(H, W / ASPECT) * (tall ? 1.2 : 1.02) * z;
    const into = ramp(t, FALL_IN - 0.05, FALL_IN + 0.42);
    const skin = this.skin();
    // dikey ekranda resim üstten hizalanır ki elma yazıların altında kalsın
    const my = Math.min(0.5, H / h / 2);
    const fy0 = tall ? 0.5 / 1.2 : clamp(0.515, my, 1 - my);
    const fx = lerp(0.5, skin.x, into);
    const fy = lerp(fy0, skin.y, into);
    const at = (x: number, y: number): Pt => ({ x: W / 2 + (x - fx) * h * ASPECT, y: H / 2 + (y - fy) * h });
    return { fx, fy, ax: W / 2, ay: H / 2, h, z, dolly: 0.1 * range(t, BURST, FALL_IN) + 0.25 * into, d0: 0.6, shift: 0.7 * (1 - into), at };
  }

  /** Elmaya girilen noktanın gözlemevi resmindeki yeri. */
  private skin(): Pt {
    return { x: APPLE.x + ((APPLE.skin[0] - 0.5) * APPLE.size) / ASPECT, y: APPLE.base + (APPLE.skin[1] - APPLE.foot) * APPLE.size };
  }

  /** Derinliği d olan bir şey, kamera ilerledikçe kaç kat büyür. 0: arkada kaldı. */
  private near(t: number, d: number) {
    const s = 1 - 1 / T.obsZ(t);
    const s0 = 1 - 1 / T.obsZ(FALL_IN);
    return s >= d - 0.012 ? 0 : (d - s0) / (d - s);
  }

  /** Ekrana göre verilen yeri, elmaya doğru ilerleyen kameradan görüldüğü yere taşır. */
  private through(t: number, p: Pt, grow: number): Pt {
    const skin = this.skin();
    const c0 = this.cam(FALL_IN).at(skin.x, skin.y);
    const c = this.cam(Math.max(t, FALL_IN)).at(skin.x, skin.y);
    return { x: c.x + (p.x - c0.x) * grow, y: c.y + (p.y - c0.y) * grow };
  }

  // ---------------------------------------------------------------- gezegenler ve eşyalar

  private home(i: number): Pt & { r: number } {
    const { W, H, tall, scale } = this.f;
    const p = PLANETS[i];
    const r = (tall ? p.sizeTall : p.size) * H;
    if (tall) return { x: p.floatTall[0] * W, y: p.floatTall[1] * H, r };
    // yazı pencerenin dışına taşacaksa gezegen sola çekilir
    const text = (this.boxes[i]?.[0] ?? 0) * scale;
    return { x: Math.min(p.float[0] * W, W * 0.965 - text - r * p.reach - this.gap()), y: p.float[1] * H, r };
  }
  private gap() {
    return this.f.H * (this.f.tall ? 0.011 : 0.018);
  }

  /** Sol yazılarla sağ gezegenler arasında kalan açıklık; ortadaki eşyalar buna sığar. */
  private strip() {
    const { W, H, scale } = this.f;
    let a = W * 0.3;
    let b = W * 0.66;
    PLANETS.forEach((p, i) => {
      const h = this.home(i);
      if (p.float[0] < 0.5) a = Math.max(a, h.x + h.r * p.reach + this.gap() + (this.boxes[i]?.[0] ?? 0) * scale);
      else b = Math.min(b, h.x - h.r * p.reach);
    });
    return { a, w: Math.max(b - a, H * 0.2) };
  }

  private planet(t: number, i: number): Body {
    const { H, time } = this.f;
    const p = PLANETS[i];
    const h = this.home(i);
    const q = i * 4;
    const grow = this.near(t, p.depth);
    const bob = H * 0.006;
    const at = this.through(t, { x: h.x + Math.sin(time * 0.31 + i * 2.1) * bob, y: h.y + Math.cos(time * 0.24 + i * 1.3) * bob }, grow);
    return {
      x: at.x + this.push[q],
      y: at.y + this.push[q + 1],
      size: h.r * grow,
      alpha: grow > 0 ? ramp(t, GATHER[i][0] + 0.3, GATHER[i][1]) * (1 - ramp(grow, 5, 9)) : 0,
    };
  }

  private thing(t: number, i: number): Body & { angle: number; e: number } {
    const { W, H, tall, time } = this.f;
    const g = THINGS[i];
    const cam = this.cam(t);
    const q = (PLANETS.length + i) * 4;
    const e = ramp(t, g.lift[0], g.lift[1]);
    const grow = this.near(t, g.depth);
    const [fx, fy] = tall ? g.floatTall : g.float;
    const gap = g.middle && !tall ? this.strip() : null;
    const size1 = (tall ? g.sizeTall : g.size) * H * (gap ? Math.min(1, gap.w / (H * 0.36)) : 1);
    const x1 = gap ? clamp(gap.a + fx * gap.w, gap.a + size1 * 0.6, gap.a + gap.w - size1 * 0.35) : fx * W;
    const from = cam.at(g.rest[0], g.rest[1] - g.rest[2] / 2);
    // boşta salınma: kalkmadan yoktur, kaydırma dursa da sürer
    const live = ramp(e, 0.02, 0.5);
    const bob = H * 0.013 * live;
    let y1 = fy * H + Math.sin(time * g.sway * 1.7 + i * 1.9) * bob;
    if (g.bump) {
      // kubbeye kadar çıkar, değer ve hafifçe geri iner
      const back = ramp(t, g.bump, g.bump + 0.55);
      y1 += H * 0.05 * back;
    }
    const to = this.through(t, { x: x1 + Math.cos(time * g.sway * 1.3 + i) * bob, y: y1 }, grow || 1);
    // önce yükselir, sonra yana kayar
    const up = 1 - (1 - e) ** 1.35;
    const side = e ** 1.35;
    const turn = g.bump ? g.spin * (ramp(t, g.lift[0], g.bump) - 0.55 * ramp(t, g.bump, g.bump + 0.9)) : g.spin * range(t, g.lift[0] + 0.05, g.lift[1] + 0.7);
    return {
      x: lerp(from.x, to.x, side) + this.push[q],
      y: lerp(from.y, to.y, up) + this.push[q + 1],
      size: lerp(g.rest[2] * cam.h, size1 * (grow || 1), side),
      alpha: grow > 0 ? 1 - ramp(grow, 4, 8) : 0,
      angle: g.tilt + turn + Math.sin(time * g.sway + i * 2.4) * 0.3 * live + this.push[q] / H,
      e,
    };
  }

  /** Yetenek yazısının sol kenarı ve düşey ortası, ekran pikseli. */
  private label(t: number, i: number): Pt {
    const { tall, scale } = this.f;
    const b = this.planet(t, i);
    const p = PLANETS[i];
    const off = b.size * p.reach + this.gap();
    const left = tall && p.sideTall < 0;
    return { x: left ? b.x - off - (this.boxes[i]?.[0] ?? 0) * scale : b.x + off, y: b.y };
  }

  private shown(t: number, i: number) {
    return ramp(t, SKILL_AT[i], SKILL_AT[i] + 0.13) * (1 - ramp(t, FALL_IN - 0.1, FALL_IN + 0.05));
  }
  private asked(t: number) {
    return ramp(t, TITLE[0], TITLE[0] + 0.14) * (1 - ramp(t, TITLE[1] - 0.14, TITLE[1]));
  }

  /** Başlık, sonra altı yetenek yazısı. */
  marks(t: number, k: number): Mark[] {
    const { W, H, scale, tall } = this.f;
    const out: Mark[] = [{ x: W / 2 / scale, y: (H * (tall ? 0.36 : 0.47)) / scale, a: k * this.asked(t), s: lerp(0.96, 1.04, range(t, TITLE[0], TITLE[1])) }];
    PLANETS.forEach((_, i) => {
      const a = k * this.shown(t, i);
      const p = a > 0 ? this.label(t, i) : { x: 0, y: 0 };
      out.push({ x: p.x / scale, y: p.y / scale, a });
    });
    return out;
  }

  // ---------------------------------------------------------------- çizim

  draw(t: number) {
    if (t >= BURST) {
      this.room(t);
      this.apple(t);
      THINGS.map((_, i) => i)
        .sort((a, b) => THINGS[b].depth - THINGS[a].depth)
        .forEach((i) => this.drawThing(t, i));
      PLANETS.forEach((_, i) => this.drawPlanet(t, i));
    }
    this.paint(t);
    this.puffs(t);
    this.sparks(t);
  }

  private room(t: number) {
    const { f } = this;
    const { gl, W, H, scale } = f;
    const p = f.use('observatory');
    const cam = this.cam(t);
    f.plane(p, 'observatory', 'observatoryDepth', cam);
    const calm = ramp(t, 16.5, 17.3) * (1 - ramp(t, FALL_IN, FALL_IN + 0.4));
    gl.uniform1f(p.u('uAmb'), lerp(1.0, 0.72, calm));
    gl.uniform1f(p.u('uTall'), f.tall ? 1 : 0);
    gl.uniform1f(p.u('uUnit'), H);
    const beam = cam.at(0.497, 0.2);
    const foot = cam.at(APPLE.x, APPLE.base);
    gl.uniform4f(p.u('uBeam'), beam.x, beam.y, foot.x, foot.y);
    gl.uniform1f(p.u('uBeamW'), cam.h);
    gl.uniform1f(p.u('uFruit'), APPLE.size * cam.h);
    PLANETS.forEach((_, i) => {
      const b = this.planet(t, i);
      gl.uniform4f(p.u(`uLamp[${i}]`), b.x, b.y, b.size, b.alpha * (1 - ramp(t, FALL_IN, FALL_IN + 0.3)));
      gl.uniform3fv(p.u(`uLight[${i}]`), BANDS[i].light);
      const a = this.shown(t, i);
      const at = a > 0 ? this.label(t, i) : { x: 0, y: 0 };
      const [w, h] = this.boxes[i] ?? [0, 0];
      gl.uniform4f(p.u(`uNote[${i}]`), at.x + (w * scale) / 2, at.y, (w * scale) / 2, (h * scale) / 2);
      gl.uniform1f(p.u(`uShade[${i}]`), a);
    });
    gl.uniform4f(p.u('uNote[6]'), W / 2, H * (f.tall ? 0.36 : 0.47), Math.min(W * 0.42, H * 0.36), H * 0.05);
    gl.uniform1f(p.u('uShade[6]'), this.asked(t));
    f.fill();
  }

  /** Masadaki elma. Her şey uçarken yalnızca o kıpırdamaz. */
  private apple(t: number) {
    const { f } = this;
    const cam = this.cam(t);
    const at = cam.at(APPLE.x, APPLE.base + (0.5 - APPLE.foot) * APPLE.size);
    f.apple(at, APPLE.size * cam.h, 0, 1, 0, 1, 1 - 0.75 * ramp(t, FALL_IN + 0.3, TOTAL - 0.1));
  }

  private drawThing(t: number, i: number) {
    const { f } = this;
    const { gl, W, H, scale } = f;
    const b = this.thing(t, i);
    if (b.alpha <= 0 || b.x + b.size * 1.2 < 0 || b.x - b.size * 1.2 > W || b.y + b.size * 1.2 < 0 || b.y - b.size * 1.2 > H) return;
    // yazının arkasından geçen eşya gölgede kalır
    let dim = 0;
    PLANETS.forEach((_, k) => {
      const a = this.shown(t, k);
      if (a <= 0) return;
      const l = this.label(t, k);
      const [w, h] = this.boxes[k] ?? [0, 0];
      const dx = Math.max(Math.abs(b.x - l.x - (w * scale) / 2) - (w * scale) / 2, 0);
      const dy = Math.max(Math.abs(b.y - l.y) - (h * scale) / 2, 0);
      dim = Math.max(dim, a * (1 - ramp(Math.hypot(dx, dy), b.size * 0.16, b.size * 0.42)));
    });
    const g = THINGS[i];
    const p = f.use('thing');
    f.bind(p, 'uTex', f.tex.objects, 0);
    gl.uniform4f(p.u('uRect'), ...(g.rect as [number, number, number, number]));
    gl.uniform2f(p.u('uAt'), b.x, b.y);
    gl.uniform1f(p.u('uScale'), b.size / g.rect[3]);
    // karton gibi durmasın: ekseninde hafifçe yan döner
    const yaw = Math.sin(f.time * g.sway * 0.8 + i * 1.1) * 0.35 * b.e + 0.2 * b.e * Math.sin(t * 2 + i);
    gl.uniform4f(p.u('uTurn'), Math.cos(b.angle), Math.sin(b.angle), Math.cos(yaw), Math.sin(yaw));
    const moon = this.cam(t).at(0.52, 0.12);
    const l = Math.hypot(moon.x - b.x, moon.y - b.y) || 1;
    gl.uniform2f(p.u('uMoon'), (moon.x - b.x) / l, (moon.y - b.y) / l);
    // ay ışığı huzmesine yaklaştıkça aydınlanır, uzaktakiler odanın loşluğunda kalır
    const beam = Math.exp(-(((b.x - W / 2) / (H * 0.42)) ** 2));
    gl.uniform1f(p.u('uLit'), lerp(0.62, 1.02, beam) * lerp(1.08, 0.86, g.depth) * (1 - 0.5 * dim));
    gl.uniform1f(p.u('uAlpha'), b.alpha);
    const s = b.size * 1.75;
    f.box(b.x, b.y, s, s, () => f.fill());
  }

  private drawPlanet(t: number, i: number) {
    const { f } = this;
    const { gl } = f;
    const b = this.planet(t, i);
    if (b.alpha <= 0) return;
    const pl = PLANETS[i];
    const p = f.use('planet');
    f.bind(p, 'uTex', f.tex.planets, 0);
    f.bind(p, 'uDabs', f.tex.dabs, 1);
    gl.uniform3f(p.u('uSrc'), pl.at[0], pl.at[1], pl.r);
    gl.uniform2f(p.u('uAt'), b.x, b.y);
    gl.uniform1f(p.u('uR'), b.size);
    gl.uniform1f(p.u('uRing'), pl.reach > 1 ? 1 : 0);
    gl.uniform1f(p.u('uSpin'), Math.sin(f.time * pl.spin * 1.6 + i) * 0.42);
    gl.uniform1f(p.u('uRoll'), pl.roll * Math.sin(f.time * 0.35 + i) * 2 + (this.push[i * 4] / f.H) * 1.2);
    gl.uniform1f(p.u('uForm'), ramp(t, GATHER[i][0] + 0.3, GATHER[i][1] + 0.05));
    gl.uniform1f(p.u('uAlpha'), 1 - ramp(this.near(t, pl.depth), 5, 9));
    gl.uniform3fv(p.u('uGlow'), BANDS[i].light);
    const s = b.size * 4.4;
    f.box(b.x, b.y, s, s, () => f.fill());
  }

  /** Yüzümüze patlayan boya: tuvaldeki renk düzeninin kendisi, üzerimize akar ve ortadan açılır. */
  private paint(t: number) {
    const { f } = this;
    const { gl, W, H } = f;
    const grow = range(t, DIVE + 0.1, BURST - 0.05);
    const open = range(t, BURST + 0.02, BURST + 0.62);
    if (grow <= 0 || open >= 1) return;
    const p = f.use('paint');
    f.bind(p, 'uWall', f.tex.wall, 0);
    f.bind(p, 'uDabs', f.tex.dabs, 1);
    f.bind(p, 'uStrokes', f.tex.strokes, 2);
    gl.uniform1f(p.u('uGrow'), grow);
    gl.uniform1f(p.u('uOpen'), open);
    gl.uniform1f(p.u('uRush'), T.rush(t));
    gl.uniform1f(p.u('uHot'), ramp(t, DIVE + 0.18, BURST - 0.1) * (1 - ramp(t, BURST - 0.06, BURST + 0.25)));
    const cam = f.roomCam(Math.min(t, BURST));
    BANDS.forEach((b, i) => {
      gl.uniform3fv(p.u(`uToneA[${i}]`), b.tone[0]);
      gl.uniform3fv(p.u(`uToneB[${i}]`), b.tone[1]);
      gl.uniform3fv(p.u(`uLight[${i}]`), b.light);
      const s = f.spotAt(cam, f.spot(i));
      // renkler tuvaldeki yönlerinde kalır, ekranın dışına kaçmaz
      const dx = s.x - W / 2;
      const dy = s.y - H / 2;
      const k = Math.min(1, (W * 0.36) / Math.max(1, Math.abs(dx)), (H * 0.33) / Math.max(1, Math.abs(dy)));
      gl.uniform2f(p.u(`uSeat[${i}]`), (dx * k) / H, (dy * k) / H);
    });
    f.fill();
  }

  /** Bir renk kümesinin yeri: tuvalden fırlar, üstümüze gelir, döne döne gezegenine toplanır. */
  private puff(t: number, i: number, j: number) {
    const { f } = this;
    const { W, H, tall } = f;
    const n = i * PUFFS + j;
    const rnd = (k: number) => {
      const s = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453;
      return s - Math.floor(s);
    };
    const u = range(t, DIVE + 0.04 + 0.13 * rnd(1), BURST + 0.02);
    const [g0, g1] = GATHER[i];
    if (u <= 0 || t > g1 + 0.06) return null;
    const s = f.spotAt(f.roomCam(DIVE + 0.1), f.spot(i));
    // uzaktan yüze: 1/z ile büyür
    const k = 1 / lerp(2.9, 0.42, u ** 0.85);
    // patlamadan sonra ortadan kenarlara çekilip oda için yer açar
    const clear = ramp(t, BURST - 0.02, BURST + 0.42);
    const a = rnd(2) * 6.283;
    const wide = Math.sqrt(W * H) * (tall ? 1.15 : 1);
    const out = 1 + 0.45 * clear;
    // başlığın durduğu orta açık kalsın diye her küme merkezden uzağa itilir
    const mid = Math.abs(s.x - W / 2) < W * 0.15 ? Math.sign(PLANETS[i].float[0] - 0.5) * 0.22 : 0;
    const ox = (s.x - W / 2) / W + Math.cos(a) * 0.12 + mid;
    const oy = (s.y - H / 2) / H + Math.sin(a) * 0.12;
    const os = ((tall ? 0.42 : 0.4) * clear) / (Math.hypot(ox, oy) || 1);
    const from = {
      x: W / 2 + ((s.x - W / 2) * (0.8 + k * (tall ? 0.42 : 0.3)) + Math.cos(a) * k * wide * 0.13) * out + ox * os * W,
      y: H / 2 + ((s.y - H / 2) * (0.8 + k * (tall ? 0.3 : 0.42)) + Math.sin(a) * k * wide * 0.11) * out + oy * os * H,
    };
    // dağılırken altı renk de kadrajın çevresinde kalır
    from.x = lerp(from.x, W / 2 + clamp(from.x - W / 2, -0.47 * W, 0.47 * W), clear);
    from.y = lerp(from.y, H / 2 + clamp(from.y - H / 2, -0.44 * H, 0.44 * H), clear);
    const big = wide * (0.3 + 0.24 * rnd(3)) * k * lerp(1, 0.66, clear);
    const e = ramp(t, g0 + 0.05 * rnd(4), g1 - 0.08 * rnd(5));
    const to = this.planet(t, i);
    const left = (1 - e) ** 1.25;
    const w = e * (1.1 + rnd(6) * 0.7) * (i % 2 ? -1 : 1);
    const vx = (from.x - to.x) * left;
    const vy = (from.y - to.y) * left;
    const x = to.x + vx * Math.cos(w) - vy * Math.sin(w);
    const y = to.y + vx * Math.sin(w) + vy * Math.cos(w);
    const far = Math.hypot(x - W / 2, y - H / 2) || 1;
    return {
      x,
      y,
      dx: (x - W / 2) / far,
      dy: (y - H / 2) / far,
      size: lerp(big, to.size * (2.6 + 0.9 * rnd(7)), 1 - (1 - e) ** 1.8),
      angle: rnd(8) * 6.283 + (t - DIVE) * (0.35 + 0.7 * rnd(9)) * (j % 2 ? 1 : -1) + e * 2.4,
      alpha: ramp(u, 0, 0.2) * (1 - ramp(t, g1 - 0.2, g1 + 0.05)),
      // başta tuvaldeki boyadan buğu gibi kopar, sonunda dağılıp incelir
      thin: Math.max(0.62 * (1 - ramp(u, 0, 0.5)), 0.46 * clear * (1 - e)),
      blur: 0.026 * ramp(u, 0.1, 0.6) * (1 - ramp(t, BURST, BURST + 0.3)),
      hot: ramp(u, 0, 0.35) * (1 - 0.75 * clear),
      tex: (n * 3 + j) % 5,
    };
  }

  private puffs(t: number) {
    if (t < DIVE || t > GATHER[5][1] + 0.1) return;
    const { f } = this;
    const { gl } = f;
    const p = f.use('puff');
    for (let j = 0; j < PUFFS; j++) {
      for (let i = 0; i < BANDS.length; i++) {
        const b = this.puff(t, i, j);
        if (!b || b.alpha <= 0.01) continue;
        f.bind(p, 'uTex', f.tex[`cloud${b.tex}` as TexName], 0);
        gl.uniform2f(p.u('uAt'), b.x, b.y);
        gl.uniform2f(p.u('uSize'), b.size * 1.25, b.size * 0.9);
        gl.uniform2f(p.u('uTurn'), Math.cos(b.angle), Math.sin(b.angle));
        gl.uniform1f(p.u('uAlpha'), b.alpha);
        gl.uniform1f(p.u('uThin'), b.thin);
        gl.uniform2f(p.u('uDir'), b.dx, b.dy);
        gl.uniform1f(p.u('uBlur'), b.blur);
        gl.uniform1f(p.u('uHot'), b.hot);
        f.bind(p, 'uDabs', f.tex.dabs, 1);
        gl.uniform3fv(p.u('uToneA'), BANDS[i].tone[0]);
        gl.uniform3fv(p.u('uToneB'), BANDS[i].tone[1]);
        gl.uniform3fv(p.u('uLight'), BANDS[i].light);
        const s = b.size * 1.55;
        f.box(b.x, b.y, s, s, () => f.fill());
      }
    }
  }

  /** Patlamada yanımızdan geçen boya zerreleri, sonra ay ışığında süzülen toz. */
  private sparks(t: number) {
    const { f } = this;
    const { W, H, seeds, time } = f;
    const px = H / 900;
    const fr = (x: number) => x - Math.floor(x);
    const burst = ramp(t, DIVE + 0.12, DIVE + 0.35) * (1 - ramp(t, BURST + 0.15, BURST + 0.6));
    if (burst > 0) {
      const go = T.rush(t);
      for (let i = 0; i < SPARKS; i++) {
        const q = i * 5;
        const z = 1 - fr(seeds[q] + go * 0.9);
        const k = 0.16 / (z + 0.03);
        const a = seeds[q + 1] * 6.283;
        const r = (0.12 + 0.5 * seeds[q + 2]) * k * H;
        const x = W / 2 + Math.cos(a) * r * Math.max(1, W / H);
        const y = H / 2 + Math.sin(a) * r;
        const l = BANDS[i % BANDS.length].light;
        f.put(x, y, (2 + 5 * seeds[q + 3]) * k * 1.6 * px, burst * ramp(z, 1, 0.7) * 0.9, [lerp(l[0], 1, 0.35), lerp(l[1], 1, 0.35), lerp(l[2], 1, 0.35)]);
      }
    } else if (t > BURST) {
      const on = ramp(t, BURST + 0.4, BURST + 1) * (1 - ramp(t, FALL_IN + 0.35, FALL_IN + 0.6));
      const cam = this.cam(t);
      for (let i = 0; i < SPARKS; i++) {
        const q = i * 5;
        // yarısı huzmenin içinde, yarısı odada; yerçekimi olmadığından yukarı da süzülürler
        const inBeam = i % 2 === 0;
        const v = fr(seeds[q] + time * 0.004 * (seeds[q + 1] - 0.35) + t * 0.05);
        const wide = inBeam ? lerp(0.05, 0.13, v) : 0.5;
        const u = 0.5 + (seeds[q + 2] * 2 - 1) * wide + Math.sin(time * (0.08 + seeds[q + 3] * 0.12) + i) * 0.008;
        const at = cam.at(u, inBeam ? lerp(0.16, 0.76, v) : v);
        const tw = 0.55 + 0.45 * Math.sin(time * (0.5 + seeds[q + 1] * 1.4) + i);
        const near = seeds[q + 4] ** 6;
        f.put(at.x, at.y, (1.7 + 2.2 * seeds[q + 4] + near * 7) * px * Math.sqrt(cam.z), on * tw * (inBeam ? 0.62 : 0.24) * (1 - near * 0.5) * Math.sin(Math.PI * v), [0.8, 0.88, 1]);
      }
    }
    f.dots();
  }
}
