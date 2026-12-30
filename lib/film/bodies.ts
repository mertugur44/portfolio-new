/** Gözlem odasındaki eşyalar ve gökteki gezegenler. */
type XY = readonly [number, number];
type Rect = readonly [number, number, number, number];

/** Dokulardaki kutular: x, y, en, boy (build.py yazar). İlk sekizi objects, kalanı objects2 dokusundadır. */
const SHAPES = {
  kure: [0, 0.2965, 0.0913, 0.1689, 0.3836],
  kumSaati: [0, 0.7891, 0.0979, 0.1451, 0.375],
  acikKitap: [0, 0.5045, 0.1217, 0.2526, 0.332],
  terazi: [0, 0.7641, 0.5377, 0.1827, 0.3677],
  teleskop: [0, 0.0484, 0.1131, 0.2068, 0.3466],
  pergel: [0, 0.5495, 0.5364, 0.1596, 0.3849],
  harita: [0, 0.2608, 0.5456, 0.2485, 0.369],
  hokka: [0, 0.0751, 0.5251, 0.1589, 0.3843],
  dolap: [1, 0.0521, 0.1276, 0.1756, 0.3466],
  kitap: [1, 0.256, 0.1382, 0.1827, 0.3214],
  tabure: [1, 0.4691, 0.1283, 0.1414, 0.3499],
  fener: [1, 0.6589, 0.086, 0.109, 0.3909],
  sise: [1, 0.8307, 0.1025, 0.0911, 0.371],
  tomar: [1, 0.0539, 0.5589, 0.1711, 0.3439],
  mektup: [1, 0.2459, 0.5893, 0.1827, 0.2837],
  rulo: [1, 0.4338, 0.5575, 0.1804, 0.3399],
  buyutec: [1, 0.6127, 0.5714, 0.1455, 0.33],
  cepSaati: [1, 0.7857, 0.5655, 0.1663, 0.3419],
} satisfies Record<string, [0 | 1, number, number, number, number]>;
export type Shape = keyof typeof SHAPES;

export interface Thing {
  shape: Shape;
  sheet: 0 | 1;
  rect: Rect;
  /** Durduğu yer: oda resminde tabanının x, y'si, boyu ve yatıklığı (1 yere serili). Yoksa kadrajın altından yükselir. */
  rest?: readonly [number, number, number, number];
  /** Süzüldüğü yer (ekranın eni ve boyuna oran) ve boyu (ekranın boyuna oran). */
  float: XY;
  size: number;
  /** Dikey ekran; yoksa orada gösterilmez. */
  tall?: readonly [number, number, number];
  /** Kameraya uzaklık: 0 kamera, 1 masa. Küçükse öndedir. */
  depth: number;
  /** Havalanmaya başladığı ve yerini bulduğu an; oda sessizliğinin bitişinden ekran cinsinden. */
  lift: XY;
  /** Resimdeki eğikliğini düzelten açı ve havadaki dönüşü (radyan). */
  tilt: number;
  spin: number;
  /** Boşta salınma hızı. */
  sway: number;
  /** Önümüzden geçip giden yakın eşya: vardığı uç ve bulanıklığı. */
  pass?: { to: XY; tall: readonly [number, number, number, number]; blur: number };
  /** Zayıf cihazda bırakılır. */
  extra?: true;
}

const thing = (shape: Shape, o: Omit<Thing, 'shape' | 'sheet' | 'rect'>): Thing => {
  const [sheet, ...rect] = SHAPES[shape];
  return { shape, sheet, rect, ...o };
};

export const THINGS: Thing[] = [
  // masadakiler
  thing('kumSaati', { rest: [0.398, 0.712, 0.1, 0], float: [0.345, 0.5], size: 0.2, tall: [0.2, 0.52, 0.115], depth: 0.62, lift: [0.1, 0.72], tilt: -0.19, spin: 0.5, sway: 0.21 }),
  thing('cepSaati', { rest: [0.553, 0.716, 0.05, 0.55], float: [0.652, 0.5], size: 0.19, tall: [0.82, 0.56, 0.115], depth: 0.64, lift: [0.2, 0.8], tilt: 0, spin: -0.4, sway: 0.18 }),
  thing('hokka', { rest: [0.436, 0.706, 0.07, 0], float: [0.362, 0.185], size: 0.095, tall: [0.6, 0.31, 0.055], depth: 0.82, lift: [0, 0.6], tilt: 0, spin: -0.5, sway: 0.24 }),
  thing('kitap', { rest: [0.592, 0.715, 0.06, 0.45], float: [0.735, 0.255], size: 0.14, tall: [0.74, 0.33, 0.075], depth: 0.76, lift: [0.28, 0.9], tilt: 0.1, spin: -0.7, sway: 0.16 }),
  thing('pergel', { rest: [0.462, 0.716, 0.05, 0.6], float: [0.5, 0.345], size: 0.12, tall: [0.5, 0.45, 0.06], depth: 0.8, lift: [0.06, 0.66], tilt: 0.9, spin: 2.2, sway: 0.27 }),
  thing('sise', { rest: [0.612, 0.7, 0.085, 0], float: [0.695, 0.1], size: 0.08, tall: [0.84, 0.075, 0.045], depth: 0.92, lift: [0.02, 0.86], tilt: 0, spin: 1.2, sway: 0.2 }),
  thing('buyutec', { rest: [0.535, 0.698, 0.035, 0.6], float: [0.61, 0.745], size: 0.12, tall: [0.72, 0.665, 0.065], depth: 0.6, lift: [0.36, 0.95], tilt: 0.7, spin: -1.3, sway: 0.23 }),
  // yerdekiler ve sandıkların üstündekiler
  thing('teleskop', { rest: [0.305, 0.768, 0.125, 0], float: [0.225, 0.34], size: 0.19, tall: [0.13, 0.37, 0.09], depth: 0.68, lift: [0.12, 0.8], tilt: 0, spin: 0.55, sway: 0.15 }),
  thing('kure', { rest: [0.795, 0.955, 0.2, 0], float: [0.815, 0.53], size: 0.225, tall: [0.8, 0.77, 0.12], depth: 0.56, lift: [0.22, 0.9], tilt: 0, spin: -0.6, sway: 0.17 }),
  thing('terazi', { rest: [0.885, 0.772, 0.105, 0], float: [0.9, 0.24], size: 0.17, depth: 0.66, lift: [0.08, 0.74], tilt: 0, spin: 0.35, sway: 0.21 }),
  thing('dolap', { rest: [0.075, 0.985, 0.27, 0], float: [0.12, 0.6], size: 0.29, tall: [0.16, 0.67, 0.13], depth: 0.46, lift: [0.3, 1.0], tilt: 0, spin: -0.32, sway: 0.13 }),
  thing('tabure', { rest: [0.338, 0.95, 0.2, 0], float: [0.292, 0.835], size: 0.24, tall: [0.55, 0.88, 0.125], depth: 0.44, lift: [0.4, 1.0], tilt: 0, spin: 0.85, sway: 0.16 }),
  thing('fener', { rest: [0.69, 0.965, 0.18, 0], float: [0.7, 0.82], size: 0.25, tall: [0.8, 0.93, 0.12], depth: 0.42, lift: [0.34, 1.0], tilt: 0, spin: -0.28, sway: 0.19 }),
  thing('rulo', { rest: [0.205, 0.965, 0.1, 0.35], float: [0.055, 0.27], size: 0.17, depth: 0.58, lift: [0.16, 0.86], tilt: 0.5, spin: -0.9, sway: 0.18 }),
  thing('tomar', { rest: [0.925, 0.975, 0.11, 0.55], float: [0.945, 0.78], size: 0.19, depth: 0.48, lift: [0.26, 0.94], tilt: -0.3, spin: 0.6, sway: 0.2 }),
  thing('mektup', { rest: [0.45, 0.945, 0.06, 0.7], float: [0.525, 0.085], size: 0.07, tall: [0.42, 0.045, 0.04], depth: 0.94, lift: [0, 0.9], tilt: 0.1, spin: 1.5, sway: 0.29 }),
  thing('harita', { rest: [0.73, 0.905, 0.07, 0.75], float: [0.155, 0.13], size: 0.13, tall: [0.86, 0.21, 0.06], depth: 0.84, lift: [0.18, 0.96], tilt: 0, spin: -0.8, sway: 0.17 }),
  // kadrajın dışından yükselenler: aynı eşyaların başka boyda ve açıda tekrarı
  thing('acikKitap', { float: [0.565, 0.88], size: 0.15, tall: [0.24, 0.91, 0.085], depth: 0.5, lift: [0.35, 1.0], tilt: 0.3, spin: -0.8, sway: 0.18 }),
  thing('sise', { float: [0.195, 0.79], size: 0.14, depth: 0.52, lift: [0.3, 0.95], tilt: -0.8, spin: -0.9, sway: 0.22, extra: true }),
  thing('pergel', { float: [0.815, 0.83], size: 0.13, depth: 0.5, lift: [0.42, 1.0], tilt: 1.4, spin: -1.8, sway: 0.25, extra: true }),
  thing('kitap', { float: [0.045, 0.86], size: 0.17, depth: 0.45, lift: [0.24, 0.92], tilt: -0.7, spin: 0.7, sway: 0.15, extra: true }),
  thing('mektup', { float: [0.72, 0.665], size: 0.09, depth: 0.7, lift: [0.3, 0.9], tilt: -0.5, spin: 1.7, sway: 0.28, extra: true }),
  thing('hokka', { float: [0.955, 0.47], size: 0.11, depth: 0.62, lift: [0.2, 0.85], tilt: 0.5, spin: 0.7, sway: 0.21, extra: true }),
  thing('buyutec', { float: [0.53, 0.215], size: 0.055, depth: 0.95, lift: [0.1, 0.95], tilt: 1.9, spin: 1.4, sway: 0.24, extra: true }),
  thing('cepSaati', { float: [0.225, 0.545], size: 0.09, depth: 0.74, lift: [0.24, 0.9], tilt: 0.9, spin: 1.0, sway: 0.2, extra: true }),
  // burnumuzun dibinden geçenler
  thing('rulo', { float: [-0.16, 1.12], size: 0.55, depth: 0.2, lift: [0.3, 1.2], tilt: 0.2, spin: 0.9, sway: 0.1, pass: { to: [0.1, -0.35], tall: [-0.55, 0.95, 0.02, -0.25], blur: 2.3 } }),
  thing('kitap', { float: [1.2, 0.86], size: 0.6, depth: 0.18, lift: [0.5, 1.3], tilt: -0.4, spin: -0.8, sway: 0.11, pass: { to: [0.86, 1.32], tall: [1.5, 0.8, 0.7, 1.2], blur: 2.5 } }),
  thing('sise', { float: [0.98, 1.4], size: 0.5, depth: 0.24, lift: [0.05, 0.8], tilt: 0.6, spin: -1.1, sway: 0.1, pass: { to: [1.12, 0.12], tall: [0.9, 1.3, 1.5, 0.2], blur: 2.1 }, extra: true }),
];

export interface Planet {
  /** planets dokusundaki merkez ve yarıçap (yarıçap dokunun boyuna oran). */
  at: XY;
  r: number;
  /** Halkasıyla birlikte kapladığı yer, yarıçapın katı. */
  reach: number;
  /** Altısı birlikte okunurken yeri (ekranın enine ve boyuna oran) ve yarıçapı. Hiçbiri ötekiyle aynı hizada değildir. */
  wide: readonly [number, number, number];
  /** Dikey ekranda yeri ve yarıçapı (ekranın enine oran). */
  tall: readonly [number, number, number];
  /** Uzaklığı: ilk gezegen 0, kameranın okuma anındaki yeri -1. Küçükse daha yakındır, kamerayla daha hızlı kayar. */
  z: number;
  /** Yazısı hangi yanında: geniş ve dikey ekranda. */
  left: readonly [boolean, boolean];
  spin: number;
  roll: number;
}

/** Sıra BANDS ve SKILLS ile aynıdır: kırmızı, turuncu, sarı, yeşil, mavi, mor. */
export const PLANETS: Planet[] = [
  { at: [0.18955, 0.27315], r: 0.19296, reach: 1, wide: [0.14, 0.33, 0.135], tall: [0.2, 0.125, 0.15], z: 0, left: [false, false], spin: 0.05, roll: 0 },
  { at: [0.49981, 0.27315], r: 0.19329, reach: 1, wide: [0.87, 0.415, 0.09], tall: [0.26, 0.43, 0.1], z: 0.45, left: [true, false], spin: 0.06, roll: 0.02 },
  { at: [0.80688, 0.27216], r: 0.167, reach: 1.72, wide: [0.46, 0.13, 0.057], tall: [0.8, 0.272, 0.062], z: 1.7, left: [false, true], spin: 0, roll: 0.03 },
  { at: [0.18955, 0.72421], r: 0.19263, reach: 1, wide: [0.765, 0.735, 0.17], tall: [0.89, 0.588, 0.186], z: -0.3, left: [true, true], spin: -0.05, roll: 0.02 },
  { at: [0.49981, 0.72421], r: 0.19263, reach: 1, wide: [0.36, 0.555, 0.073], tall: [0.12, 0.742, 0.076], z: 0.95, left: [false, false], spin: 0.07, roll: 0 },
  { at: [0.81064, 0.72421], r: 0.19279, reach: 1, wide: [0.235, 0.86, 0.1], tall: [0.68, 0.885, 0.12], z: 0.2, left: [false, true], spin: -0.06, roll: 0.02 },
];
