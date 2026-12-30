import { track, zoomTrack } from './math';

/**
 * Filmin saati. 1 birim = bir ekran boyu kaydırma.
 *
 *  0.0 –  0.9  ekranı saran çerçeve kenarlardan çıkar
 *  0.9 –  2.1  İngiltere'ye dalış, bulutlar (SWAP'te ekran tamamen buluttur)
 *  2.1 –  3.2  manzaranın tamamı
 *  3.2 –  4.0  yaklaşma, elma düşer (HIT)
 *  4.0 –  4.9  elma kameraya gelir, parlak noktası kepenkteki deliğe dönüşür (HOLE)
 *  5.0 –  7.1  beyaz ışık odada ilerler, üç durak
 *  7.1 –  7.9  prizma, renkler, tuvale yaklaşma (ROOM'da 7. resme geçilir)
 *  7.9 – 10.3  altı ışık sırayla vurur
 */
export const TOTAL = 10.3;

export const SWAP = 2.15;
export const HIT = 3.95;
export const HOLE = 4.92;
export const PRISM = 7.12;
export const ROOM = 7.74;
export const ROOM_FULL = 7.92;

/** Altı ışığın tuvale değdiği anlar ve her birinin yolda geçirdiği süre. */
export const HITS = [8.1, 8.41, 8.72, 9.03, 9.34, 9.65];
export const FLIGHT = 0.22;
export const SPREAD = 0.42;

/** Işığın delikten prizmaya yolundaki duraklar (yolun oranı olarak). */
export const STOPS = [0.348, 0.58, 0.812];

/** Hareketi azalt açıkken gösterilen duruşlar. */
export const STILLS = [0.05, 1.3, 2.95, 4.03, 5.92, 6.42, 6.94, 7.45, 7.88, ...HITS.slice(0, 5).map((h) => h + 0.28), TOTAL];

export const T = {
  // çerçeve + Dünya
  earthZ: zoomTrack([[0, 1], [0.45, 1.1], [0.9, 1.34], [1.5, 2.2], [2.2, 3.9]]),
  earthY: track([[0, 0.5], [0.5, 0.497], [1.4, 0.47], [2.3, 0.469]]),
  earthX: track([[0, 0.5], [0.5, 0.5005], [1.4, 0.5035], [2.3, 0.5045]]),
  sweep: track([[0, -0.5], [0.95, 0.8]]),
  haze: track([[1.5, 0], [2.15, 0.75]]),

  // bulutlar
  cloudZ: track([[1.25, 0], [1.72, 1.15], [2.0, 2.5], [2.32, 4.0], [2.75, 5.5], [3.25, 6.5]]),
  wallIn: track([[1.8, 0], [2.09, 1]]),
  wallOut: track([[2.2, 1], [2.68, 0]]),
  wallZoom: zoomTrack([[1.75, 1], [2.75, 2.0]]),
  night: track([[1.9, 0], [2.5, 1]]),

  // Newton: önce resmin tamamı, sonra yavaşça yaklaşma
  newtonZ: zoomTrack([[2.1, 1.0], [2.8, 1.025], [3.2, 1.12], [HIT, 1.6], [4.5, 1.76], [5.0, 1.9]]),
  newtonX: track([[2.1, 0.5], [2.8, 0.49], [HIT, 0.4], [5.0, 0.39]]),
  newtonY: track([[2.1, 0.49], [2.8, 0.49], [3.3, 0.52], [HIT, 0.635], [5.0, 0.65]]),
  newtonZTall: zoomTrack([[2.1, 0.55], [2.8, 0.6], [3.3, 0.72], [HIT, 1.02], [5.0, 1.18]]),
  newtonXTall: track([[2.1, 0.58], [2.6, 0.51], [3.2, 0.42], [HIT, 0.365], [5.0, 0.355]]),
  newtonYTall: track([[2.1, 0.3], [2.8, 0.35], [3.3, 0.45], [HIT, 0.605], [5.0, 0.65]]),
  newtonDolly: track([[2.1, -0.06], [HIT, 0.14], [5.0, 0.2]]),

  // elma (ekran boyuna göre)
  fall: track([[3.5, 0], [HIT, 1]]),
  appleSize: zoomTrack([[HIT, 0.042], [4.12, 0.1], [4.4, 0.36], [4.7, 0.98], [HOLE, 1.55], [5.15, 1.95]]),
  appleRot: track([[HIT, 0.1], [4.15, -0.5], [4.5, -0.16], [4.8, 0.0]]),

  // atölye (1 = resmin boyu ekranı kaplar)
  shopZ: zoomTrack([[4.7, 3.1], [HOLE, 2.7], [5.25, 1.95], [5.65, 1.52], [7.0, 1.36], [7.35, 1.42], [7.85, 1.7]]),
  shopZTall: zoomTrack([[4.7, 2.6], [HOLE, 2.2], [5.25, 1.5], [5.65, 1.12], [6.9, 1.02], [7.35, 0.98], [7.85, 0.74]]),
  /** Işığın ucu: 0 delik, 1 prizma. */
  light: track([[4.98, 0], [5.35, 0.11], [5.78, STOPS[0]], [6.28, STOPS[1]], [6.78, STOPS[2]], [PRISM, 1]]),

  // tuval
  roomZ: zoomTrack([[7.4, 0.96], [TOTAL, 1.06]]),
};
