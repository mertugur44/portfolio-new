/**
 * Kaydırma -> film saati. Soldaki kaydırılan ekran sayısı, sağdaki filmin o anki saati.
 * Işık yolculuğu (5.0 – 10.5) baştan sona aynı hızda akar ki üç durak eşit okunsun.
 * Patlamadan (15.72) sonrası bire birdir: bir ekran, bir birim. Yalnız gezegen turu, kısa ekranda daha uzun yola yayılır.
 * Çayır yerine oturunca (2.7) elma kopana (3.45) kadar saat iki kat hızlanır: beklenmez.
 */
/** Filmin son anı. */
export const TOTAL = 26.16;
const START: [number, number][] = [
  [0, 0],
  [0.6, 0.85],
  [1.75, 2.6],
  [1.84, 2.7],
  [2.176, 3.45],
  [3.564, 5],
  [3.9975, 5.6],
  [7.249, 10.1],
  [7.538, 10.5],
  [8.238, 11.2],
  [11.138, 14.6],
  [12.172, 15.72],
];
const BURST_AT = 12.172;

/**
 * Okuma süresi kaydırılan piksele bağlıdır: 1230 piksel ve üstü boyda bir birim bir ekrandır, daha kısa ekranda
 * bir birimin yolu uzar. slope: ekran kısaldıkça kaç kat fazla uzadığı. Tur (16 – 19), sonra toplu görünüm (19 – 20.12).
 */
const FULL = 1230;
const MOST = 2.2;
const PACED = [
  { from: 16, to: 19, slope: 0.9 },
  { from: 19, to: 20.12, slope: 0 },
];
const FREE = TOTAL - 15.72 - PACED.reduce((sum, z) => sum + z.to - z.from, 0);
const stretch = (h: number, slope: number) => Math.max(1, Math.min(MOST, (FULL * (1 + slope)) / h - slope));

/** Ekranın boyuna göre kaydırılan ekran sayısı. */
export const screens = (h: number) => BURST_AT + FREE + PACED.reduce((sum, z) => sum + (z.to - z.from) * stretch(h, z.slope), 0);

/** Aynı uzunluk CSS olarak: sayfa, screens + 1 ekran boyundadır. */
export const HEIGHT = `calc(${((BURST_AT + FREE + 1) * 100).toFixed(2)}lvh + ${PACED.map(
  (z) => `${(z.to - z.from).toFixed(2)} * max(100lvh, min(${MOST * 100}lvh, ${FULL * (1 + z.slope)}px - ${z.slope * 100}lvh))`,
).join(' + ')})`;

/** Kaydırma -> saat noktaları. Hızın değiştiği yerler kısa tutulur ki durakların süresi eşit kalsın. */
export function clockPoints(h: number): [number, number][] {
  const SOFT = 0.08;
  const out: [number, number][] = [...START];
  let [s, t] = [BURST_AT, 15.72];
  const go = (to: number, rate = 1) => {
    s += (to - t) * rate;
    t = to;
    out.push([s, t]);
  };
  for (const z of PACED) {
    const k = stretch(h, z.slope);
    if (z.from - SOFT > t) go(z.from - SOFT);
    if (z.from > t) go(z.from);
    go(z.from + SOFT, k);
    go(z.to - SOFT, k);
    go(z.to, k);
  }
  go(t + SOFT);
  go(TOTAL);
  return out;
}
