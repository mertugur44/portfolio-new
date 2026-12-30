import { CLOCK } from './clock';
import { track, zoomTrack } from './math';

/**
 * Filmin saati. Kaydırmanın bu saate nasıl çevrildiği clock.ts'tedir.
 *
 *  0.0 –  0.9  müze duvarındaki tablo büyür; duvar, plaka ve çerçeve ekrandan çıkar
 *  0.9 –  2.1  İngiltere'ye dalış, bulutlar (SWAP'te ekran tamamen buluttur)
 *  2.1 –  3.2  manzaranın tamamı
 *  3.2 –  4.0  yaklaşma, elma düşer (HIT)
 *  4.0 –  4.9  elma kameraya gelir, parlak noktası kepenkteki deliğe dönüşür (HOLE)
 *  5.0 – 10.5  beyaz ışık odada yelpaze gibi açılarak ilerler, üç durak
 * 10.5 – 11.2  prizma parlar, renkler çıkar, ekran kararır (ROOM'da zifiri karanlık)
 * 11.2 – 11.6  karanlıkta tuvalin silueti
 * 11.6 – 14.6  altı ışık sırayla vurur, odayı onlar aydınlatır
 * 14.6 – 15.1  tuval okunur
 * 15.1 – 15.7  tuvale dalış, renkler yüzümüze patlar (BURST'te ekran tamamen boyadır)
 * 15.7 – 17.2  gözlemevi görünür, başlık, renkler gezegenlere toplanır
 * 16.7 – 18.7  eşyalar uçar, altı yetenek sırayla belirir ve birlikte okunur
 * 18.7 – 19.45 elmanın içine giriş (TOTAL'de ekran elmanın kırmızı kabuğudur)
 *
 * Sonraki bölüm buradan devam eder: TOTAL'i ve CLOCK'u uzat, Film.scene'e yeni dalı ekle.
 */
export const TOTAL = 19.45;
/** Tuval sahnesinin bittiği an. */
export const ROOM_END = 14.6;
/** Kaydırılan ekran sayısından filmin saatine. */
export const clock = track(CLOCK);

export const SWAP = 2.15;
export const HIT = 3.95;
export const HOLE = 4.92;
export const PRISM = 10.5;
export const ROOM = 11.2;

/** Altı ışığın tuvale değdiği anlar ve her birinin yolda geçirdiği süre. */
export const HITS = [11.88, 12.3, 12.72, 13.14, 13.56, 13.98];
export const FLIGHT = 0.32;
export const SPREAD = 0.4;

/** Tuvale dalışın başladığı ve ekranın tamamen boya olduğu an. */
export const DIVE = 15.1;
export const BURST = 15.72;
export const TITLE = [15.93, 16.62];
/** Her rengin gezegenine toplanmaya başladığı ve gezegenin oluştuğu an. */
export const GATHER = [0, 1, 2, 3, 4, 5].map((i): [number, number] => [16.1 + 0.06 * i, 16.68 + 0.09 * i]);
/** Yetenek yazılarının belirdiği anlar. */
export const SKILL_AT = [0, 1, 2, 3, 4, 5].map((i) => 16.72 + 0.09 * i);
/** Elmaya girişin başladığı an. */
export const FALL_IN = 18.67;

/** Durak yazıları: belirmeye başladığı ve tamamen söndüğü an. Hiçbiri öbürüyle çakışmaz. */
export const STOPS: [number, number][] = [[5.9, 7.42], [7.45, 8.97], [9, 10.52]];
export const STOP_FADE = 0.11;

/** Hareketi azalt açıkken gösterilen duruşlar. */
export const STILLS = [0, 1.3, 2.95, 4.03, 5.5, 6.7, 8.25, 9.8, 10.8, 11.5, ...HITS.slice(0, 5).map((h) => h + 0.32), ROOM_END, 16.27, 18.3, TOTAL];

export const T = {
  // çerçeve + Dünya
  earthZ: zoomTrack([[0, 1], [0.45, 1.1], [0.9, 1.34], [1.5, 2.2], [2.2, 3.9]]),
  earthY: track([[0, 0.5], [0.5, 0.497], [1.4, 0.47], [2.3, 0.469]]),
  earthX: track([[0, 0.5], [0.5, 0.5005], [1.4, 0.5035], [2.3, 0.5045]]),
  /** Tablo duvarda ekranın %85'i kadardır; kamera yaklaşınca eski boyuna gelir. */
  hang: track([[0, 0], [0.45, 0.4], [1.25, 1]]),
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
  shopZ: zoomTrack([[4.7, 3.1], [HOLE, 2.7], [5.25, 1.95], [5.75, 1.5], [7.3, 1.4], [PRISM, 1.34], [ROOM, 1.32]]),
  shopZTall: zoomTrack([[4.7, 2.6], [HOLE, 2.2], [5.25, 1.5], [5.75, 1.14], [7.3, 1.07], [PRISM, 1.03], [ROOM, 1.02]]),
  /** Dar ekranda kameranın ışığın ucuna göre yeri: ilk durakta önden bekler, ışık ekranı geçer. */
  leadTall: track([[5.0, 0], [5.92, 0.043], [6.7, 0.002], [7.43, -0.026], [ROOM, -0.028]]),
  /** Işığın ucu: 0 delik, 1 prizma. Hızı duraklarda düşer ama hiç sıfırlanmaz. */
  light: track([[4.98, 0], [5.35, 0.11], [5.92, 0.31], [7.43, 0.545], [8.98, 0.785], [PRISM, 1]]),

  // tuval
  roomZ: zoomTrack([[ROOM, 0.96], [ROOM_END, 1.05]]),
  dive: zoomTrack([[ROOM_END, 1], [DIVE, 1.06], [DIVE + 0.3, 1.5], [BURST, 4.2]]),

  // patlama ve gözlemevi
  rush: track([[DIVE, 0], [DIVE + 0.35, 0.35], [BURST, 1.05], [BURST + 0.65, 1.55]]),
  obsZ: zoomTrack([[BURST, 1], [16.4, 1.025], [FALL_IN, 1.1], [FALL_IN + 0.3, 2.1], [FALL_IN + 0.55, 9.5], [TOTAL, 50]]),
};
