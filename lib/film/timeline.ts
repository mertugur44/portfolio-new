import type { Section, Tale } from '../content';
import { clockPoints, FULL, LONE, READING, screens, SPACE, TOTAL } from './clock';
import { glide, range, track, zoomTrack, type Track } from './math';

/**
 * Filmin saati. Kaydırmanın bu saate nasıl çevrildiği clock.ts'tedir.
 *
 *  0.0 –  0.9  müze duvarındaki tablo büyür; duvar, etiket ve çerçeve ekrandan çıkar
 *  0.9 –  2.1  İngiltere'ye dalış, bulutlar (SWAP'te ekran tamamen buluttur)
 *  2.1 –  2.7  manzaranın tamamı
 *  2.7 –  3.2  (STAY) bir ekran boyunca çok yavaş yaklaşma; bulutlar çekilir, yapraklar kıpırdar, sağdaki gökte yazı okunur
 *  3.2 –  4.0  yaklaşma, elma düşer (HIT)
 *  4.0 –  4.9  elma kameraya gelir, parlak noktası kepenkteki deliğe dönüşür (HOLE)
 *  5.0 –  5.3  ışık delikten girer; karanlık kepenkte hikâye yazısı okunur
 *  5.3 – 10.5  beyaz ışık odada yelpaze gibi açılarak ilerler, üç durak
 * 10.5 – 11.2  prizma parlar, renkler çıkar, ekran kararır (ROOM'da zifiri karanlık)
 * 11.2 – 11.6  karanlıkta tuvalin silueti
 * 11.6 – 14.6  altı ışık sırayla vurur, odayı onlar aydınlatır
 * 14.6 – 15.1  tuval okunur
 * 15.1 – 15.7  tuvale dalış, renkler yüzümüze patlar (BURST'te ekran tamamen boyadır)
 * 15.7 – 17.2  uzay: renkler dağılıp göğe karanlık çökerken hikâye yazısı okunur; gidince ilk gezegen görünür
 * 17.3 – 20.3  gezegen turu: kamera hep geri gider; altı durak, her birinde tek gezegen ve tek yazı
 * 20.3 – 21.4  altısı birlikte, yazılarıyla
 * 21.3 – 22.4  gökyüzünün, açık kubbeli bir gözlem odasından göründüğü anlaşılır
 * 22.5 – 24.3  (LIFT) her şey titrer; önce kâğıtlar ve tüy, sonra masadakiler, en son ağırlar havalanır;
 *              beş çerçeveli sertifika ekranın altından onlarla birlikte yükselir (certificates.ts)
 * 24.2 – 25.2  sertifikalar karşımızda durur, oda arkalarında loşlaşır; sonra kubbeden göğe çıkarlar
 * 25.1 – 25.9  bütün eşyalar da onlarla yükselir: ortadakiler kubbeden göğe, kenardakiler ekranın üstünden çıkar
 * 25.3 – 25.8  (ALONE) oda iyice loşlaşır, yıldız ışığı masada yalnız kalan elmada toplanır
 * 25.8 – 26.5  elma hafifçe titrer (SHIVER), ağırlığını kaybedip masadan yükselir (RISE_AT); son hikâye yazısı okunur
 * 26.5 – 27.3  yükselen elmanın içine giriş; yazının tozu elmaya akar (APPLE_END'de ekran elmanın kırmızı kabuğudur)
 * 27.3 – 28.4  geri sarma (rewind): kabuktan geri çekiliş, elma aynı yükselişle Newton'un başının üstünden dalına döner
 * 28.4 – 29.1  (READS) Newton ağacın altında kitabını okur, kamera çok yavaş geri çekilir
 * 28.9 – 30.0  bulutlar, Dünya, çerçeve, duvar; duvarda uzun ve yumuşak bir duruş (WALL_AT)
 * 30.0 – 30.6  müze kapalıdır: karanlık, örtülü tablo; etiketin vidası düşer, etiket dik sarkar, arkasındaki logolar yanar
 *
 * Yedi hikâye yazısının anları TALES'tedir; nasıl çizildikleri story.ts'te.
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
/** Çayırın sakin sakin seyredildiği aralık. Yazı ağacın sağındaki boş göktedir; yerini Film.sky ölçer. */
export const STAY: [number, number] = [2.7, 3.2];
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
export const TOUR = BURST + 0.28 + SPACE;
export const STEP = 0.5;
export const TOUR_END = TOUR + 6 * STEP;
/** Renk tozunun her gezegene toplandığı aralık: durağına gelirken. */
export const GATHER = [0, 1, 2, 3, 4, 5].map((i): [number, number] => [TOUR + STEP * (i - 0.35), TOUR + STEP * (i + 0.45)]);
/** Turdan sonra altı yazının birlikte yeniden belirdiği ve söndüğü an. */
export const ALL_AT = TOUR_END + 0.04;
export const SKILL_END = BURST + 4.4 + SPACE;
/** Odanın kenarlardan kadraja girmeye başladığı an. */
export const REVEAL = SKILL_END - 0.14;
/** Sessizliğin bitip eşyaların titremeye başladığı an. Önce kâğıtlar ve tüy, sonra masadakiler, en son ağırlar kalkar. */
export const LIFT = REVEAL + 1.3;
/** Masada yalnız elmanın kaldığı, odanın loşlaşıp ışığın onda toplandığı aralık. */
export const ALONE: [number, number] = [LIFT + 2.75, LIFT + 3.2];
/** Yalnız kalan elmanın titremeye başladığı ve masadan ayrıldığı an. */
export const SHIVER = LIFT + 3.28;
export const RISE_AT = LIFT + 3.42;
/** Yükselen elmaya girişin başladığı an. */
export const FALL_IN = LIFT + 3.07 + LONE;
/** Gözlem odası bölümünün bittiği an. */
export const APPLE_END = FALL_IN + 0.8;
const E = APPLE_END;
/** Hareketi azalt açıkken gösterilen duruş: elma Newton'un başının üstünde asılı. */
export const HANG = E + 0.57;
/** Havada asılıyken dalından ne kadar aşağıda (1 = başa değdiği yer). */
export const HOVER = 0.955;
/** Geri sarmanın müze duvarında durduğu an. */
export const WALL_AT = E + 1.75 + READING;
/**
 * Geri sarmanın üç payı (0..1), birbirine yumuşakça karışır: elmadan Newton'un okuduğu manzaraya, orada çok yavaş geri çekiliş,
 * manzaradan duvara (uzun ve yumuşak bir duruşla). Yolun ne gösterdiği finale.ts'tedir.
 */
export const rewind = (t: number) => ({
  back: glide(range(t, E, E + 1.3), 0.16, 0.5),
  stay: glide(range(t, E + 1.1, E + 1.95), 0.2, 0.2),
  out: glide(range(t, E + 1.68, WALL_AT), 0.34, 0.42),
});
/** Newton'un okuduğu manzaranın ortası. */
export const READS = E + 1.5;
/** Etiketin sağ vidasının düştüğü an. */
export const DROP = WALL_AT + 0.06;
/**
 * Hikâye yazıları: tozun toplanmaya başladığı, yazının tam olduğu, çözülmeye başladığı ve son zerrenin gittiği an.
 * Tam olduğu süre en az 0,7 ekrandır; saat orada ağırlaşır (clock.ts, START).
 */
export const TALES: Record<Tale, [number, number, number, number]> = {
  bulut: [1.64, 1.92, 2.25, 2.55],
  merak: [2.72, 2.9, 3.134, 3.24],
  an: [HIT, 4.09, 4.3, 4.43],
  // ışık delikten girerken başlar, ilk duraktan (5.72) önce bütünüyle gitmiştir
  isik: [4.96, 5.035, 5.095, 5.3],
  // ışık prizmaya varmadan başlar; tam olduğu an renklerin çıktığı andır (Film.beams)
  renk: [10.16, PRISM + 0.06, 10.84, 10.965],
  // renkler hâlâ ekrandayken yazılmaya başlar, onlar sönerken tamamlanır; gittikten sonra ilk gezegen görünür
  uzay: [BURST + 0.14, BURST + 0.46, BURST + 1.285, TOUR - 0.06],
  // elma masadan yükselirken gelir, okunur; kamera yaklaşınca tozu elmaya akar
  elma: [RISE_AT + 0.04, RISE_AT + 0.16, FALL_IN - 0.04, FALL_IN + 0.24],
};
/** Durak yazıları: belirmeye başladığı ve tamamen söndüğü an. Üçü eşit sürer; biri sönerken öbürü başlar. */
export const STOPS = [0, 1, 2].map((i): [number, number] => [5.72 + 1.42 * i, 5.72 + 1.42 * i + 1.46]);
export const STOP_FADE = 0.12;
/** Yazı ekranda bu paydan belirir ve durağı boyunca GLIDE kadar sola kayar (ekran enine oran). */
export const STOP_FROM = 0.52;
export const GLIDE = 0.15;

/** Hareketi azalt açıkken gösterilen duruşlar. */
export const STILLS = [0, 1.3, 2.12, 3, 4.13, 5.08, 6.45, 7.87, 9.29, 10.78, 11.5, ...HITS.slice(0, 5).map((h) => h + READ + 0.02), ROOM_END, BURST + 1, ...[0, 1, 2, 3, 4, 5].map((i) => TOUR + STEP * (i + 0.5)), SKILL_END - 0.3, LIFT + 0.95, LIFT + 2.2, RISE_AT + 0.4, APPLE_END, HANG, READS, TOTAL];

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

const whole = track(clockPoints(FULL));
const LENGTH = screens(FULL);
/** Saatin t'yi gösterdiği kaydırma (ekran). Kamerası ya da yazısı saate değil kaydırmaya bağlı olan yerler içindir; oralarda ekranın boyu fark etmez. */
export const scrolledAt = (t: number) => {
  let [a, b] = [0, LENGTH];
  for (let i = 0; i < 30; i++) {
    const m = (a + b) / 2;
    if (whole(m) < t) a = m;
    else b = m;
  }
  return b;
};

/**
 * Çayıra bakışta kameranın yolu (STAY'in başından elma kopana): noktaları kaydırma cinsindendir, saatin yavaşlayıp hızlanması
 * kameraya geçmez. Ara noktalar clock.ts'teki kaydırmayla yazılır; yazı okunurken (3,21 – 3,92) kamera neredeyse durur. İki ucunda açılışın kendi eğrisine (whole) aynı hızla bağlanır; elma düşerken kamera eskisi gibidir.
 */
const LOOK = [scrolledAt(STAY[0]), scrolledAt(DROP_AT)];
const lingering = (whole: Track, make: typeof track, ...mid: [number, number][]): Track => {
  const [a, b] = LOOK;
  const near = (t: number): [number, number] => [scrolledAt(t), whole(t)];
  const slow = make([near(STAY[0] - 0.04), near(STAY[0]), ...mid, near(DROP_AT), near(DROP_AT + 0.04)]);
  return (t) => {
    if (t <= STAY[0] || t >= DROP_AT) return whole(t);
    return slow(Math.min(b, Math.max(a, scrolledAt(t))));
  };
};

/** Çayırın seyredilen payı (0..1), kaydırmayla eşit akar: bulutlar, gök ve ışık bununla yürür. */
export const seen = (t: number) => range(t <= STAY[0] ? LOOK[0] : scrolledAt(Math.min(t, DROP_AT)), LOOK[0], LOOK[1]);

/**
 * Yalnız kalan elmanın masadan yüksekliği (oda resminin boyuna oranla): ağırca kopar, yükselir; kamera içine girerken de
 * yükselmeyi sürdürür, geri sarma aynı yükselişi dalına kadar götürür (finale.ts).
 */
export const lifted = (t: number) => {
  const x = Math.max(0, Math.min(t, FALL_IN) - RISE_AT) / (FALL_IN - RISE_AT);
  return 0.105 * x ** 1.6 + 0.1 * (1 - Math.exp(-3.6 * Math.max(0, t - FALL_IN)));
};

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
  // elma koptuktan sonra kamera artık dönmez, yalnız dala doğru pek az yaklaşır (Film.newtonCam)
  newtonZ: lingering(zoomTrack([[2.1, 1.0], [2.7, 1.03], [DROP_AT, 1.5], [HIT, 1.58], [4.5, 1.72], [5.0, 1.86]]), zoomTrack, [4, 1.122], [4.2, 1.23], [4.35, 1.385]),
  newtonX: lingering(track([[2.1, 0.5], [2.7, 0.497], [DROP_AT, 0.405], [HIT, 0.405]]), track, [4, 0.4943], [4.2, 0.47], [4.35, 0.4275]),
  newtonY: lingering(track([[2.1, 0.5], [2.7, 0.501], [DROP_AT, 0.6], [HIT, 0.6]]), track, [4, 0.506], [4.2, 0.53], [4.35, 0.574]),
  newtonZTall: lingering(zoomTrack([[2.1, 0.55], [2.7, 0.6], [DROP_AT, 0.95], [HIT, 1.0], [5.0, 1.15]]), zoomTrack, [4, 0.645], [4.2, 0.735], [4.35, 0.845]),
  newtonXTall: lingering(track([[2.1, 0.58], [2.6, 0.51], [DROP_AT, 0.37], [HIT, 0.37]]), track, [4, 0.505], [4.2, 0.465], [4.35, 0.405]),
  newtonYTall: lingering(track([[2.1, 0.3], [2.7, 0.35], [DROP_AT, 0.575], [HIT, 0.575]]), track, [4, 0.36], [4.2, 0.425], [4.35, 0.525]),
  newtonDolly: track([[2.1, -0.06], [HIT, 0.14], [5.0, 0.2]]),

  // elma (ekran boyuna göre)
  fall: track([[DROP_AT, 0], [HIT, 1]]),
  /** Başa değen elmanın kameraya gelişi (0..1): sekerken yavaş kalkar, düzgün büyür, deliğe dönüşürken yumuşar. */
  come: (t: number) => glide(range(t, HIT, 5.12), 0.42, 0.34),

  // atölye (1 = resmin boyu ekranı kaplar)
  shopZ: zoomTrack([[4.7, 2.7], [4.9, 2.69], [5.1, 2.45], [5.3, 1.97], [5.55, 1.55], [STOPS[0][0], 1.4], [STOPS[2][1], 1.4], [PRISM, 1.34], [ROOM, 1.32]]),
  shopZTall: zoomTrack([[4.7, 2.2], [4.9, 2.19], [5.1, 1.97], [5.3, 1.55], [5.55, 1.2], [STOPS[0][0], 1.07], [STOPS[2][1], 1.07], [PRISM, 1.03], [ROOM, 1.02]]),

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
  /** Havadaki elmaya yaklaşma: yavaş başlar, düzgün hızlanır, kabuğun içine yumuşakça girer. */
  obsZ: (t: number) => (1 + 0.03 * range(t, LIFT, FALL_IN)) * 36 ** glide(range(t, FALL_IN, APPLE_END), 0.42, 0.3),
};
