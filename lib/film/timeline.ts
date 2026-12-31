import type { Section } from '../content';
import { clockPoints, screens, TOTAL } from './clock';
import { range, track, zoomTrack, type Track } from './math';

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
 * 15.7 – 16.0  uzay: renkler dağılır, ilk gezegenin yanı başındayız
 * 16.0 – 19.0  gezegen turu: kamera hep geri gider; altı durak, her birinde tek gezegen ve tek yazı
 * 19.0 – 20.1  altısı birlikte, yazılarıyla
 * 20.0 – 21.1  gökyüzünün, açık kubbeli bir gözlem odasından göründüğü anlaşılır
 * 21.2 – 22.9  (LIFT) her şey titrer; önce kâğıtlar ve tüy, sonra masadakiler, en son ağırlar havalanır
 * 22.5 – 23.1  (ALONE) masada yalnız elma kalır, oda loşlaşır, yıldız ışığı onda toplanır
 * 23.1 – 23.7  elmanın içine giriş (APPLE_END'de ekran elmanın kırmızı kabuğudur)
 * 23.7 – 24.1  kabuktan geri çekiliş; elma Newton'un başının üstünde asılı (HANG)
 * 24.1 – 24.8  elma kalın dalın önünden geçip yaprakların altındaki yerine çıkar; o yükselirken kamera uzaklaşmaya başlar
 * 24.5 – 25.4  açılışın tersi: ağaç, bulutlar, Dünya, çerçeve, duvar (T.back filmi geri okur)
 * 25.4 – 26.1  müze kapalıdır: karanlık, örtülü tablo; plakanın vidası düşer, plaka dik sarkar, arkasındaki logolar yanar
 */
export { TOTAL };
/** Tuval sahnesinin bittiği an. */
export const ROOM_END = 14.6;
let paced: { h: number; clock: Track; length: number } | undefined;
/** Kaydırma payından (0..1) filmin saatine; h: ekranın boyu, CSS pikseli. */
export const clock = (share: number, h: number) => {
  if (paced?.h !== h) paced = { h, clock: track(clockPoints(h)), length: screens(h) };
  return paced.clock(share * paced.length);
};

/** Filmin bir anına götüren kaydırma payı (0..1). */
export const shareAt = (t: number, h: number) => {
  let [a, b] = [0, 1];
  for (let i = 0; i < 30; i++) {
    const m = (a + b) / 2;
    if (clock(m, h) < t) a = m;
    else b = m;
  }
  return b;
};

export const SWAP = 2.15;
/** Elmanın daldan koptuğu ve başa değdiği an. */
export const DROP_AT = 3.45;
export const HIT = 3.95;
export const HOLE = 4.92;
export const PRISM = 10.5;
export const ROOM = 11.2;

/**
 * Altı ışığın tuvale değdiği anlar. Biri değerken sıradaki yola çıkar; her leke iki aralık boyunca yayılır,
 * yani hep iki renk birden açılır ve tuvalin dolma hızı baştan sona aynı kalır.
 */
const BEAT = 0.38;
export const HITS = [0, 1, 2, 3, 4, 5].map((i) => 11.86 + BEAT * i);
export const FLIGHT = BEAT;
export const SPREAD = 2 * BEAT;
/** Rengin yazısı bu paydan sonra bütünüyle okunur. */
export const READ = 0.42;

/** Tuvale dalışın başladığı ve ekranın tamamen boya olduğu an. */
export const DIVE = 15.1;
export const BURST = 15.72;
/** Gezegen turu: ilk durağın başladığı an ve her durağın süresi. Yazısı uzun olanda daha çok kaydırılır; sınırları clock.ts'te PACED'de de yazar. */
export const TOUR = BURST + 0.28;
export const STEP = 0.5;
export const TOUR_END = TOUR + 6 * STEP;
/** Renk tozunun her gezegene toplandığı aralık: ilki patlamanın içinden, ötekiler durağına gelirken. */
export const GATHER = [0, 1, 2, 3, 4, 5].map((i): [number, number] => (i ? [TOUR + STEP * (i - 0.35), TOUR + STEP * (i + 0.45)] : [BURST + 0.02, BURST + 0.5]));
/** Turdan sonra altı yazının birlikte yeniden belirdiği ve söndüğü an. */
export const ALL_AT = TOUR_END + 0.04;
export const SKILL_END = BURST + 4.4;
/** Odanın kenarlardan kadraja girmeye başladığı an. */
export const REVEAL = SKILL_END - 0.14;
/** Sessizliğin bitip eşyaların titremeye başladığı an. Önce kâğıtlar ve tüy, sonra masadakiler, en son ağırlar kalkar. */
export const LIFT = REVEAL + 1.3;
/** Masada yalnız elmanın kaldığı, odanın loşlaşıp ışığın onda toplandığı aralık. */
export const ALONE: [number, number] = [LIFT + 1.3, LIFT + 1.62];
/** Elmaya girişin başladığı an. */
export const FALL_IN = LIFT + 1.95;
/** Gözlem odası bölümünün bittiği an. */
export const APPLE_END = FALL_IN + 0.52;
/** Elmanın havada asılı kaldığı an; sonra zaman geri akar. */
const E = APPLE_END;
export const HANG = E + 0.45;
/** Havada asılıyken dalından ne kadar aşağıda (1 = başa değdiği yer). */
export const HOVER = 0.955;
/** Elmanın yaprakların altındaki yerine oturduğu an: kamera uzaklaşmayı neredeyse bitirmiştir. */
export const HOME = E + 1.1;
/** Geri sarmanın müze duvarında durduğu an: elmadan çıkıştan buraya 1,75 ekran sürer. */
export const WALL_AT = E + 1.75;
/** Plakanın sağ vidasının düştüğü an. */
export const DROP = WALL_AT + 0.14;
/** Durak yazıları: belirmeye başladığı ve tamamen söndüğü an. Üçü eşit sürer; biri sönerken öbürü başlar. */
export const STOPS = [0, 1, 2].map((i): [number, number] => [5.72 + 1.42 * i, 5.72 + 1.42 * i + 1.46]);
export const STOP_FADE = 0.12;
/** Yazı ekranda bu paydan belirir ve durağı boyunca GLIDE kadar sola kayar (ekran enine oran). */
export const STOP_FROM = 0.52;
export const GLIDE = 0.15;

/** Hareketi azalt açıkken gösterilen duruşlar. */
export const STILLS = [0, 1.3, 2.95, 4.13, 5.5, 6.45, 7.87, 9.29, 10.8, 11.5, ...HITS.slice(0, 5).map((h) => h + READ + 0.02), ROOM_END, ...[0, 1, 2, 3, 4, 5].map((i) => TOUR + STEP * (i + 0.5)), SKILL_END - 0.3, LIFT + 0.95, FALL_IN - 0.05, APPLE_END, HANG, E + 0.88, TOTAL];

/** Menünün götürdüğü anlar: bölümün yazısının okunduğu ilk kare; projelerde altı rengin de açıldığı ve yazılarının okunduğu an. */
export const TARGETS: Record<Section, number> = {
  deneyim: STOPS[0][0] + STOP_FADE + 0.04,
  projeler: HITS[5] + READ + 0.2,
  yetenekler: TOUR + STEP / 2,
  iletisim: TOTAL,
};
/** O an hangi bölümdeyiz? Girişte ve geri sarmada hiçbirinde. */
export const sectionAt = (t: number): Section | null =>
  t < HOLE ? null : t < ROOM ? 'deneyim' : t < BURST ? 'projeler' : t < APPLE_END ? 'yetenekler' : t < WALL_AT ? null : 'iletisim';

export const T = {
  // çerçeve + Dünya
  earthZ: zoomTrack([[0, 1], [0.45, 1.1], [0.9, 1.34], [1.5, 2.2], [2.2, 3.9]]),
  earthY: track([[0, 0.5], [0.5, 0.497], [1.4, 0.47], [2.3, 0.469]]),
  earthX: track([[0, 0.5], [0.5, 0.5005], [1.4, 0.5035], [2.3, 0.5045]]),
  /** Tablo duvarda ekranın %85'i kadardır; kamera yaklaşınca eski boyuna gelir. */
  hang: track([[0, 0], [0.45, 0.4], [1.25, 1]]),
  sweep: track([[0, -0.5], [0.95, 0.8]]),
  haze: track([[1.5, 0], [2.15, 0.75]]),

  /** Üstteki iki plakaya sahnenin vurduğu ışık (1 = girişteki sergi ışığı) ve arkalarına düşürdükleri gölge. */
  lamp: track([
    [0.3, 1], [1.3, 0.84], [2.0, 0.8], [2.6, 0.56], [4.4, 0.54], [HOLE, 0.44], [PRISM, 0.48], [ROOM, 0.34], [12.4, 0.5], [ROOM_END, 0.6],
    [BURST, 0.64], [16.6, 0.52], [REVEAL, 0.52], [LIFT, 0.56], [ALONE[1], 0.44], [HANG, 0.52], [E + 1.1, 0.56], [E + 1.3, 0.66], [WALL_AT - 0.1, 0.4]]),
  cast: track([[0.3, 1], [1.1, 0.45], [E + 1.3, 0.45], [WALL_AT, 1]]),

  // bulutlar
  cloudZ: track([[1.25, 0], [1.72, 1.15], [2.0, 2.5], [2.32, 4.0], [2.75, 5.5], [3.25, 6.5]]),
  wallIn: track([[1.8, 0], [2.09, 1]]),
  wallOut: track([[2.2, 1], [2.68, 0]]),
  wallZoom: zoomTrack([[1.75, 1], [2.75, 2.0]]),
  night: track([[1.9, 0], [2.5, 1]]),

  // Newton: önce resmin tamamı, sonra yavaşça yaklaşma
  // elma koptuktan sonra kamera artık dönmez, yalnız dala doğru pek az yaklaşır (Film.newtonCam)
  newtonZ: zoomTrack([[2.1, 1.0], [2.7, 1.03], [DROP_AT, 1.5], [HIT, 1.58], [4.5, 1.72], [5.0, 1.86]]),
  newtonX: track([[2.1, 0.5], [2.7, 0.497], [DROP_AT, 0.405], [HIT, 0.405]]),
  newtonY: track([[2.1, 0.5], [2.7, 0.501], [DROP_AT, 0.6], [HIT, 0.6]]),
  newtonZTall: zoomTrack([[2.1, 0.55], [2.7, 0.6], [DROP_AT, 0.95], [HIT, 1.0], [5.0, 1.15]]),
  newtonXTall: track([[2.1, 0.58], [2.6, 0.51], [DROP_AT, 0.37], [HIT, 0.37]]),
  newtonYTall: track([[2.1, 0.3], [2.7, 0.35], [DROP_AT, 0.575], [HIT, 0.575]]),
  newtonDolly: track([[2.1, -0.06], [HIT, 0.14], [5.0, 0.2]]),

  // elma (ekran boyuna göre)
  fall: track([[DROP_AT, 0], [HIT, 1]]),
  // önce sekme ve dönüşün sonu, sonra kameraya geliş
  appleSize: zoomTrack([[HIT, 0.042], [4.1, 0.048], [4.24, 0.105], [4.45, 0.4], [4.7, 0.98], [HOLE, 1.55], [5.15, 1.95]]),

  // atölye (1 = resmin boyu ekranı kaplar)
  shopZ: zoomTrack([[4.7, 3.1], [HOLE, 2.7], [5.25, 1.95], [STOPS[0][0], 1.4], [STOPS[2][1], 1.4], [PRISM, 1.34], [ROOM, 1.32]]),
  shopZTall: zoomTrack([[4.7, 2.6], [HOLE, 2.2], [5.25, 1.5], [STOPS[0][0], 1.07], [STOPS[2][1], 1.07], [PRISM, 1.03], [ROOM, 1.02]]),

  // tuval
  roomZ: zoomTrack([[ROOM, 0.96], [ROOM_END, 1.05], [BURST, 1.081]]),
  // hız sıfırdan başlayıp hep artar: hiçbir yerde birden hızlanmaz
  dive: (t: number) => 4.2 ** (range(t, ROOM_END - 0.12, BURST) ** 3),

  // patlama, uzay ve gözlem odası
  rush: track([[DIVE, 0], [DIVE + 0.35, 0.35], [BURST, 1.05], [BURST + 0.65, 1.55]]),
  /** Göğün kendisi: baştan sona yavaşça uzaklaşır; altı yazı birlikte okunurken de durmaz. */
  skyZ: zoomTrack([[BURST, 1.4], [TOUR_END, 1.13], [REVEAL, 1.0], [FALL_IN, 0.99]]),
  /** Oda, son duruşuna göre kaç kat yakında: önce kubbenin dibindeyiz, geri çekiliriz. */
  obsBack: zoomTrack([[REVEAL, 17], [REVEAL + 0.26, 7], [REVEAL + 0.55, 2.5], [REVEAL + 0.82, 1.3], [REVEAL + 1.1, 1.02], [FALL_IN, 1]]),
  obsZ: zoomTrack([[LIFT, 1], [FALL_IN, 1.03], [FALL_IN + 0.24, 1.9], [FALL_IN + 0.42, 9], [APPLE_END, 50]]),

  /** Elma yükselirken kamera Newton'la dala yakın durur; geri sarma başlayınca bırakır. */
  lean: track([[APPLE_END, 1], [E + 0.76, 1], [E + 1.06, 0], [E + 1.3, 0]]),
  /** Son bölümde filmin okunduğu eski an: elmanın başa değdiği yerden açılışa kadar geriye. */
  back: track([
    [APPLE_END, 3.935], [HANG, 3.928], [E + 0.55, 3.82], [E + 0.66, 3.64], [E + 0.78, DROP_AT], [E + 0.89, 3.32],
    // buradan sonrası tek nefes: yavaş kalkar, ortada sabit hızla akar, duvarda yumuşak durur
    [E + 1.0, 3.06], [E + 1.12, 2.62], [E + 1.24, 2.12], [E + 1.36, 1.6], [E + 1.48, 1.08], [E + 1.59, 0.6], [E + 1.68, 0.24], [WALL_AT, 0]]),
};
