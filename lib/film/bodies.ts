/**
 * "Ya yerçekimi olmasaydı?" sahnesindeki eşyalar ve gezegenler.
 * Yer: ekranın eni ve boyuna oran. Tall olanlar dikey ekran içindir.
 */
type XY = readonly [number, number];

export interface Thing {
  id: string;
  /** objects dokusundaki kutusu: x, y, en, boy (build.py yazar). */
  rect: readonly [number, number, number, number];
  /** Durduğu yer: gözlemevi resminde tabanının x, y'si ve boyu. */
  rest: readonly [number, number, number];
  /** Süzüldüğü yer ve boyu (ekran boyuna oran). */
  float: XY;
  /** Ortadaki açıklıkta süzülür: float'un x'i açıklığın payıdır. */
  middle?: true;
  size: number;
  floatTall: XY;
  sizeTall: number;
  /** Kameraya uzaklık: 0 kamera, 1 masa. Küçükse öndedir. */
  depth: number;
  /** Havalanmaya başladığı ve yerini bulduğu an. */
  lift: XY;
  /** Resimdeki eğikliğini masada düzelten açı ve havadaki dönüşü (radyan). */
  tilt: number;
  spin: number;
  /** Boşta salınma hızı. */
  sway: number;
  /** Kubbeye değdiği an; varsa oradan hafifçe geri seker. */
  bump?: number;
}

export const THINGS: Thing[] = [
  { id: 'kure', rect: [0.2965, 0.0913, 0.1689, 0.3836], rest: [0.745, 0.503, 0.1], float: [0.935, 0.3], size: 0.155, floatTall: [0.76, 0.045], sizeTall: 0.085, depth: 0.8, lift: [15.95, 17.3], tilt: 0, spin: -0.75, sway: 0.19, bump: 17.05 },
  { id: 'kum-saati', rect: [0.7891, 0.0979, 0.1451, 0.375], rest: [0.1, 0.586, 0.098], float: [0.2, 0.14], middle: true, size: 0.185, floatTall: [0.27, 0.05], sizeTall: 0.08, depth: 0.72, lift: [15.9, 17.0], tilt: -0.19, spin: 1.15, sway: 0.23, bump: 16.8 },
  { id: 'kitap', rect: [0.5045, 0.1217, 0.2526, 0.332], rest: [0.582, 0.704, 0.075], float: [0.8, 0.565], middle: true, size: 0.13, floatTall: [0.8, 0.735], sizeTall: 0.08, depth: 0.85, lift: [16.9, 19.4], tilt: 0.2, spin: -0.55, sway: 0.17 },
  { id: 'terazi', rect: [0.7641, 0.5377, 0.1827, 0.3677], rest: [0.105, 0.712, 0.105], float: [0.222, 0.62], size: 0.165, floatTall: [0.17, 0.87], sizeTall: 0.11, depth: 0.62, lift: [16.5, 18.8], tilt: 0, spin: 0.35, sway: 0.21 },
  { id: 'teleskop', rect: [0.0484, 0.1131, 0.2068, 0.3466], rest: [0.415, 0.702, 0.125], float: [0.36, 0.45], middle: true, size: 0.225, floatTall: [0.2, 0.71], sizeTall: 0.115, depth: 0.55, lift: [16.2, 18.2], tilt: 0, spin: 0.6, sway: 0.15 },
  { id: 'pergel', rect: [0.5495, 0.5364, 0.1596, 0.3849], rest: [0.457, 0.7, 0.085], float: [0.72, 0.29], middle: true, size: 0.17, floatTall: [0.52, 0.05], sizeTall: 0.08, depth: 0.8, lift: [16.05, 17.9], tilt: -0.3, spin: 2.6, sway: 0.27 },
  { id: 'harita', rect: [0.2608, 0.5456, 0.2485, 0.369], rest: [0.76, 0.672, 0.06], float: [0.94, 0.59], size: 0.15, floatTall: [0.87, 0.93], sizeTall: 0.1, depth: 0.45, lift: [16.35, 18.6], tilt: 0.2, spin: 0.45, sway: 0.18 },
  { id: 'hokka', rect: [0.0751, 0.5251, 0.1589, 0.3843], rest: [0.05, 0.452, 0.105], float: [0.17, 0.335], size: 0.15, floatTall: [0.36, 0.955], sizeTall: 0.085, depth: 0.7, lift: [16.25, 17.8], tilt: 0, spin: -0.4, sway: 0.2 },
];

export interface Planet {
  /** planets dokusundaki merkez ve yarıçap (yarıçap dokunun boyuna oran). */
  at: XY;
  r: number;
  /** Halkasıyla birlikte kapladığı yer, yarıçapın katı. */
  reach: number;
  float: XY;
  size: number;
  /** Dikey ekran: yer, boy ve yazının tarafı (1 sağ, -1 sol). */
  floatTall: XY;
  sizeTall: number;
  sideTall: 1 | -1;
  depth: number;
  spin: number;
  roll: number;
}

/** Sıra BANDS ve SKILLS ile aynıdır: kırmızı, turuncu, sarı, yeşil, mavi, mor. */
export const PLANETS: Planet[] = [
  { at: [0.18955, 0.27315], r: 0.19296, reach: 1, float: [0.1, 0.19], size: 0.08, floatTall: [0.14, 0.135], sizeTall: 0.037, sideTall: 1, depth: 0.5, spin: 0.05, roll: 0 },
  { at: [0.49981, 0.27315], r: 0.19329, reach: 1, float: [0.665, 0.17], size: 0.083, floatTall: [0.86, 0.23], sizeTall: 0.037, sideTall: -1, depth: 0.46, spin: 0.06, roll: 0.02 },
  { at: [0.80688, 0.27216], r: 0.167, reach: 1.72, float: [0.705, 0.44], size: 0.066, floatTall: [0.15, 0.325], sizeTall: 0.029, sideTall: 1, depth: 0.5, spin: 0, roll: 0.03 },
  { at: [0.18955, 0.72421], r: 0.19263, reach: 1, float: [0.082, 0.47], size: 0.076, floatTall: [0.86, 0.42], sizeTall: 0.037, sideTall: -1, depth: 0.48, spin: -0.05, roll: 0.02 },
  { at: [0.49981, 0.72421], r: 0.19263, reach: 1, float: [0.112, 0.745], size: 0.083, floatTall: [0.14, 0.515], sizeTall: 0.037, sideTall: 1, depth: 0.44, spin: 0.07, roll: 0 },
  { at: [0.81064, 0.72421], r: 0.19279, reach: 1, float: [0.672, 0.725], size: 0.079, floatTall: [0.86, 0.61], sizeTall: 0.037, sideTall: -1, depth: 0.47, spin: -0.06, roll: 0.02 },
];
