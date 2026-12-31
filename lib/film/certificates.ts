import { clamp, glide, lerp, ramp, range, smooth, type Pt } from './math';

/**
 * Gözlem odasında havalanan beş çerçeveli sertifika: ekranın altından eşyalarla birlikte yükselir, karşımızda
 * toplanıp durur, sonra küçülüp dönerek kubbeden göğe çıkar. Zamanlar LIFT'ten ekran cinsindendir.
 * Çizimi weightless.ts'te, adları content.ts'teki CERTIFICATES'tedir; sıraları aynıdır.
 */
export interface Certificate {
  /** certificates dokusundaki kutu: x, y, en, boy (build.py yazar). */
  rect: readonly [number, number, number, number];
  /** Çerçevenin eni / boyu. */
  aspect: number;
  /** Boyu, ötekilere göre. */
  size: number;
  /** Kalkmaya başladığı ve karşımızda durduğu an. */
  rise: readonly [number, number];
  /** Dikey ekranda: aynı sütundakiler birbirinin önüne geçmesin diye yukarıda duracak olan önce kalkar. */
  riseTall?: readonly [number, number];
  /** Yeniden yükselmeye başladığı ve gökte kaybolduğu an. */
  leave: readonly [number, number];
  /** Kalktığı yer, ekranın enine oran; verilmezse durduğu yerin altı. */
  from?: number;
  /** Gelirken ve giderken eğikliği (radyan): düzlemde, yana, öne. */
  tilt: readonly [number, number, number];
  /** Kubbede kaybolduğu yer: oda resminde x, y. */
  sky: readonly [number, number];
  /** Boşta süzülme hızı. */
  sway: number;
}

/** Hepsinin yerinde olduğu ve dümdüz durduğu aralık; bu arada saat, okunsun diye ağırlaşır (clock.ts). */
export const HOLD: [number, number] = [1.66, 2.64];

export const CERTS: Certificate[] = [
  { rect: [0.00556, 0.00865, 0.32593, 0.40346], aspect: 1.2571, size: 0.98, rise: [0.26, 1.5], leave: [2.6, 3.17], tilt: [-0.16, 0.5, 0.2], sky: [0.385, 0.1], sway: 0.31 },
  { rect: [0.33704, 0.43228, 0.25926, 0.53818], aspect: 0.7497, size: 0.95, rise: [0.44, 1.62], leave: [2.62, 3.24], tilt: [0.13, 0.42, -0.24], sky: [0.42, 0.15], sway: 0.23 },
  // ortadaki, elmanın önünden geçmesin diye soldan kalkar, masayı aşınca ortaya süzülür
  { rect: [0.33704, 0.00865, 0.32593, 0.40850], aspect: 1.2416, size: 0.995, rise: [0.36, 1.66], riseTall: [0.2, 1.42], leave: [2.58, 3.12], from: 0.335, tilt: [0.1, -0.4, 0.26], sky: [0.505, 0.05], sway: 0.27 },
  { rect: [0.66852, 0.00865, 0.32593, 0.40922], aspect: 1.2394, size: 0.952, rise: [0.32, 1.56], riseTall: [0.38, 1.56], leave: [2.61, 3.2], tilt: [0.15, -0.5, 0.18], sky: [0.63, 0.08], sway: 0.29 },
  { rect: [0.00556, 0.43228, 0.32593, 0.38473], aspect: 1.3184, size: 1.013, rise: [0.5, 1.66], riseTall: [0.56, 1.66], leave: [2.64, 3.27], tilt: [-0.12, -0.44, -0.22], sky: [0.585, 0.14], sway: 0.25 },
];
const [IBM, SAP, ORACLE, CISCO, HP] = [0, 1, 2, 3, 4];

export interface Seat extends Pt {
  /** Çerçevenin eni ve boyu. */
  w: number;
  h: number;
}

/**
 * Birlikte durdukları yer, ekran pikseli. Üstte soldan sağa IBM, Oracle, Cisco; altlarında solda SAP, sağda HP.
 * bar: üstteki düğmelerin altı. notes: adlarının boyu. Elmanın önü ve çevresi boş kalır; aralıklar ekrana göre açılır.
 */
export function seats(W: number, H: number, open: number, tall: boolean, bar: number, notes: number[]): Seat[] {
  const note = (i: number) => (notes[i] ?? 0) + bar * 0.09;
  const at = (i: number, x: number, top: number, w: number): Seat => {
    const h = w / CERTS[i].aspect;
    return { x, y: top + h / 2, w, h };
  };
  if (tall) {
    // telefonda iki sütun: solda iki, sağda üç; hepsi elmanın üstünde biter
    const floor = Math.min(open, 0.635 * H);
    const pad = W * 0.035;
    const gap = bar * 0.16;
    const tallOnes = [ORACLE, CISCO, HP];
    const free = floor - bar - tallOnes.reduce((s, i) => s + note(i), 0) - 2 * gap;
    const right = Math.min(W * 0.455, (free / 3) * CERTS[ORACLE].aspect);
    const out: Seat[] = [];
    let y = bar;
    for (const i of tallOnes) {
      out[i] = at(i, W - pad - right / 2, y, right);
      y += out[i].h + note(i) + gap;
    }
    const end = y - gap;
    const top = bar + H * 0.008;
    // soldaki ikisi aynı ende olsun: boylarının toplamı sütuna sığar
    const pair = (end - top - note(IBM) - note(SAP) - gap) / (1 / CERTS[IBM].aspect + 1 / CERTS[SAP].aspect);
    const left = Math.min(W * 0.455, W - 2 * pad - right - W * 0.03, pair * 1.03);
    out[IBM] = at(IBM, pad + left / 2, top, left);
    const under = top + out[IBM].h + note(IBM) + gap;
    const w = Math.min(left, (end - under - note(SAP)) * CERTS[SAP].aspect);
    out[SAP] = at(SAP, pad + left / 2, under, w);
    return out;
  }
  const unit = 0.218 * Math.min(W, H * 1.92);
  const size = (i: number) => unit * CERTS[i].size;
  const low = H * 0.022;
  // iki sütunun boşluğu: çoğu iki çerçevenin arasına, kalanı alta gider
  const column = (a: number, b: number, x: number, x2: number, drop: number) => {
    const first = at(a, x, bar + drop, size(a));
    const room = H - low - (first.y + first.h / 2 + note(a)) - note(b);
    const h = Math.min(size(b) / CERTS[b].aspect, room * 0.94);
    const w = h * CERTS[b].aspect;
    return [first, at(b, x2, H - low - note(b) - h - (room - h) * 0.36, w)];
  };
  // kenardaki boşluk, dar pencerede de çerçeve elmadan uzak dursun diye en az pay kadar kalır
  const side = Math.max(0.158, (unit * 0.53) / W + 0.014);
  const [ibm, sap] = column(IBM, SAP, W * side, W * (side + 0.006), 0);
  const [cisco, hp] = column(CISCO, HP, W * (1 - side - 0.004), W * (1 - side + 0.002), H * 0.018);
  // sağ alttaki, solundakinin ortasından biraz aşağıda durur
  hp.y = Math.min(hp.y, lerp(hp.y, sap.y + H * 0.02, 0.8));
  hp.y = Math.max(hp.y, cisco.y + cisco.h / 2 + note(CISCO) + low + hp.h / 2);
  const oracle = at(ORACLE, W * 0.5, Math.max(bar * 0.5, H * 0.055), size(ORACLE));
  return [ibm, sap, oracle, cisco, hp];
}

export interface Pose {
  x: number;
  y: number;
  /** Durduğu yerdeki boyuna oranı. */
  grow: number;
  /** Eğikliğin payı: 0 dümdüz bize bakar. */
  turn: number;
  /** Göğe gidişin payı. */
  away: number;
}

/** Kalkmaya başladığı ve yerini bulduğu an. */
export const riseOf = (i: number, tall: boolean) => (tall && CERTS[i].riseTall) || CERTS[i].rise;

/** u: LIFT'ten beri geçen süre. Hareketin hızı hiçbir yerde sıçramaz: duruşa sıfıra inerek varır, sıfırdan kalkar. */
export function pose(i: number, u: number, seat: Seat, W: number, H: number, tall: boolean): Pose | null {
  const c = CERTS[i];
  const rise = riseOf(i, tall);
  if (u <= rise[0] || u >= c.leave[1]) return null;
  const e = glide(range(u, ...rise), 0.22, 0.62);
  const away = range(u, ...c.leave) ** 2 * (1.6 - 0.6 * range(u, ...c.leave));
  // dipteyken uzaktadır: yükselirken bize yaklaşıp büyür
  const small = tall ? 0.6 : 0.5;
  const grow = small ** (1 - e);
  const start = H + (seat.h * small) / 2 + H * 0.03;
  // dururken de belli belirsiz yükselir
  const creep = -0.012 * H * (u - (HOLD[0] + HOLD[1]) / 2) * ramp(e, 0.6, 1);
  const y = lerp(start, seat.y, e);
  // telefonda elmanın iki yanı dardır: yanından geçerken biraz dışarıdadırlar
  const out = Math.sign(seat.x - W / 2);
  const x0 = tall ? seat.x / W + out * 0.1 : (c.from ?? (seat.x + (seat.x - W / 2) * 0.12) / W);
  // elmanın üstüne çıkmadan içeri kaymaz
  const clear = 0.625 * H - (seat.h * grow) / 2;
  const side = tall || c.from ? smooth(clamp((clear - y) / Math.max(1, clear - seat.y))) : e;
  return { x: lerp(x0 * W, seat.x, side), y: y + creep, grow, turn: (1 - e) ** 1.4 + 1.3 * away, away };
}

/** Adları: çerçeve dururken görünür. */
export const named = (i: number, u: number, tall: boolean) => ramp(u, riseOf(i, tall)[1] - 0.1, riseOf(i, tall)[1] + 0.06) * (1 - ramp(u, HOLD[1] - 0.08, HOLD[1] + 0.05));

/** Sertifikalar öndeyken arkadaki odanın ve eşyaların loşlaşması. */
export const quiet = (u: number) => ramp(u, 1.0, 1.6);
