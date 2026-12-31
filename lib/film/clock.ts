/** Hikâye yazısı okunsun diye filme eklenen süreler: renkler dağılınca uzayda ve gözlem odasında elma yalnız kalınca. */
export const SPACE = 1.38;
export const LONE = 1.55;
const BOTH = SPACE + LONE;
/** Filmin son anı. */
export const TOTAL = 27.56 + BOTH;
/**
 * Kaydırma -> film saati. Soldaki kaydırılan ekran sayısı, sağdaki filmin o anki saati.
 * Işık yolculuğu (5.0 – 10.5) baştan sona aynı hızda akar ki üç durak eşit okunsun.
 * Çayır yerine oturunca (2.7) elma kopana (3.45) kadar yaklaşık 1,6 ekran geçer: sahne tanınır, sağdaki gökte yazı okunur.
 * Hikâye yazılarının durduğu yerlerde (timeline.ts, TALES) saat ağırlaşır: her yazı en az 0,7 ekran kıpırdamadan durur.
 * Kopmadan hemen önceki nokta (3.289), düşüşün saatini uzatmadan önceki hızıyla başlatır.
 * Tuvalden önceki karanlık (11.2 – 11.56) kısa geçilir: boş ekranda kaydırılmaz.
 */
export const START: [number, number][] = [
  [0, 0],
  [0.62, 0.85],
  [1.2, 1.64],
  // bulutların içi: yazı toplanır, okunur, bulutlarla yana dağılır
  [1.5, 1.92],
  [2.37, 2.25],
  [2.74, 2.53],
  [2.93, 2.7],
  // çayır
  [3.25, 2.92],
  [4.15, 3.2],
  [4.426, 3.289],
  [4.506, 3.45],
  [4.875, 3.95],
  // elma başa değince zaman ağırlaşır; yazı gidince elma kameraya gelir
  [4.975, 4.04],
  [5.125, 4.11],
  [5.825, 4.3],
  [6.075, 4.43],
  [6.825, 4.915],
  [6.934, 5],
  // ışık odaya girer, Newton'un sağındaki duvar açılınca kamera ağırlaşır
  [7.19, 5.35],
  [7.41, 5.5],
  [8.15, 5.655],
  [8.4, 5.715],
  [8.48, 5.82],
  [11.573, 10.1],
  [11.862, 10.5],
  // prizma: renkler ağır ağır açılır
  [11.912, 10.56],
  [12.16, 10.68],
  [12.9, 10.86],
  [13.17, 10.97],
  [13.39, 11.2],
  [13.57, 11.56],
  // altı ışık eşit aralıkla vurur, saat bu bölümde hiç hız değiştirmez
  [16.042, 14.457],
  [16.164, 14.6],
  [17.198, 15.72],
];
const BURST_AT = START[START.length - 1][0];

/**
 * Patlamadan (15.72) sonrası bire birdir: bir ekran, bir birim. Dışındakiler buradadır.
 * slope: okuma süresi kaydırılan piksele bağlıdır; 1230 piksel ve üstü boyda bir birim bir ekrandır, daha kısa ekranda
 * yolu uzar, slope ekran kısaldıkça kaç kat fazla uzadığıdır. Tur (16 – 19), sonra toplu görünüm (19 – 20.12) ve sertifikalar (22.94 – 23.92); aşağıda bunlara SPACE eklenir.
 * more: yazısı uzun olan yer bu kadar kat uzun sürer.
 * rate: bir birimin kaç ekran sürdüğü. Az şey değişen yer kısalır, çok şey değişen yer uzar.
 */
const FULL = 1230;
const MOST = 2.2;
const PACED: { from: number; to: number; slope?: number; more?: number; rate?: number }[] = [
  { from: 16 + SPACE, to: 16.5 + SPACE, slope: 0.9, more: 1.25 },
  { from: 16.5 + SPACE, to: 17 + SPACE, slope: 0.9, more: 1.2 },
  { from: 17 + SPACE, to: 17.5 + SPACE, slope: 0.9, more: 1.4 },
  { from: 17.5 + SPACE, to: 18 + SPACE, slope: 0.9 },
  { from: 18 + SPACE, to: 18.5 + SPACE, slope: 0.9, more: 1.1 },
  { from: 18.5 + SPACE, to: 19 + SPACE, slope: 0.9, more: 1.25 },
  { from: 19 + SPACE, to: 20.12 + SPACE, slope: 0, more: 1.35 },
  // kubbenin dibinden odaya geri çekiliş
  { from: 20.12 + SPACE, to: 20.85 + SPACE, rate: 1.16 },
  // oda yerinde, eşyalar henüz kalkmamış
  { from: 21.08 + SPACE, to: 21.5 + SPACE, rate: 0.72 },
  // beş sertifika karşımızda durur ve okunur (certificates.ts HOLD)
  { from: 22.94 + SPACE, to: 23.92 + SPACE, slope: 0, more: 1.1 },
  // elmanın içine giriş
  { from: 24.35 + BOTH, to: 25.15 + BOTH, rate: 1.36 },
  // elmadan duvara geri sarma; eğrisini timeline.ts verir. Sahneler geriye giderken seçilsin diye ağırdır;
  // elma dalına kalkarken ve ağaçtan uzaklaşırken yumuşakça biraz daha ağırlaşır
  { from: 25.15 + BOTH, to: 25.56 + BOTH, rate: 2.72 },
  ...[0.25, 0.75, 1.15, 1.35, 1.35, 1.15, 0.75, 0.25].map((k, i) => ({ from: 25.56 + BOTH + 0.08 * i, to: 25.64 + BOTH + 0.08 * i, rate: 2.72 + 1.428 * k })),
  { from: 26.2 + BOTH, to: 26.9 + BOTH, rate: 2.72 },
  // plaka düştükten sonra kaydıracak bir şey kalmaz
  { from: 27.06 + BOTH, to: TOTAL, rate: 0.6 },
];
type Zone = (typeof PACED)[number];
const span = (z: Zone) => z.to - z.from;
const FREE = TOTAL - 15.72 + PACED.reduce((sum, z) => sum + span(z) * ((z.rate ?? 0) - 1), 0);
const TIED = PACED.filter((z) => z.slope !== undefined);
const stretch = (h: number, { rate, slope = 0, more = 1 }: Zone) => rate ?? more * Math.max(1, Math.min(MOST, (FULL * (1 + slope)) / h - slope));

/** Ekranın boyuna göre kaydırılan ekran sayısı. */
export const screens = (h: number) => BURST_AT + FREE + TIED.reduce((sum, z) => sum + span(z) * stretch(h, z), 0);

/** Aynı uzunluk CSS olarak: sayfa, screens + 1 ekran boyundadır. */
export const HEIGHT = `calc(${((BURST_AT + FREE + 1) * 100).toFixed(2)}lvh + ${TIED.map(
  (z) => `${(span(z) * (z.more ?? 1)).toFixed(4)} * max(100lvh, min(${MOST * 100}lvh, ${FULL * (1 + z.slope!)}px - ${z.slope! * 100}lvh))`,
).join(' + ')})`;

/** Kaydırma -> saat noktaları. Hızın değiştiği yerler kısa tutulur ki durakların süresi eşit kalsın. */
export function clockPoints(h: number): [number, number][] {
  const SOFT = 0.08;
  const out: [number, number][] = [...START];
  let [s, t] = [BURST_AT, 15.72];
  const go = (to: number, rate = 1) => {
    if (to - t < 1e-6) return;
    s += (to - t) * rate;
    t = to;
    out.push([s, t]);
  };
  for (const z of PACED) {
    const k = stretch(h, z);
    go(z.from - SOFT);
    go(z.from);
    go(z.from + SOFT, k);
    go(z.to - SOFT, k);
    go(z.to, k);
  }
  if (t < TOTAL) {
    go(t + SOFT);
    go(TOTAL);
  }
  return out;
}
