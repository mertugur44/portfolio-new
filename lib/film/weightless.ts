import type { TexName } from './assets';
import { BANDS } from './bands';
import { PLANETS, THINGS } from './bodies';
import { CERTS, named, pose, quiet, riseOf, seats, type Seat } from './certificates';
import type { Film, Mark } from './film';
import { clamp, glide, lerp, ramp, range, type Pt } from './math';
import { ALL_AT, ALONE, APPLE_END, BURST, DIVE, FALL_IN, GATHER, LIFT, REVEAL, SKILL_END, STEP, T, TOUR, TOUR_END } from './timeline';

const ASPECT = 16 / 9;
/** Masadaki elma: oda resminde ortası, masaya değdiği y ve boyu; dokusunda gövdenin altı ve girilen kabuk noktası. */
const APPLE = { x: 0.5, base: 0.709, size: 0.082, foot: 0.966, skin: [0.5, 0.58] as const };
/** Kubbenin açıklığının oda resmindeki ortası; gök buraya ortalanır. */
const DOME: Pt = { x: 0.5, y: 0.2 };
/** Renk bulutları: her renkten kaç küme ve kırmızının kaçı ilk gezegene toplanır. */
const PUFFS = 5;
const KEPT = 3;
const BODIES = PLANETS.length + THINGS.length;
const SPARKS = 320;
/** Her gezegene toplanan renkli yıldız tozu. */
const TINTED = 60;
const STARS = 260;
/** Turda kameranın yolu, durak cinsinden: her durakta ağırlaşır ama hiç durmaz, sonunda sönümlenir. */
const EASE = 0.7;
const REST = 0.6;
/** Patlamadan ilk durağa: hikâye yazısı okunurken gezegen çok ağır uzaklaşır, durağın hızına yumuşakça bağlanır. */
const DRIFT = 0.1;
const travel = (t: number) => {
  const x = (t - TOUR) / STEP;
  if (x < 0.5) return 0.5 - (DRIFT * (0.5 - x) + (1 - EASE - DRIFT) * 0.6 * (1 - Math.exp((x - 0.5) / 0.6)));
  if (x < 6) return x + (EASE * Math.sin(2 * Math.PI * x)) / (2 * Math.PI);
  return 6 + REST * (1 - Math.exp((-(x - 6) * (1 + EASE)) / REST));
};
/** Gelen gezegenin kameraya uzaklığı, durağına u kala: durakta 1, yanımızdan geçerken 0. */
const coming = (u: number) => 1 + 0.8 * u - 0.4 * u * u;
/** Durağından ayrılanın uzaklaşma payı: sıradaki gelene kadar yolun çoğunu alır, sonra ağırca sürer. */
const leaving = (u: number) => 0.13 * u + 0.8 * ramp(u, -0.25, 1.05) - 0.8 * ramp(0, -0.25, 1.05);
const CLOSEST = 0.16;
/** Altı gezegen birlikteyken yazının küçülmesi. */
const TOGETHER = 0.75;
/** Eşyaların kendi saati: sertifikalar okunurken havada ağırlaşır, sonra aynı süzülüşü sürdürürler. */
const own = (t: number) => t - glide(range(t, LIFT + 1.45, LIFT + 2.95), 0.3, 0.3);
/** Sertifikalar göğe yükselirken eşyalar da kalkar: hafifler önce ve hızlı, ağırlar arkalarından. LIFT'ten başlangıç ve bitiş. */
const parting = (lift: number): [number, number] => {
  const heavy = range(lift, 0.1, 1.08);
  return [lerp(2.5, 2.56, heavy), lerp(3.1, 3.3, heavy)];
};
/** Göğe çıkan sertifikanın son boyu, karşımızda durduğu boyuna oranla. */
const GONE = 0.075;
/** Üstteki düğmelerin altı, CSS pikseli: geniş ve dikey ekranda. */
const BAR = [68, 69];

const softMin = (a: number, b: number, p: number) => (a ** -p + b ** -p) ** (-1 / p);
const fract = (x: number) => x - Math.floor(x);

interface Body {
  x: number;
  y: number;
  size: number;
  alpha: number;
  /** Gezegenin göğün mavisine karışma payı. */
  far?: number;
}

/**
 * Tuvale dalış, renk patlaması, uzay ve gözlem odası. Patlamadan sonra kamera hep geri çekilir:
 * gezegenler yanımızdan geçip gökteki yerlerini alır, sonunda gök bir odanın açık kubbesinde kalır.
 */
export class Weightless {
  /** Fareyle itilme: konum ve hız (piksel). Önce gezegenler, sonra eşyalar. */
  private push = new Float32Array(BODIES * 4);
  private hand = { x: 0, y: 0, on: false };
  /** Zayıf cihazda fazladan eşyalar yavaşça bırakılır: 1 hepsi, 0 yalnız gerekliler. */
  private crowd = 1;
  light = false;
  /** Yetenek yazılarının eni ve boyu, CSS pikseli. */
  boxes: [number, number][] = [];
  /** Sertifika adlarının eni ve boyu, CSS pikseli. */
  notes: [number, number][] = [];

  constructor(private f: Film) {}

  poke(x: number, y: number, on: boolean) {
    this.hand = { x: x * this.f.scale, y: y * this.f.scale, on };
  }

  /** Bir önceki kareden bu yana geçen sürede itilenler yavaşça yerine döner. */
  step(t: number, dt: number) {
    if (t < BURST || t > APPLE_END) return;
    const { H } = this.f;
    const { push, hand } = this;
    const s = Math.min(0.05, dt / 1000);
    this.crowd = clamp(this.crowd + (this.light ? -s : s) * 1.5);
    for (let i = 0; i < BODIES; i++) {
      const q = i * 4;
      const planet = i < PLANETS.length;
      let ax = -1.5 * push[q] - 1.7 * push[q + 2];
      let ay = -1.5 * push[q + 1] - 1.7 * push[q + 3];
      if (hand.on && (planet ? t > TOUR : t > LIFT + 0.4) && t < FALL_IN + 0.3) {
        const b = planet ? this.planet(t, i) : this.thing(t, i - PLANETS.length);
        if (b) {
          const dx = b.x - hand.x;
          const dy = b.y - hand.y;
          const d = Math.hypot(dx, dy) || 1;
          const reach = b.size * (planet ? 1 : 0.5) + H * 0.09;
          const k = Math.max(0, 1 - d / reach) * H * (planet ? 0.25 : 0.5);
          ax += (dx / d) * k;
          ay += (dy / d) * k;
        }
      }
      push[q + 2] += ax * s;
      push[q + 3] += ay * s;
      push[q] += push[q + 2] * s;
      push[q + 1] += push[q + 3] * s;
    }
  }

  // ---------------------------------------------------------------- kamera

  /** Oda kamerası: kubbenin ortasından geri çekilir, durur; sonda elmanın kabuğuna doğru iner. */
  private cam(t: number) {
    const { W, H, tall } = this.f;
    const back = T.obsBack(t);
    const base = Math.max(H, W / ASPECT) * (tall ? 1 : 1.015);
    const h = base * back * T.obsZ(t);
    // elma büyüdükçe ortaya yürür: ekrandaki uzaklığı da aynı oranda küçülür
    const into = 1 - (T.obsZ(t) / T.obsZ(Math.min(t, FALL_IN))) ** -1.6;
    const skin = this.skin();
    // geri çekilirken kubbe ortada durur, sonra resmin üst kenarı ekranın üstüne oturur
    const k = (base * back) / H;
    const top = 0.5 / k;
    // en sonda zemin de görünsün diye biraz aşağı bakılır
    const fy0 = lerp(Math.min(0.5, (DOME.y ** 9 + top ** 9) ** (1 / 9)), 0.5, 0.6 * ramp(back, 1.7, 1));
    const fx = lerp(0.5, skin.x, into);
    const fy = lerp(fy0, skin.y, into);
    const at = (x: number, y: number): Pt => ({ x: W / 2 + (x - fx) * h * ASPECT, y: H / 2 + (y - fy) * h });
    return { fx, fy, ax: W / 2, ay: H / 2, h, back, z: T.obsZ(t), dolly: 0.05 * Math.min(1, back - 1) + 0.25 * into, d0: 0.6, shift: 0.7 * (1 - into), at };
  }

  /** Göğün ekrandaki ortası, resminin boyu ve gezegenlerin aralarının sıkışması. */
  private sky(t: number) {
    const { W, H, tall } = this.f;
    const cover = Math.max(H, W / ASPECT);
    const drift = T.skyZ(t);
    if (t < REVEAL) return { x: W / 2, y: H / 2, h: cover * 1.12 * drift, m: drift ** 1.4, g: 1 };
    const cam = this.cam(t);
    const c = cam.at(DOME.x, DOME.y);
    // elmaya girerken gök uzakta kalır, oda kadar büyümez
    const into = cam.z ** 0.75;
    const g = softMin((tall ? 0.43 : 0.46) * cam.back, 1, 6) * into;
    return { ...c, h: cover * softMin(0.76 * cam.back, 1.12, 8) * drift * into, m: g * drift ** 1.4, g };
  }

  /** Elmaya girilen noktanın oda resmindeki yeri. */
  private skin(): Pt {
    return { x: APPLE.x + ((APPLE.skin[0] - 0.5) * APPLE.size) / ASPECT, y: APPLE.base + (APPLE.skin[1] - APPLE.foot) * APPLE.size };
  }

  /** Derinliği d olan bir şey, kamera ilerledikçe kaç kat büyür. 0: arkada kaldı. */
  private near(t: number, d: number) {
    const s = 1 - 1 / T.obsZ(t);
    return s >= d - 0.012 ? 0 : d / (d - s);
  }

  /** Ekrana göre verilen yeri, elmaya doğru ilerleyen kameradan görüldüğü yere taşır. */
  private through(t: number, p: Pt, grow: number): Pt {
    const skin = this.skin();
    const c0 = this.cam(FALL_IN).at(skin.x, skin.y);
    const c = this.cam(Math.max(t, FALL_IN)).at(skin.x, skin.y);
    return { x: c.x + (p.x - c0.x) * grow, y: c.y + (p.y - c0.y) * grow };
  }

  // ---------------------------------------------------------------- gezegenler ve eşyalar

  /** Gezegenin turdaki durağı: ekran pikseli. */
  private stop(i: number): Pt & { r: number } {
    const { W, H, open, tall } = this.f;
    const [x, y, r] = PLANETS[i].stop[tall ? 1 : 0];
    return { x: x * W, y: y * (tall ? open : H), r: r * (tall ? Math.min(W, open * 0.5) : Math.min(H, W * 0.62)) };
  }
  private gap() {
    return this.f.H * (this.f.tall ? 0.013 : 0.022);
  }

  /** Gerideki yeri: turda home, tur biterken toplu görünüme, oda belirirken kubbedeki yerine kayar. */
  private home(t: number, i: number) {
    const v = this.f.tall ? 1 : 0;
    const { home, all, room } = PLANETS[i];
    const a = ramp(t, TOUR_END - 0.3, TOUR_END + 0.2);
    const b = ramp(t, SKILL_END + 0.05, SKILL_END + 0.42);
    return [0, 1, 2].map((n) => lerp(lerp(home[v][n], all[v][n], a), room[v][n], b));
  }

  /**
   * Gerçek perspektif: gezegen yanımızdan geçer, durağına yerleşir, sonra uzaklaştıkça küçülerek gökteki yerine gider.
   * Yeri de boyu da uzaklığın tersiyle değişir; kamera hiç ileri gitmez.
   */
  private planet(t: number, i: number): Body {
    const { W, H, open, tall, time } = this.f;
    const at = this.stop(i);
    const u = travel(t) - 0.5 - i;
    const [hx, hy, hr] = this.home(t, i);
    const end = hr / PLANETS[i].stop[tall ? 1 : 0][2];
    const gone = u < 0 ? 0 : leaving(u) / leaving(5.5 + REST - i);
    const d = u >= 0 ? 1 + (1 / end - 1) * gone : i ? coming(u) : Math.max(0.36, 1 + 0.5 * u);
    const q = 1 / Math.max(d, CLOSEST);
    let x = at.x - W / 2;
    let y = at.y - H / 2;
    if (u < 0) {
      // gelirken kadrajın dışından, kendi yanından girer
      x = x * q + (i ? Math.sign(x) * W * (tall ? 0.75 : 0.5) * ramp(-u, 0.16, 0.75) : 0);
      y *= q;
    } else {
      const k = (q - end) / (1 - end);
      x = lerp(hx * W - W / 2, x, k);
      y = lerp(hy * (tall ? open : H) - H / 2, y, k);
    }
    const c = t < REVEAL ? { x: W / 2, y: H / 2, g: 1 } : this.sky(t);
    const bob = H * 0.005 * c.g;
    // odada gökteki takım kubbenin açıklığına biraz daha iner ki en üstteki kesilmesin
    const low = (tall ? 0 : 0.045) * H * (1 - Math.min(1, c.g));
    const look = H * 0.011 * c.g * Math.min(q, 1.4);
    const p = i * 4;
    return {
      x: c.x + x * c.g + Math.sin(time * 0.31 + i * 2.1) * bob - this.f.ptrX * look + this.push[p],
      y: c.y + low + y * c.g + Math.cos(time * 0.24 + i * 1.3) * bob - this.f.ptrY * look + this.push[p + 1],
      size: at.r * q * c.g,
      alpha: d > CLOSEST ? 1 : 0,
      // turda arkada kalanlar iyice solar ki tek bir gezegen öne çıksın; toplu görünümde açılırlar
      far: range(1 - end, 0.45, 0.85) * gone + 1.0 * ramp(u, 0.3, 0.95) * (1 - ramp(t, TOUR_END - 0.12, TOUR_END + 0.3)),
    };
  }

  /** Bir eşya: yerinde titrer, dikine kalkar, yana açılıp süzülür; bazıları sonra kubbeden göğe çıkar. */
  private thing(t: number, i: number): (Body & { angle: number; e: number; flat: number; high: number; foot: Pt & { w: number } }) | null {
    const { W, H, tall, time } = this.f;
    const g = THINGS[i];
    if (t < REVEAL + 0.1 || (tall && !g.tall)) return null;
    const cam = this.cam(t);
    const q = (PLANETS.length + i) * 4;
    const s = own(t);
    const a = LIFT + g.lift[0];
    const b = LIFT + g.lift[1];
    // odadan çıkış: sıfırdan kalkar, hep hızlanır, gözden kaybolana kadar durmaz
    const out0 = range(t - LIFT, ...parting(g.lift[0]));
    if (out0 >= 1) return null;
    const go = out0 ** 2 * (1.6 - 0.6 * out0);
    // yükselen geride kalmaz: elmaya yaklaşan kamera onun içinden geçmez
    const grow = this.near(t, lerp(g.depth, 1.1, go));
    if (grow <= 0) return null;
    const e = range(s, a, b);
    // havada da durmaz: kaydırdıkça ortadan uzağa süzülmeyi sürdürür
    const on = Math.max(0, s - lerp(a, b, 0.7));
    let [fx, fy, fs] = tall ? g.tall! : g.float;
    const out = Math.hypot(fx - 0.5, fy - 0.6) || 1;
    fx += ((fx - 0.5) / out) * 0.018 * on;
    fy += ((fy - 0.6) / out) * 0.03 * on - 0.012 * on;
    const away = g.sky ? ramp(s, b - 0.12, b + 0.75) : 0;
    if (g.sky) {
      const [sx, sy, ss] = g.sky[tall ? 1 : 0];
      fx = lerp(fx, sx, away);
      fy = lerp(fy, sy, away);
      fs = lerp(fs, ss, away);
    }
    const [lane, skyX, skyY] = g.exit[tall ? 1 : 0];
    if (go > 0) {
      fx = lerp(fx, lane, ramp(out0, 0, 0.58));
      // kubbeye gitmeyen önümüzden geçer, tavanın önünde küçülmez
      if (skyX === undefined) {
        fs *= 1 + 0.15 * go;
        fy = lerp(fy, -0.16 - fs * 0.75, go);
      }
    }
    // boşta salınma: kalkmadan yoktur, kaydırma dursa da sürer
    const live = ramp(e, 0.05, 0.6);
    const bob = H * 0.018 * live * (1 - 0.6 * away);
    const to = this.through(t, { x: fx * W + Math.cos(time * g.sway * 1.3 + i) * bob, y: fy * H + Math.sin(time * g.sway * 1.7 + i * 1.9) * bob }, grow);
    let small = 1;
    if (go > 0 && skyX !== undefined && skyY !== undefined) {
      const sky = cam.at(skyX, skyY);
      to.x = lerp(to.x, sky.x, ramp(go, 0.25, 1));
      to.y = lerp(to.y, sky.y, 1 - (1 - go) ** 1.3);
      small = 0.12 ** ramp(go, 0.2, 1.1);
    }
    // yavaş kopar, önce dikine yükselir, sonra yana açılır
    const up = e ** 1.5 * (2.2 - 1.2 * e);
    const side = ramp(e, 0.18, 1);
    // kalkmadan hemen önce olduğu yerde titrer
    const shiver = ramp(t, Math.min(LIFT, a - 0.1), a) * (1 - ramp(e, 0.05, 0.4));
    const shake = Math.sin(time * 31 + i * 5.1) * shiver;
    const [rx, ry, rs, lie] = g.rest;
    const flat = lie * (1 - ramp(e, 0.04, 0.4));
    const s0 = rs * cam.h;
    const from = cam.at(rx, ry - (rs / 2) * (1 - 0.8 * flat));
    const foot = cam.at(rx, ry - 0.004);
    const y = lerp(from.y, to.y, up);
    return {
      x: lerp(from.x, to.x, side) + shake * H * 0.0016 + this.push[q],
      y: y - Math.abs(shake) * H * 0.0022 + this.push[q + 1],
      size: lerp(s0, fs * H * grow * small, side),
      alpha: (1 - ramp(grow, 4, 8)) * (g.extra ? this.crowd : 1) * (skyX === undefined ? 1 : 1 - ramp(go, 0.8, 1)),
      angle: g.tilt + g.spin * (ramp(e, 0.12, 1) * 0.55 + on * 0.55 + go * 0.9) + Math.sin(time * g.sway + i * 2.4) * 0.3 * live + shake * 0.035 + this.push[q] / H,
      e,
      flat,
      high: Math.max(away, skyX === undefined ? 0 : go),
      foot: { x: lerp(foot.x, to.x, side * 0.3), y: foot.y, w: (s0 * g.rect[2] * ASPECT) / g.rect[3] },
    };
  }

  /** Yetenek yazısının sol kenarı ve düşey ortası, ekran pikseli. */
  private label(t: number, i: number): Pt {
    const { W, tall, scale } = this.f;
    const [w, h] = (this.boxes[i] ?? [0, 0]).map((v) => v * scale * this.big(t));
    const { reach } = PLANETS[i];
    if (t < TOUR_END) {
      // durakta yazı gezegenle birlikte kaymaz, boş yanda durup okunur; yalnız belli belirsiz süzülür
      const at = this.stop(i);
      const right = at.x < W / 2;
      const slide = (right ? -1 : 1) * W * 0.014 * (travel(t) - 0.5 - i);
      if (tall) return { x: (right ? Math.min(W * 0.3, W * 0.93 - w) : W * 0.09) + slide, y: at.y + at.r + this.gap() * 2 + h / 2 };
      const off = at.r * Math.min(reach, 1.5) + this.gap() * 1.6;
      return { x: (right ? at.x + off : at.x - off - w) + slide, y: at.y };
    }
    const b = this.planet(t, i);
    const off = b.size * reach + this.gap() * this.together();
    // oda belirirken gezegen kenara kayar; sönmekte olan yazı ekrandan taşmaz
    return { x: Math.min(b.x + off, W * 0.985 - w), y: b.y };
  }

  /**
   * Durakta yazı büyük gezegenin yanında biraz iridir; dar pencerede daha az, arkadaki gezegene değmesin.
   * Toplu görünümde küçülür ki ekran yazıyla dolmasın: belirirken bir tık iridir, okunurken yerine oturur.
   */
  private big(t: number) {
    const { W, H, tall } = this.f;
    if (t < TOUR_END) return tall ? 1.15 : lerp(1.12, 1.3, range(W / H, 1.33, 1.6));
    return this.together() * lerp(tall ? 1.05 : 1.14, 1, ramp(t, ALL_AT, ALL_AT + 0.32));
  }
  /** Toplu görünümdeki yazının boyu, globals.css'tekine oranla. Dikeyde 13 piksellik yazı 12'nin altına inmez. */
  private together() {
    return this.f.tall ? Math.max(12 / 13, Math.min(TOGETHER, this.fit())) : TOGETHER;
  }

  /** Dikey ekranda altısı birlikteyken en uzun satır, sağda soldaki kadar boşluk bırakır; çok dar ekranda altısı birden küçülür. */
  private fit() {
    const { W, open, scale } = this.f;
    const unit = Math.min(W, open * 0.5);
    return Math.min(1, ...PLANETS.map(({ all, reach }, i) => (W * 0.93 - all[1][0] * W - all[1][2] * unit * reach - this.gap()) / ((this.boxes[i]?.[0] || 1) * scale)));
  }

  /** Yazının görünürlüğü: turda yalnız kendi durağında, sonra altısı birlikte. */
  private shown(t: number, i: number) {
    if (t < TOUR_END) {
      const s = (t - TOUR) / STEP - i;
      // dikey ekranda son ikisi aşağı, yazılarının üstünden uzaklaşır: yazı önce çekilir
      const early = this.f.tall && i > 3;
      const off = early ? 0.76 : 0.87;
      return ramp(s, early ? 0.02 : 0.06, early ? 0.14 : 0.2) * (1 - ramp(s, off, off + 0.12));
    }
    const at = ALL_AT + 0.018 * i;
    return ramp(t, at, at + 0.12) * (1 - ramp(t, SKILL_END, SKILL_END + 0.16));
  }

  /** Altı yetenek yazısı, sonra beş sertifikanın adı. */
  marks(t: number, k: number): Mark[] {
    return this.skills(t, k).concat(this.names(t, k));
  }

  private skills(t: number, k: number): Mark[] {
    const { scale } = this.f;
    return PLANETS.map((_, i) => {
      const a = k * this.shown(t, i);
      const p = a > 0 ? this.label(t, i) : { x: 0, y: 0 };
      return { x: p.x / scale, y: p.y / scale, a, s: this.big(t) };
    });
  }

  // ---------------------------------------------------------------- sertifikalar

  private laid?: { key: string; seats: Seat[] };
  /** Sertifikaların birlikte durduğu yer, ekran pikseli. */
  private get seats() {
    const { W, H, open, tall, scale } = this.f;
    const key = [W, H, open, scale, ...this.notes].join();
    if (this.laid?.key !== key) this.laid = { key, seats: seats(W, H, open, tall, BAR[tall ? 1 : 0] * scale, this.notes.map((n) => n[1] * scale)) };
    return this.laid.seats;
  }
  /** Çerçevelerin eni, CSS pikseli; adları buna göre satırlara bölünür. */
  get spans() {
    return this.seats.map((s) => s.w / this.f.scale);
  }

  /** Bir sertifikanın o anki yeri, boyu ve eğikliği. */
  private certificate(t: number, i: number) {
    const { W, H, tall, time, tex } = this.f;
    const seat = this.seats[i];
    const c = CERTS[i];
    const p = tex.certificates.full ? pose(i, t - LIFT, seat, W, H, tall) : null;
    // elmaya yaklaşırken oda gibi onlar da büyüyüp açılır
    const zoom = p ? this.near(t, 1) : 0;
    if (!p || zoom <= 0) return null;
    // çok hafif süzülür; dururken yüzü bize dönük kalır
    const bob = H * 0.0032;
    const at = this.through(t, { x: p.x + Math.cos(time * c.sway * 1.2 + i * 1.7) * bob, y: p.y + Math.sin(time * c.sway * 1.6 + i * 2.3) * bob }, zoom);
    const sky = this.cam(t).at(...c.sky);
    const sway = Math.sin(time * c.sway + i * 2.1);
    return {
      x: lerp(at.x, sky.x, p.away ** 1.25) - this.f.ptrX * H * 0.004,
      y: lerp(at.y, sky.y, 1 - (1 - p.away) ** 1.45) - this.f.ptrY * H * 0.003,
      w: seat.w * p.grow * GONE ** p.away * zoom,
      roll: c.tilt[0] * p.turn + 0.0035 * sway,
      yaw: c.tilt[1] * p.turn + 0.012 * sway,
      pitch: c.tilt[2] * p.turn,
      alpha: 1 - ramp(p.away, 0.8, 1),
      away: p.away,
    };
  }

  private names(t: number, k: number): Mark[] {
    const { W, scale } = this.f;
    return CERTS.map((c, i) => {
      const a = this.f.tex.certificates.full ? k * named(i, t - LIFT, this.f.tall) : 0;
      const b = a > 0 ? this.certificate(t, i) : null;
      // dar ekranda çerçeveden geniş olan ad kenardan taşmaz
      const half = (this.notes[i]?.[0] ?? 0) / 2 + 6;
      return b ? { x: clamp(b.x / scale, half, W / scale - half), y: (b.y + b.w / c.aspect / 2) / scale + BAR[0] * 0.09, a } : { x: 0, y: 0, a: 0 };
    });
  }

  private drawCertificate(t: number, i: number) {
    const { f } = this;
    const { gl, H } = f;
    const b = this.certificate(t, i);
    if (!b || b.alpha <= 0) return;
    const c = CERTS[i];
    const p = f.use('certificate');
    f.bind(p, 'uTex', f.tex.certificates, 0);
    gl.uniform4f(p.u('uRect'), ...c.rect);
    gl.uniform2f(p.u('uAt'), b.x, b.y);
    gl.uniform1f(p.u('uW'), b.w);
    gl.uniform1f(p.u('uAspect'), c.aspect);
    const [cr, sr, cy, sy, cp, sp] = [b.roll, b.yaw, b.pitch].flatMap((a) => [Math.cos(a), Math.sin(a)]);
    // önce öne, sonra yana, en son düzlemde döner
    gl.uniform3f(p.u('uU'), cr * cy, sr * cy, sy);
    gl.uniform3f(p.u('uV'), -sr * cp - cr * sy * sp, cr * cp - sr * sy * sp, cy * sp);
    const dome = this.cam(t).at(DOME.x, DOME.y);
    const dx = dome.x - b.x;
    const dy = dome.y - H * 0.25 - b.y;
    const l = Math.hypot(dx, dy) || 1;
    gl.uniform2f(p.u('uMoon'), dx / l, dy / l);
    // dipte odanın loşluğundadır, karşımıza gelince aydınlanır, uzaklaşınca göğe karışır
    const [r0, r1] = riseOf(i, f.tall);
    const here = ramp(t, LIFT + r0, LIFT + r1);
    gl.uniform1f(p.u('uLit'), lerp(0.62, 1.04, here) * lerp(1, 0.62, ramp(b.away, 0.1, 0.9)));
    gl.uniform1f(p.u('uCool'), lerp(0.3, 0.46, 1 - ramp(b.y / H, 0.1, 0.8)) + 0.45 * b.away);
    gl.uniform1f(p.u('uAlpha'), b.alpha);
    gl.uniform1f(p.u('uShadow'), 0.62 * (1 - ramp(b.away, 0.15, 0.6)));
    const s = b.w * (1.34 + 0.4 * Math.abs(b.roll));
    f.box(b.x, b.y + b.w * 0.03, s, s * Math.max(1, 1 / c.aspect), () => f.fill());
  }

  /** Masadaki elmanın ekrandaki yeri ve boyu. */
  fruit(t: number) {
    const cam = this.cam(t);
    return { at: cam.at(APPLE.x, APPLE.base + (0.5 - APPLE.foot) * APPLE.size), px: APPLE.size * cam.h };
  }

  /** Bölümün son karesinde elmanın yeri ve boyu; sonraki bölüm buradan geri çekilir. */
  last() {
    return this.fruit(APPLE_END);
  }

  // ---------------------------------------------------------------- çizim

  draw(t: number) {
    if (t >= BURST) {
      // gök, yıldızlar ve gezegenler odanın arkasındadır; kubbe ile teleskop onları kendiliğinden örter
      this.heaven(t);
      // önce gezilen daha uzaktadır, sıra kendiliğinden arkadan önedir
      PLANETS.forEach((_, i) => this.drawPlanet(t, i));
      if (t > REVEAL) {
        this.room(t);
        const all = THINGS.map((_, i) => i).sort((a, b) => THINGS[b].depth - THINGS[a].depth);
        all.forEach((i) => this.shadow(t, i));
        this.apple(t);
        all.forEach((i) => this.drawThing(t, i));
        // sertifikalar en öndedir; göğe eşyalarla birlikte küçülerek çıkarlar, sıra değişmez
        CERTS.forEach((_, i) => this.drawCertificate(t, i));
      }
    }
    if (t < BURST + 0.8)
      this.f.soft(() => {
        this.paint(t);
        this.puffs(t);
      });
    this.sparks(t);
  }

  private heaven(t: number) {
    const { f } = this;
    const { gl, W, H, seeds, time } = f;
    const c = this.sky(t);
    const p = f.use('sky');
    f.bind(p, 'uTex', f.tex.sky, 0);
    f.bind(p, 'uDabs', f.tex.dabs, 1);
    gl.uniform4fv(p.u('uRect'), f.tex.sky.rect);
    gl.uniform2f(p.u('uAt'), c.x - f.ptrX * H * 0.004, c.y - f.ptrY * H * 0.003);
    gl.uniform2f(p.u('uSize'), c.h * ASPECT, c.h);
    gl.uniform1f(p.u('uTexPx'), f.tex.sky.h / f.tex.sky.rect[3]);
    f.fill();
    // resmin önünde üç katman yıldız: yakın olanlar geri çekilişte daha hızlı toplanır
    const on = ramp(t, BURST + 0.05, BURST + 0.5);
    const px = H / 900;
    const small = Math.min(1, c.m);
    const notes = this.skills(t, 1).map((m, i) => [m.x * f.scale, m.y * f.scale, (this.boxes[i]?.[0] ?? 0) * f.scale, ((this.boxes[i]?.[1] ?? 0) * f.scale) / 2, m.a]);
    const tale = f.story.clear(t);
    if (tale) notes.push([tale.x, tale.y + tale.h / 2, tale.w, tale.h / 2, tale.a]);
    for (let i = 0; i < STARS; i++) {
      const q = i * 5;
      const layer = i % 3;
      const k = c.m ** (0.7 + 0.35 * layer);
      const x = c.x + (seeds[q + 1] - 0.5) * W * 1.7 * k - f.ptrX * H * (0.006 + 0.006 * layer);
      const y = c.y + (seeds[q + 3] - 0.5) * H * 1.7 * k - f.ptrY * H * (0.005 + 0.005 * layer);
      const tw = 0.6 + 0.4 * Math.sin(time * (0.5 + seeds[q + 2] * 1.6) + i * 1.7);
      const big = seeds[q + 4] ** 9;
      // yazının üstüne yıldız düşmez
      const clear = notes.reduce((a, [nx, ny, nw, nh, na]) => (x > nx - 12 * px && x < nx + nw + 12 * px && Math.abs(y - ny) < nh + 8 * px ? Math.min(a, 1 - na) : a), 1);
      f.put(x, y, (1.9 + 1.5 * layer * seeds[q] + 8 * big) * px * lerp(0.7, 1, small), clear * on * tw * (0.34 + 0.2 * layer) * (1 - 0.35 * big), i % 7 ? [0.8, 0.88, 1] : [1, 0.9, 0.74]);
    }
    f.dots();
  }

  private room(t: number) {
    const { f } = this;
    const { gl, H } = f;
    const p = f.use('observatory');
    const cam = this.cam(t);
    f.plane(p, 'observatory', 'observatoryDepth', cam);
    gl.uniform1f(p.u('uUnit'), H);
    // burnumuzun dibindeyken göğe karşı loş kalır, ama netliği bozulmaz
    gl.uniform1f(p.u('uNear'), clamp((Math.log2(cam.back) * 1.35 - 0.7) / 3));
    const dome = cam.at(DOME.x, DOME.y);
    const foot = cam.at(APPLE.x, APPLE.base);
    gl.uniform4f(p.u('uBeam'), dome.x, dome.y, foot.x, foot.y);
    gl.uniform1f(p.u('uBeamW'), cam.h);
    gl.uniform1f(p.u('uFruit'), APPLE.size * cam.h);
    gl.uniform1f(p.u('uHush'), this.hush(t));
    f.fill();
  }

  /** Eşyanın değdiği yerdeki gölge: altında kalır, eşya yükseldikçe küçülüp solar. */
  private shadow(t: number, i: number) {
    const { f } = this;
    const b = this.thing(t, i);
    if (!b) return;
    const h = clamp((b.foot.y - b.y - b.size / 2) / (f.H * 0.55));
    const a = (1 - h) ** 1.2 * b.alpha * (1 - ramp(t, FALL_IN + 0.1, FALL_IN + 0.4));
    if (a <= 0.01) return;
    const p = f.use('shade');
    const w = b.foot.w * lerp(1, 0.45, h);
    f.gl.uniform4f(p.u('uBox'), b.foot.x - w * 0.05, b.foot.y, w, w * 0.27);
    f.gl.uniform1f(p.u('uA'), 0.96 * a);
    f.box(b.foot.x, b.foot.y, w * 2.4, w * 1.0, () => f.fill());
  }

  /** Masada yalnız elma kaldığında odanın loşluğu; elmaya girilirken göz yine alışır. Sertifikalar öndeyken yarı yarıya loştur. */
  private hush(t: number) {
    return lerp(0.55 * quiet(t - LIFT), 1, ramp(t, ...ALONE));
  }

  /** Masadaki elma. Her şey uçarken yalnızca o kıpırdamaz. */
  private apple(t: number) {
    const { f } = this;
    const cam = this.cam(t);
    const at = cam.at(APPLE.x, APPLE.base + (0.5 - APPLE.foot) * APPLE.size);
    f.apple(at, APPLE.size * cam.h, 0, 1, 0, 1, 0.8 + 0.1 * this.hush(t) - 0.7 * ramp(t, FALL_IN + 0.35, APPLE_END - 0.08));
  }

  private drawThing(t: number, i: number) {
    const { f } = this;
    const { gl, W, H } = f;
    const b = this.thing(t, i);
    if (!b || b.alpha <= 0) return;
    const g = THINGS[i];
    const r = b.size * Math.max(1, (g.rect[2] * ASPECT) / g.rect[3]) * 0.72;
    if (b.x + r < 0 || b.x - r > W || b.y + r < 0 || b.y - r > H) return;
    const p = f.use('thing');
    f.bind(p, 'uTex', g.sheet ? f.tex.objects2 : f.tex.objects, 0);
    gl.uniform4f(p.u('uRect'), g.rect[0], g.rect[1], g.rect[2], g.rect[3]);
    gl.uniform2f(p.u('uAt'), b.x, b.y);
    gl.uniform1f(p.u('uScale'), b.size / g.rect[3]);
    // karton gibi durmasın: ekseninde hafifçe yan döner
    const yaw = (Math.sin(f.time * g.sway * 0.8 + i * 1.1) * 0.35 + 0.2 * Math.sin(t * 2 + i)) * b.e;
    gl.uniform4f(p.u('uTurn'), Math.cos(b.angle), Math.sin(b.angle), Math.cos(yaw), Math.sin(yaw));
    gl.uniform1f(p.u('uFlat'), 1 - 0.72 * b.flat);
    // ışık yukarıdan, kubbenin açıklığından gelir; huzmeye yakın olan daha aydınlıktır
    const dome = this.cam(t).at(DOME.x, DOME.y);
    const l = Math.hypot(dome.x - b.x, dome.y - H * 0.25 - b.y) || 1;
    gl.uniform2f(p.u('uMoon'), (dome.x - b.x) / l, (dome.y - H * 0.25 - b.y) / l);
    const beam = Math.exp(-(((b.x - W / 2) / (H * 0.5)) ** 2));
    const high = 1 - ramp(b.y / H, 0.1, 0.6);
    // yerinde dururken odanın loşluğundadır, havalanınca ışığa çıkar
    const lit = lerp(0.5, lerp(0.78, 1, beam), b.e) * lerp(1.04, 0.92, g.depth);
    gl.uniform1f(p.u('uLit'), lit * lerp(1, 0.6, this.hush(t) * (1 - 0.6 * b.high)));
    gl.uniform1f(p.u('uCool'), lerp(0.1, 0.75, Math.max(high, 0.5 * this.hush(t))) * b.e);
    gl.uniform1f(p.u('uKind'), g.shape === 'kumSaati' ? 1 : g.shape === 'cepSaati' ? 2 : 0);
    gl.uniform1f(p.u('uLive'), b.e);
    gl.uniform1f(p.u('uAlpha'), b.alpha);
    f.box(b.x, b.y, r * 2, r * 2, () => f.fill());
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
    gl.uniform1f(p.u('uSpin'), Math.sin(f.time * pl.spin * 1.6 + i) * (i ? 0.42 : 0.12));
    gl.uniform1f(p.u('uRoll'), pl.roll * Math.sin(f.time * 0.35 + i) * 2 + (this.push[i * 4] / f.H) * 1.2);
    // ilki kendi renginde bir boya bulutundan doğar, yüzeyi giderek netleşir
    gl.uniform1f(p.u('uForm'), i ? 1 : lerp(0.5, 1, ramp(t, BURST + 0.04, GATHER[0][1])));
    gl.uniform1f(p.u('uFar'), b.far ?? 0);
    gl.uniform3fv(p.u('uGlow'), BANDS[i].light);
    const s = b.size * 2.4 * pl.reach;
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

  /** Bir renk kümesinin yeri: tuvalden fırlar, üstümüze gelir; kırmızılar ilk gezegene toplanır, ötekiler yıldız tozuna dağılır. */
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
    const kept = i === 0 && j < KEPT;
    if (u <= 0 || t > (kept ? g1 + 0.06 : BURST + 0.75)) return null;
    const s = f.spotAt(f.roomCam(DIVE + 0.1), f.spot(i));
    // uzaktan yüze: 1/z ile büyür
    const k = 1 / lerp(2.9, 0.42, u ** 0.85);
    // patlamadan sonra ortadan kenarlara çekilip oda için yer açar
    const clear = ramp(t, BURST - 0.02, BURST + 0.42);
    const a = rnd(2) * 6.283;
    const wide = Math.sqrt(W * H) * (tall ? 1.15 : 1);
    const out = 1 + 0.45 * clear;
    // oda görünsün diye orta açık kalsın, her küme merkezden uzağa itilir
    const mid = Math.abs(s.x - W / 2) < W * 0.15 ? (i % 2 ? 0.22 : -0.22) : 0;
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
    const e = kept ? ramp(t, g0 + 0.05 * rnd(4), g1 - 0.06 * rnd(5)) : 0;
    // dağılan bulut incelirken büyür, geriye tozu kalır
    const loose = kept ? 0 : ramp(t, BURST + 0.05, BURST + 0.7);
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
      size: lerp(big, to.size * (2.4 + 0.8 * rnd(7)), 1 - (1 - e) ** 1.8) * (1 + 0.7 * loose),
      angle: rnd(8) * 6.283 + (t - DIVE) * (0.35 + 0.7 * rnd(9)) * (j % 2 ? 1 : -1) + e * 2.4,
      alpha: ramp(u, 0, 0.2) * (kept ? 1 - ramp(t, g1 - 0.24, g1 + 0.02) : 1 - loose),
      // başta tuvaldeki boyadan buğu gibi kopar, sonunda dağılıp incelir
      thin: Math.max(0.62 * (1 - ramp(u, 0, 0.5)), 0.46 * clear * (1 - e), 0.95 * loose),
      blur: 0.026 * ramp(u, 0.1, 0.6) * (1 - ramp(t, BURST, BURST + 0.3)),
      hot: ramp(u, 0, 0.35) * (1 - 0.75 * clear),
      tex: (n * 3 + j) % 5,
    };
  }

  private puffs(t: number) {
    if (t < DIVE || t > BURST + 0.8) return;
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

  /** Patlamada yanımızdan geçen boya zerreleri, gezegenlere toplanan renkli yıldız tozu, sonra odada süzülen toz. */
  private sparks(t: number) {
    const { f } = this;
    const { W, H, seeds, time } = f;
    const px = H / 900;
    const pale = (l: readonly number[], k: number) => [lerp(l[0], 1, k), lerp(l[1], 1, k), lerp(l[2], 1, k)];
    const burst = ramp(t, DIVE + 0.12, DIVE + 0.35) * (1 - ramp(t, BURST + 0.15, BURST + 0.6));
    if (burst > 0) {
      const go = T.rush(t);
      for (let i = 0; i < SPARKS; i++) {
        const q = i * 5;
        const z = 1 - fract(seeds[q] + go * 0.9);
        const k = 0.16 / (z + 0.03);
        const a = seeds[q + 1] * 6.283;
        const r = (0.12 + 0.5 * seeds[q + 2]) * k * H;
        const x = W / 2 + Math.cos(a) * r * Math.max(1, W / H);
        const y = H / 2 + Math.sin(a) * r;
        f.put(x, y, (2 + 5 * seeds[q + 3]) * k * 1.6 * px, burst * ramp(z, 1, 0.7) * 0.9, pale(BANDS[i % BANDS.length].light, 0.35));
      }
      f.dots();
    }
    if (t > BURST && t < GATHER[5][1] + 0.1) {
      const on = ramp(t, BURST + 0.08, BURST + 0.4);
      const spread = 0.55 + 0.45 * ramp(t, BURST, BURST + 0.7);
      const tale = f.story.clear(t);
      for (let i = 0; i < PLANETS.length; i++) {
        const [g0, g1] = GATHER[i];
        const b = this.planet(t, i);
        for (let j = 0; j < TINTED; j++) {
          const q = ((i * TINTED + j) % SPARKS) * 5;
          const e = ramp(t, g0 + 0.08 + 0.12 * seeds[q], g1 - 0.02 - 0.12 * seeds[q + 1]);
          const a = on * (1 - ramp(e, 0.82, 1));
          if (a <= 0.01) continue;
          const x0 = W / 2 + (seeds[q + 2] - 0.5) * W * 1.15 * spread + Math.sin(time * 0.3 + j) * H * 0.004;
          const y0 = H / 2 + (seeds[q + 3] - 0.5) * H * 1.15 * spread + Math.cos(time * 0.27 + j) * H * 0.004;
          // döne döne yaklaşır, gezegenin yüzüne konar
          const w = e * (1.2 + seeds[q + 4]) * (i % 2 ? -1 : 1);
          const left = (1 - e) ** 1.2;
          const tx = b.x + (seeds[q] - 0.5) * b.size * 1.3;
          const ty = b.y + (seeds[q + 1] - 0.5) * b.size * 1.3;
          const vx = (x0 - tx) * left;
          const vy = (y0 - ty) * left;
          const tw = 0.7 + 0.3 * Math.sin(time * (0.8 + 2 * seeds[q + 4]) + j);
          const x = tx + vx * Math.cos(w) - vy * Math.sin(w);
          const y = ty + vx * Math.sin(w) + vy * Math.cos(w);
          const clear = tale && x > tale.x - 9 * px && x < tale.x + tale.w + 9 * px && y > tale.y - 6 * px && y < tale.y + tale.h + 6 * px ? 1 - tale.a : 1;
          f.put(x, y, (3 + 5.5 * seeds[q + 4] ** 2) * px, clear * a * tw * 0.95, pale(BANDS[i].light, 0.28));
        }
      }
      f.dots();
    }
    const on = ramp(t, REVEAL + 0.55, LIFT) * (1 - ramp(t, FALL_IN + 0.42, FALL_IN + 0.66));
    if (on <= 0) return;
    const cam = this.cam(t);
    for (let i = 0; i < 220; i++) {
      const q = i * 5;
      // çoğu elmanın üstündeki huzmede; yerçekimi olmadığından yukarı da süzülürler
      const inBeam = i % 3 > 0;
      const v = fract(seeds[q] + time * 0.004 * (seeds[q + 1] - 0.35) - t * 0.05);
      const wide = inBeam ? lerp(0.05, 0.085, v) : 0.5;
      const u = 0.5 + (seeds[q + 2] * 2 - 1) * wide + Math.sin(time * (0.08 + seeds[q + 3] * 0.12) + i) * 0.008;
      const at = cam.at(u, lerp(0.42, inBeam ? 0.76 : 1, v));
      const tw = 0.55 + 0.45 * Math.sin(time * (0.5 + seeds[q + 1] * 1.4) + i);
      const near = seeds[q + 4] ** 6;
      f.put(at.x, at.y, (1.7 + 2.2 * seeds[q + 4] + near * 7) * px * Math.sqrt(cam.z), on * tw * (inBeam ? 0.5 : 0.24) * (1 - near * 0.5) * Math.sin(Math.PI * v), inBeam ? [0.8, 0.88, 1] : [1, 0.86, 0.66]);
    }
    f.dots();
  }
}
