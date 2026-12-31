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

type Exit = readonly [number] | readonly [number, number, number];

export interface Thing {
  shape: Shape;
  sheet: 0 | 1;
  rect: Rect;
  /** Durduğu yer: oda resminde tabanının x, y'si, boyu ve yatıklığı (1 yere serili). */
  rest: readonly [number, number, number, number];
  /** Süzüldüğü yer (ekranın eni ve boyuna oran) ve boyu (ekranın boyuna oran). */
  float: readonly [number, number, number];
  /** Dikey ekran; yoksa orada gösterilmez. */
  tall?: readonly [number, number, number];
  /** Kubbeden göğe çıkanların vardığı yer: geniş ve dikey ekranda. */
  sky?: readonly [readonly [number, number, number], readonly [number, number, number]];
  /**
   * Sertifikalarla birlikte odadan çıkışı, geniş ve dikey ekranda: yükselirken tuttuğu şerit (ekranın enine oran, elmanın önü
   * boş kalsın), sonra kubbede kaybolduğu yer (oda resminde x, y). Kubbesi verilmeyen, önümüzden geçip ekranın üstünden çıkar.
   */
  exit: readonly [Exit, Exit];
  /** Kameraya uzaklık: 0 kamera, 1 masa. Küçükse öndedir. */
  depth: number;
  /** Yerinden kalktığı ve yerini bulduğu an; LIFT'ten ekran cinsinden. */
  lift: XY;
  /** Resimdeki eğikliğini düzelten açı ve havadaki dönüşü (radyan). */
  tilt: number;
  spin: number;
  /** Boşta salınma hızı. */
  sway: number;
  /** Zayıf cihazda bırakılır. */
  extra?: true;
}

const thing = (shape: Shape, o: Omit<Thing, 'shape' | 'sheet' | 'rect'>): Thing => {
  const [sheet, ...rect] = SHAPES[shape];
  return { shape, sheet, rect, ...o };
};

/** Hafiften ağıra. Hiçbirinin yolu elmanın önünden geçmez: soldakiler sola, sağdakiler sağa açılır. */
export const THINGS: Thing[] = [
  // kâğıtlar ve tüy
  thing('mektup', { rest: [0.405, 0.912, 0.065, 0.7], float: [0.385, 0.46, 0.15], tall: [0.3, 0.47, 0.075], sky: [[0.255, 0.215, 0.075], [0.13, 0.2, 0.04]], exit: [[0.3, 0.37, 0.07], [0.16, 0.42, 0.06]], depth: 0.7, lift: [0.1, 0.8], tilt: 0.1, spin: 1.3, sway: 0.29 }),
  thing('hokka', { rest: [0.436, 0.706, 0.075, 0], float: [0.412, 0.36, 0.2], tall: [0.4, 0.4, 0.1], sky: [[0.385, 0.075, 0.09], [0.42, 0.09, 0.05]], exit: [[0.4, 0.42, 0.03], [0.42, 0.47, 0.03]], depth: 0.82, lift: [0.16, 0.86], tilt: 0, spin: -0.7, sway: 0.24 }),
  thing('harita', { rest: [0.745, 0.905, 0.085, 0.75], float: [0.885, 0.13, 0.21], tall: [0.85, 0.25, 0.09], exit: [[0.9], [0.88]], depth: 0.76, lift: [0.2, 0.98], tilt: 0, spin: -0.7, sway: 0.17 }),
  thing('mektup', { rest: [0.578, 0.908, 0.06, 0.75], float: [0.585, 0.9, 0.14], exit: [[0.625, 0.57, 0.08], [0.8, 0.55, 0.08]], depth: 0.5, lift: [0.24, 0.95], tilt: -0.5, spin: 1.2, sway: 0.27, extra: true }),
  thing('tomar', { rest: [0.925, 0.94, 0.115, 0.55], float: [0.945, 0.79, 0.25], exit: [[0.965], [0.9]], depth: 0.48, lift: [0.28, 1.02], tilt: -0.3, spin: 0.6, sway: 0.2 }),
  thing('rulo', { rest: [0.205, 0.925, 0.11, 0.35], float: [0.06, 0.25, 0.22], exit: [[0.05], [0.1]], depth: 0.58, lift: [0.32, 1.1], tilt: 0.5, spin: -0.9, sway: 0.18 }),
  // masadakiler ve raftakiler
  thing('pergel', { rest: [0.462, 0.716, 0.05, 0.6], float: [0.468, 0.33, 0.17], tall: [0.55, 0.31, 0.08], sky: [[0.53, 0.13, 0.09], [0.6, 0.16, 0.045]], exit: [[0.52, 0.51, 0.05], [0.6, 0.52, 0.05]], depth: 0.8, lift: [0.44, 1.05], tilt: 0.9, spin: 2.2, sway: 0.27 }),
  thing('kitap', { rest: [0.052, 0.702, 0.062, 0.4], float: [0.17, 0.12, 0.17], exit: [[0.15], [0.1]], depth: 0.62, lift: [0.46, 1.2], tilt: -0.1, spin: 0.8, sway: 0.15, extra: true }),
  thing('acikKitap', { rest: [0.338, 0.762, 0.075, 0.5], float: [0.265, 0.875, 0.24], tall: [0.2, 0.9, 0.125], exit: [[0.25, 0.36, 0.12], [0.14, 0.43, 0.05]], depth: 0.43, lift: [0.48, 1.2], tilt: 0.25, spin: -0.7, sway: 0.18 }),
  thing('buyutec', { rest: [0.535, 0.698, 0.035, 0.6], float: [0.6, 0.5, 0.17], tall: [0.72, 0.43, 0.085], sky: [[0.715, 0.35, 0.085], [0.88, 0.33, 0.045]], exit: [[0.68, 0.63, 0.07], [0.86, 0.57, 0.08]], depth: 0.72, lift: [0.5, 1.14], tilt: 0.7, spin: -1.3, sway: 0.23 }),
  thing('sise', { rest: [0.612, 0.7, 0.088, 0], float: [0.622, 0.31, 0.19], tall: [0.76, 0.36, 0.1], sky: [[0.585, 0.06, 0.09], [0.83, 0.075, 0.05]], exit: [[0.59, 0.55, 0.02], [0.8, 0.54, 0.03]], depth: 0.84, lift: [0.54, 1.2], tilt: 0, spin: 1.1, sway: 0.2 }),
  thing('kumSaati', { rest: [0.398, 0.712, 0.105, 0], float: [0.335, 0.375, 0.27], tall: [0.18, 0.515, 0.155], exit: [[0.345, 0.43, 0.08], [0.17, 0.44, 0.1]], depth: 0.62, lift: [0.58, 1.3], tilt: -0.19, spin: 0.5, sway: 0.21 }),
  thing('cepSaati', { rest: [0.553, 0.716, 0.052, 0.55], float: [0.672, 0.47, 0.24], tall: [0.83, 0.535, 0.14], exit: [[0.665, 0.59, 0.06], [0.84, 0.56, 0.1]], depth: 0.6, lift: [0.62, 1.32], tilt: 0, spin: -0.4, sway: 0.18 }),
  thing('terazi', { rest: [0.885, 0.772, 0.11, 0], float: [0.94, 0.42, 0.22], exit: [[0.955], [0.9]], depth: 0.66, lift: [0.64, 1.34], tilt: 0, spin: 0.35, sway: 0.21 }),
  thing('kitap', { rest: [0.592, 0.715, 0.064, 0.45], float: [0.765, 0.2, 0.2], tall: [0.8, 0.79, 0.1], exit: [[0.8], [0.87]], depth: 0.74, lift: [0.68, 1.4], tilt: 0.1, spin: -0.7, sway: 0.16 }),
  thing('teleskop', { rest: [0.305, 0.768, 0.13, 0], float: [0.2, 0.41, 0.24], tall: [0.15, 0.36, 0.105], exit: [[0.17], [0.13]], depth: 0.68, lift: [0.72, 1.44], tilt: 0, spin: 0.5, sway: 0.15 }),
  thing('fener', { rest: [0.69, 0.922, 0.185, 0], float: [0.715, 0.79, 0.31], tall: [0.84, 0.925, 0.15], exit: [[0.7, 0.62, 0.1], [0.88]], depth: 0.42, lift: [0.78, 1.5], tilt: 0, spin: -0.3, sway: 0.19 }),
  // ağırlar
  thing('tabure', { rest: [0.338, 0.918, 0.205, 0], float: [0.285, 0.685, 0.29], tall: [0.52, 0.9, 0.15], exit: [[0.315, 0.39, 0.11], [0.12, 0.45, 0.12]], depth: 0.5, lift: [0.95, 1.6], tilt: 0, spin: 0.85, sway: 0.16 }),
  thing('kure', { rest: [0.795, 0.918, 0.205, 0], float: [0.838, 0.6, 0.32], tall: [0.84, 0.685, 0.14], exit: [[0.86], [0.87]], depth: 0.54, lift: [1.02, 1.68], tilt: 0, spin: -0.5, sway: 0.17 }),
  thing('dolap', { rest: [0.075, 0.95, 0.275, 0], float: [0.115, 0.66, 0.36], tall: [0.16, 0.7, 0.165], exit: [[0.085], [0.12]], depth: 0.46, lift: [1.08, 1.76], tilt: 0, spin: -0.3, sway: 0.13 }),
];

/** Ekrandaki yeri ve yarıçapı: geniş ekranda boyuna, dikeyde enine oran. */
type Spot = readonly [number, number, number];

export interface Planet {
  /** planets dokusundaki merkez ve yarıçap (yarıçap dokunun boyuna oran). */
  at: XY;
  r: number;
  /** Halkasıyla birlikte kapladığı yer, yarıçapın katı. */
  reach: number;
  /** Turdaki durağı: ekrandaki yeri ve yarıçapı (geniş: ekranın boyuna, dikey: enine oran). Yazı boş kalan yanda durur. */
  stop: readonly [readonly [number, number, number], readonly [number, number, number]];
  /** Turda, durağından ayrıldıktan sonra gerilediği yer. */
  home: readonly [Spot, Spot];
  /** Altısı birlikteyken yeri: üstte ve altta birer yumuşak dalga. Yazılar hep sağdadır. */
  all: readonly [Spot, Spot];
  /** Gözlem odasına geçerken kaydığı yer: teleskobun yolu ve namlusunun ucu boş kalır. */
  room: readonly [Spot, Spot];
  spin: number;
  roll: number;
}

/** Sıra BANDS ve SKILLS ile aynıdır: kırmızı, turuncu, sarı, yeşil, mavi, mor. Tur da bu sıradadır. */
export const PLANETS: Planet[] = [
  { at: [0.18955, 0.27315], r: 0.19296, reach: 1, stop: [[0.29, 0.52, 0.34], [0.36, 0.35, 0.38]], home: [[0.13, 0.25, 0.085], [0.15, 0.1, 0.085]], all: [[0.12, 0.31, 0.09], [0.163, 0.1, 0.09]], room: [[0.13, 0.26, 0.085], [0.15, 0.1, 0.085]], spin: 0.05, roll: 0 },
  { at: [0.49981, 0.27315], r: 0.19329, reach: 1, stop: [[0.71, 0.48, 0.34], [0.64, 0.36, 0.38]], home: [[0.72, 0.17, 0.076], [0.2, 0.36, 0.09]], all: [[0.722, 0.335, 0.082], [0.17, 0.395, 0.085]], room: [[0.72, 0.2, 0.076], [0.2, 0.36, 0.09]], spin: 0.06, roll: 0.02 },
  { at: [0.80688, 0.27216], r: 0.167, reach: 1.72, stop: [[0.3, 0.47, 0.22], [0.42, 0.36, 0.235]], home: [[0.4, 0.13, 0.052], [0.82, 0.225, 0.055]], all: [[0.425, 0.172, 0.062], [0.163, 0.245, 0.05]], room: [[0.41, 0.13, 0.055], [0.42, 0.235, 0.055]], spin: 0, roll: 0.03 },
  { at: [0.18955, 0.72421], r: 0.19263, reach: 1, stop: [[0.72, 0.52, 0.35], [0.65, 0.35, 0.4]], home: [[0.86, 0.45, 0.13], [0.86, 0.48, 0.14]], all: [[0.703, 0.77, 0.1], [0.28, 0.55, 0.1]], room: [[0.86, 0.45, 0.12], [0.78, 0.48, 0.13]], spin: -0.05, roll: 0.02 },
  { at: [0.49981, 0.72421], r: 0.19263, reach: 1, stop: [[0.7, 0.45, 0.28], [0.35, 0.37, 0.33]], home: [[0.5, 0.65, 0.07], [0.27, 0.78, 0.085]], all: [[0.395, 0.615, 0.07], [0.16, 0.705, 0.08]], room: [[0.44, 0.58, 0.07], [0.27, 0.68, 0.085]], spin: 0.07, roll: 0 },
  { at: [0.81064, 0.72421], r: 0.19279, reach: 1, stop: [[0.29, 0.41, 0.3], [0.62, 0.36, 0.36]], home: [[0.2, 0.72, 0.16], [0.23, 0.87, 0.16]], all: [[0.14, 0.76, 0.12], [0.22, 0.86, 0.11]], room: [[0.18, 0.72, 0.14], [0.23, 0.87, 0.15]], spin: -0.06, roll: 0.02 },
];
