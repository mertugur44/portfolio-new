/**
 * Prizmadan çıkan yedi renk.
 *
 * Yeni bir rengi açmak için `enabled: true` yapmak yeter: açık renkler tuvali kendi aralarında
 * eşit paylaşır, her birinin huzmesi kendi payına vurur ve boyası o pay içinde yayılır.
 * `delay`, bir rengin kırmızıdan ne kadar sonra vuracağıdır (zaman çizelgesi birimi).
 */
export interface Band {
  id: string;
  /** Işığın rengi (huzme, prizmanın içi). */
  light: [number, number, number];
  /** Tuvaldeki boyanın koyu ve açık tonu. */
  pigment: [[number, number, number], [number, number, number]];
  enabled: boolean;
  delay: number;
}

const rgb = (h: string): [number, number, number] => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
];

export const BANDS: Band[] = [
  { id: 'kirmizi', light: rgb('#ff2a1c'), pigment: [rgb('#740a12'), rgb('#cb241a')], enabled: true, delay: 0 },
  { id: 'turuncu', light: rgb('#ff7a14'), pigment: [rgb('#9a3a08'), rgb('#ee7c1e')], enabled: false, delay: 0.12 },
  { id: 'sari', light: rgb('#ffd21e'), pigment: [rgb('#a87406'), rgb('#f6cb3a')], enabled: false, delay: 0.24 },
  { id: 'yesil', light: rgb('#2fd84e'), pigment: [rgb('#0f4f26'), rgb('#3f9e4a')], enabled: false, delay: 0.36 },
  { id: 'mavi', light: rgb('#1f8bff'), pigment: [rgb('#0d3568'), rgb('#2f77c4')], enabled: false, delay: 0.48 },
  { id: 'lacivert', light: rgb('#3a3dff'), pigment: [rgb('#14174f'), rgb('#343f9e')], enabled: false, delay: 0.6 },
  { id: 'mor', light: rgb('#9a2bff'), pigment: [rgb('#33104f'), rgb('#74339c')], enabled: false, delay: 0.72 },
];

export interface PlacedBand extends Band {
  /** Tuval üzerindeki payı, 0..1. */
  territory: [number, number];
  /** Huzmenin vurduğu yer: u0, v0, u1, v1. */
  slot: [number, number, number, number];
}

export function placeBands(bands: Band[] = BANDS): PlacedBand[] {
  const on = bands.filter((b) => b.enabled);
  const share = 1 / Math.max(1, on.length);
  // Tek renkte huzme tuvalin ortasına vurup taşar; renkler çoğaldıkça kendi şeridini doldurur.
  const fill = Math.min(0.92, 0.3 + 0.1 * on.length);
  return on.map((b, i) => {
    const mid = (i + 0.5) * share;
    const half = (share * fill) / 2;
    return { ...b, territory: [i * share, (i + 1) * share], slot: [mid - half, 0.2, mid + half, 0.8] };
  });
}
