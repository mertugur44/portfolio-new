import { CLOCK, TOTAL } from './clock';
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
 * 15.7 – 16.4  uzay: renkler dağılır, ilk gezegenin yanı başındayız
 * 16.4 – 17.1  kamera geri çekilir, öteki beşi uzaklıklarına göre birer birer kadraja girer
 * 17.1 – 18.6  altı yetenek birlikte okunur, çekiliş ağırca sürer
 * 18.6 – 19.5  çekiliş sürer: gökyüzünün, açık kubbeli bir gözlem odasından göründüğü anlaşılır
 * 19.5 – 19.7  oda sakin
 * 19.7 – 21.5  (LIFT) her şey titrer; önce kâğıtlar ve tüy, sonra masadakiler, en son ağırlar havalanır
 * 21.1 – 22.0  (ALONE) masada yalnız elma kalır, oda loşlaşır, yıldız ışığı onda toplanır
 * 22.0 – 22.5  elmanın içine giriş (APPLE_END'de ekran elmanın kırmızı kabuğudur)
 * 22.5 – 22.9  kabuktan geri çekiliş; elma Newton'un başının üstünde asılı (HANG)
 * 22.9 – 23.4  elma yukarı çıkar, dalın altına asılır; Newton kitabına döner
 * 23.4 – 24.2  açılışın tersi: ağaç, bulutlar, Dünya, çerçeve, duvar (T.back filmi geri okur)
 * 24.2 – 25.5  müze kapanır: plakanın vidası düşer, logolar belirir, ışıklar sırayla söner
 */
export { TOTAL };
/** Gözlem odası bölümünün bittiği an. */
export const APPLE_END = 22.49;
/** Elmanın havada asılı kaldığı an; sonra zaman geri akar. */
const E = APPLE_END;
export const HANG = E + 0.45;
/** Geri sarmanın müze duvarında durduğu an: elmadan çıkıştan buraya 1,75 ekran sürer. */
export const WALL_AT = E + 1.75;
/** Plakanın sağ vidasının düştüğü an. */
export const DROP = WALL_AT + 0.1;
/** Üç logonun belirdiği anlar. */
export const LOGOS = [0, 1, 2].map((i) => DROP + 0.38 + 0.08 * i);
/** Sergi ışıklarının söndüğü anlar: duvarın solu, sağı, sonra genel ışık. */
export const LIGHTS_OUT = [DROP + 0.72, DROP + 0.84, DROP + 0.98];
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
/** Renk tozunun her gezegene toplandığı aralık. İlki patlamanın içinden belirir, ötekiler kadraja girerken. */
export const GATHER = [0, 1, 2, 3, 4, 5].map((i): [number, number] => (i ? [BURST + 0.3 + 0.07 * i, BURST + 0.95 + 0.07 * i] : [BURST + 0.02, BURST + 0.5]));
/** İlk yetenek yazısının belirdiği an ve hepsinin birlikte söndüğü an. */
export const SKILL_AT = BURST + 0.42;
export const SKILL_END = BURST + 2.84;
/** Odanın kenarlardan kadraja girmeye başladığı an. */
export const REVEAL = BURST + 2.7;
/** Sessizliğin bitip eşyaların titremeye başladığı an. Önce kâğıtlar ve tüy, sonra masadakiler, en son ağırlar kalkar. */
export const LIFT = BURST + 4.0;
/** Masada yalnız elmanın kaldığı, odanın loşlaşıp ışığın onda toplandığı aralık. */
export const ALONE: [number, number] = [LIFT + 1.4, LIFT + 1.8];
/** Elmaya girişin başladığı an. */
export const FALL_IN = LIFT + 2.25;

/** Durak yazıları: belirmeye başladığı ve tamamen söndüğü an. Üçü eşit sürer; biri sönerken öbürü başlar. */
export const STOPS = [0, 1, 2].map((i): [number, number] => [5.72 + 1.42 * i, 5.72 + 1.42 * i + 1.46]);
export const STOP_FADE = 0.12;
/** Yazı ekranda bu paydan belirir ve durağı boyunca GLIDE kadar sola kayar (ekran enine oran). */
export const STOP_FROM = 0.52;
export const GLIDE = 0.15;

/** Hareketi azalt açıkken gösterilen duruşlar. */
export const STILLS = [0, 1.3, 2.95, 4.03, 5.5, 6.45, 7.87, 9.29, 10.8, 11.5, ...HITS.slice(0, 5).map((h) => h + 0.32), ROOM_END, BURST + 2.2, LIFT + 0.95, FALL_IN - 0.05, APPLE_END, HANG, E + 0.88, TOTAL];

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
  shopZ: zoomTrack([[4.7, 3.1], [HOLE, 2.7], [5.25, 1.95], [STOPS[0][0], 1.4], [STOPS[2][1], 1.4], [PRISM, 1.34], [ROOM, 1.32]]),
  shopZTall: zoomTrack([[4.7, 2.6], [HOLE, 2.2], [5.25, 1.5], [STOPS[0][0], 1.07], [STOPS[2][1], 1.07], [PRISM, 1.03], [ROOM, 1.02]]),

  // tuval
  roomZ: zoomTrack([[ROOM, 0.96], [ROOM_END, 1.05]]),
  dive: zoomTrack([[ROOM_END, 1], [DIVE, 1.06], [DIVE + 0.3, 1.5], [BURST, 4.2]]),

  // patlama, uzay ve gözlem odası
  rush: track([[DIVE, 0], [DIVE + 0.35, 0.35], [BURST, 1.05], [BURST + 0.65, 1.55]]),
/** Göğün kendisi: baştan sona yavaşça uzaklaşır. */
  skyZ: zoomTrack([[BURST, 1.34], [BURST + 0.6, 1.17], [BURST + 1.5, 1.06], [SKILL_END, 1.0], [FALL_IN, 0.99]]),
  /** Kameranın ilk gezegene uzaklığı: yanı başından başlar, altısı da görünene dek çekilir, sonra ağırca sürer. */
  retreat: zoomTrack([[BURST, 0.17], [BURST + 0.45, 0.235], [BURST + 0.66, 0.29], [BURST + 1.0, 0.58], [BURST + 1.3, 0.92], [BURST + 1.6, 0.985], [SKILL_END, 1.02], [REVEAL + 1.1, 1.03], [FALL_IN, 1.035]]),
  /** Aynı çekilişte kameranın yana dönüşü (ekran eni): başta yalnız ilk gezegene bakar, dönerken ötekiler sırayla kadraja girer. */
  turn: track([[BURST, 1], [BURST + 0.52, 0.95], [BURST + 0.95, 0.42], [BURST + 1.36, 0]]),
  /** Oda, son duruşuna göre kaç kat yakında: önce kubbenin dibindeyiz, geri çekiliriz. */
  obsBack: zoomTrack([[REVEAL, 17], [REVEAL + 0.26, 7], [REVEAL + 0.55, 2.5], [REVEAL + 0.82, 1.3], [REVEAL + 1.1, 1.02], [FALL_IN, 1]]),
  obsZ: zoomTrack([[LIFT, 1], [FALL_IN, 1.03], [FALL_IN + 0.24, 1.9], [FALL_IN + 0.42, 9], [APPLE_END, 50]]),

  /** Elma yükselirken kamera Newton'la dala yakın durur; geri sarma başlayınca bırakır. */
  lean: track([[APPLE_END, 1], [E + 0.76, 1], [E + 1.04, 0]]),
  /** Son bölümde filmin okunduğu eski an: elmanın başa değdiği yerden açılışa kadar geriye. */
  back: track([
    [APPLE_END, 3.935], [HANG, 3.928], [E + 0.55, 3.82], [E + 0.66, 3.66], [E + 0.78, 3.5], [E + 0.89, 3.36],
    // buradan sonrası tek nefes: yavaş kalkar, ortada sabit hızla akar, duvarda yumuşak durur
    [E + 1.0, 3.06], [E + 1.12, 2.62], [E + 1.24, 2.12], [E + 1.36, 1.6], [E + 1.48, 1.08], [E + 1.59, 0.6], [E + 1.68, 0.24], [WALL_AT, 0]]),
};
