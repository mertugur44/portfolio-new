import { track, zoomTrack } from './math';

/**
 * Filmin saati. 1 birim = bir ekran boyu kaydırma.
 * Sahneler üst üste biner: her geçişte iki sahnenin kamerası aynı anda içeri girer.
 *
 *  0.0 –  1.9  çerçeve yaklaşır, kenarları ekrandan çıkar
 *  1.9 –  3.5  İngiltere'ye dalış
 *  2.3 –  4.9  bulutlar (3.52'de altta resim değişir, ekran o an tamamen buluttur)
 *  3.5 –  5.65 Newton okur, elma kopar
 *  5.65        temas
 *  5.65 – 8.0  elma kameraya gelir, parlak noktasında atölye açılır
 *  7.9 – 10.2  atölye
 *  9.9 – 12.9  prizmanın içi, renkler ayrılır
 * 11.8 – 14.8  oda, kırmızı huzme, tuval
 */
export const TOTAL = 14.8;

/** Yazılar yanlara geldiğinde sakin aralıklar buradan okunabilir. */
export const SCENES = {
  frame: [0, 1.9],
  england: [1.9, 3.5],
  newton: [4.4, 5.65],
  idea: [5.65, 6.4],
  workshop: [8.1, 9.8],
  light: [10.5, 12.0],
  canvas: [13.0, TOTAL],
} as const;

/** Hareketi azalt açıkken gösterilen duruşlar. */
export const STILLS = [0.35, 2.3, 4.95, 5.72, 7.12, 9.1, 11.55, 13.08, TOTAL];

export const SWAP = 3.52;
export const HIT = 5.65;
export const APPLE_END = 8.0;
export const LIGHT_IN = 9.86;
export const LIGHT_OUT = 13.05;
export const ROOM_IN = 11.78;

export const T = {
  // çerçeve + Dünya (birimler film.ts içinde ekrana göre çarpılır)
  frameNear: track([[0, 0], [0.9, 0.36], [1.9, 1], [2.7, 1.72], [3.55, 2.6]]),
  earthY: track([[0, 0.5], [0.9, 0.497], [2.3, 0.47], [3.6, 0.469]]),
  earthX: track([[0, 0.5], [0.9, 0.5005], [2.3, 0.5035], [3.6, 0.5045]]),
  sweep: track([[0, -0.62], [1.9, 0.95]]),
  haze: track([[2.5, 0], [3.5, 0.75]]),

  // bulutlar
  cloudZ: track([[2.1, 0], [2.8, 1.15], [3.3, 2.5], [3.8, 4.0], [4.5, 5.6], [5.2, 6.5]]),
  wallIn: track([[2.95, 0], [3.42, 1]]),
  wallOut: track([[3.6, 1], [4.4, 0]]),
  wallZoom: zoomTrack([[2.9, 1], [4.5, 2.0]]),
  night: track([[3.1, 0], [4.1, 1]]),

  // Newton
  newtonZ: zoomTrack([[3.45, 1.02], [4.2, 1.24], [5.0, 1.46], [5.65, 1.6], [6.6, 1.78], [8.0, 2.1]]),
  newtonZTall: zoomTrack([[3.45, 1.02], [4.2, 1.12], [5.0, 1.24], [5.65, 1.34], [6.6, 1.46], [8.0, 1.7]]),
  newtonX: track([[3.45, 0.52], [4.4, 0.49], [5.3, 0.465], [8.0, 0.45]]),
  newtonXTall: track([[3.45, 0.5], [4.2, 0.45], [5.0, 0.425], [8.0, 0.42]]),
  newtonY: track([[3.45, 0.5], [4.4, 0.42], [5.3, 0.335], [8.0, 0.32]]),
  newtonYTall: track([[3.45, 0.5], [4.4, 0.45], [5.3, 0.385], [8.0, 0.36]]),
  newtonDolly: track([[3.45, -0.1], [5.65, 0.2], [8.0, 0.32]]),

  // elma
  fall: track([[5.12, 0], [HIT, 1]]),
  appleSize: zoomTrack([[HIT, 0.1], [6.0, 0.19], [6.5, 0.52], [7.0, 1.12], [7.5, 2.3], [APPLE_END, 4.6]]),
  appleRot: track([[HIT, 0.1], [6.05, -0.5], [6.7, -0.16], [7.2, 0.0]]),

  // atölye (birim: ekranı kaplayan yükseklik)
  shopZ: zoomTrack([[6.6, 0.03], [7.1, 0.085], [7.45, 0.27], [7.7, 0.72], [7.84, 0.99], [7.95, 1.04], [8.4, 1.11], [9.5, 1.36], [10.1, 1.95], [10.8, 4.4]]),
  shopZTall: zoomTrack([[6.6, 0.03], [7.1, 0.085], [7.45, 0.27], [7.7, 0.72], [7.84, 0.98], [7.95, 1.03], [8.4, 1.09], [9.5, 1.34], [10.1, 1.8], [10.8, 3.6]]),
  shopX: track([[7.9, 0.5], [8.4, 0.512], [9.4, 0.55], [10.1, 0.505], [10.6, 0.492]]),
  shopXTall: track([[7.9, 0.5], [8.4, 0.488], [9.0, 0.474], [9.4, 0.468], [10.1, 0.486], [10.6, 0.492]]),
  shopY: track([[7.9, 0.5], [9.4, 0.43], [10.1, 0.452], [10.6, 0.46]]),
  shopDolly: track([[7.9, 0], [9.5, 0.24], [10.8, 0.45]]),
  beamPower: track([[7.9, 0.75], [9.0, 0.95], [10.3, 1.9]]),

  // prizmanın içi
  enter: track([[LIGHT_IN, -0.09], [10.12, 0.0], [10.45, 0.34], [10.85, 1.7]]),
  travel: track([[LIGHT_IN, 0], [10.6, 0.75], [11.6, 1.75], [13.1, 3.5]]),
  split: track([[10.55, 0], [11.1, 0.05], [11.7, 0.22], [12.3, 0.46], [13.0, 0.9]]),
  turn: track([[LIGHT_IN, 0.52], [13.1, 1.25]]),
  exit: track([[11.85, 0], [12.15, 0.09], [12.55, 0.4], [13.0, 1.5]]),

  // oda
  roomZ: zoomTrack([[ROOM_IN, 0.2], [12.15, 0.36], [12.6, 0.74], [13.0, 1.03], [TOTAL, 1.24]]),
  roomDolly: track([[12.6, -0.1], [TOTAL, 0.14]]),
  beam: track([[12.55, 0], [13.36, 1]]),
  paint: track([[13.42, 0], [13.7, 0.27], [14.2, 0.5], [TOTAL - 0.03, 1]]),
};
