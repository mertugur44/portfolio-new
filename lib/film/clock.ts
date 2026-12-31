/**
 * Kaydırma -> film saati. Soldaki kaydırılan ekran sayısı, sağdaki filmin o anki saati.
 * Işık yolculuğu (5.0 – 10.5) baştan sona aynı hızda akar ki üç durak eşit okunsun.
 * Çayır yerine oturunca (2.7) elma kopana (3.45) kadar 1,34 ekran geçer: sahne tanınır, sağdaki göğe yazı gelecektir.
 * Kopmadan hemen önceki nokta (3.289), düşüşün saatini uzatmadan önceki hızıyla başlatır.
 * Tuvalden önceki karanlık (11.2 – 11.56) kısa geçilir: boş ekranda kaydırılmaz.
 */
/** Filmin son anı. */
export const TOTAL = 27.56;
export const START: [number, number][] = [
  [0, 0],
  [0.62, 0.85],
  [1.88, 2.6],
  [1.97, 2.7],
  [2.25, 2.92],
  [3, 3.2],
  [3.226, 3.289],
  [3.306, 3.45],
  // elma başa değdikten sonra: kameraya geliş uzundur ki ağır ağır büyüsün
  [3.675, 3.95],
  [3.8, 4.073],
  [3.86, 4.122],
  [5.13, 4.915],
  [5.239, 5],
  [5.6725, 5.6],
  [8.924, 10.1],
  [9.213, 10.5],
  [9.893, 11.2],
  [10.073, 11.56],
  // altı ışık eşit aralıkla vurur, saat bu bölümde hiç hız değiştirmez
  [12.545, 14.457],
  [12.667, 14.6],
  [13.701, 15.72],
];
const BURST_AT = 13.701;

/**
 * Patlamadan (15.72) sonrası bire birdir: bir ekran, bir birim. Dışındakiler buradadır.
 * slope: okuma süresi kaydırılan piksele bağlıdır; 1230 piksel ve üstü boyda bir birim bir ekrandır, daha kısa ekranda
 * yolu uzar, slope ekran kısaldıkça kaç kat fazla uzadığıdır. Tur (16 – 19), sonra toplu görünüm (19 – 20.12) ve sertifikalar (22.94 – 23.92).
 * more: yazısı uzun olan yer bu kadar kat uzun sürer.
 * rate: bir birimin kaç ekran sürdüğü. Az şey değişen yer kısalır, çok şey değişen yer uzar.
 */
const FULL = 1230;
const MOST = 2.2;
const PACED: { from: number; to: number; slope?: number; more?: number; rate?: number }[] = [
  { from: 16, to: 16.5, slope: 0.9, more: 1.25 },
  { from: 16.5, to: 17, slope: 0.9, more: 1.2 },
  { from: 17, to: 17.5, slope: 0.9, more: 1.4 },
  { from: 17.5, to: 18, slope: 0.9 },
  { from: 18, to: 18.5, slope: 0.9, more: 1.1 },
  { from: 18.5, to: 19, slope: 0.9, more: 1.25 },
  { from: 19, to: 20.12, slope: 0, more: 1.35 },
  // kubbenin dibinden odaya geri çekiliş
  { from: 20.12, to: 20.85, rate: 1.16 },
  // oda yerinde, eşyalar henüz kalkmamış
  { from: 21.08, to: 21.5, rate: 0.72 },
  // beş sertifika karşımızda durur ve okunur (certificates.ts HOLD)
  { from: 22.94, to: 23.92, slope: 0, more: 1.1 },
  // elmanın içine giriş, sonra elmadan duvara geri sarma; eğrisini timeline.ts verir
  // elma dalına kalkarken ve ağaçtan uzaklaşırken yumuşakça ağırlaşır (toplam 0,4 ekran), bulutlara gelince eski hızındadır
  { from: 24.35, to: 25.56, rate: 1.36 },
  ...[0.25, 0.75, 1.15, 1.35, 1.35, 1.15, 0.75, 0.25].map((k, i) => ({ from: 25.56 + 0.08 * i, to: 25.64 + 0.08 * i, rate: 1.36 + 0.714 * k })),
  { from: 26.2, to: 26.9, rate: 1.36 },
  // plaka düştükten sonra kaydıracak bir şey kalmaz
  { from: 27.06, to: TOTAL, rate: 0.6 },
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
