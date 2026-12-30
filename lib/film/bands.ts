/**
 * Prizmadan çıkan altı renk. Sıra hem vuruş sırası hem tuvaldeki yerdir:
 * sol üst, orta üst, sağ üst, sol alt, orta alt, sağ alt.
 */
type RGB = [number, number, number];

export interface Band {
  id: string;
  /** Geçici yazı; asıl metin buraya gelecek. */
  label: string;
  /** Yazının boya üstünde okunan rengi. */
  ink: string;
  light: RGB;
  /** Tuvaldeki boyanın koyu ve açık tonu. */
  pigment: [RGB, RGB];
}

const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

const CREAM = '#fff4e2';
const UMBER = '#2a1502';

export const BANDS: Band[] = [
  { id: 'kirmizi', label: 'Proje 1', ink: CREAM, light: rgb('#ff2a1c'), pigment: [rgb('#740a12'), rgb('#cb241a')] },
  { id: 'turuncu', label: 'Proje 2', ink: UMBER, light: rgb('#ff7a14'), pigment: [rgb('#b04a0a'), rgb('#f08a24')] },
  { id: 'sari', label: 'Proje 3', ink: UMBER, light: rgb('#ffc81e'), pigment: [rgb('#b98408'), rgb('#f6cb3a')] },
  { id: 'yesil', label: 'Proje 4', ink: CREAM, light: rgb('#2fd84e'), pigment: [rgb('#0d4422'), rgb('#2f8a40')] },
  { id: 'mavi', label: 'Proje 5', ink: CREAM, light: rgb('#1f8bff'), pigment: [rgb('#0d3060'), rgb('#2768b4')] },
  { id: 'mor', label: 'Proje 6', ink: CREAM, light: rgb('#9a2bff'), pigment: [rgb('#33104f'), rgb('#74339c')] },
];

export const COLS = 3;
export const ROWS = 2;

/** i. rengin tuvaldeki bölgesi: u0, v0, u1, v1 (0..1). `inset` bölge boyunun oranıdır. */
export function region(i: number, inset = 0): [number, number, number, number] {
  const c = i % COLS;
  const r = Math.floor(i / COLS);
  return [(c + inset) / COLS, (r + inset) / ROWS, (c + 1 - inset) / COLS, (r + 1 - inset) / ROWS];
}

/** Işık yolundaki duraklar. */
export const STATIONS = ['Staj 1', 'Staj 2', 'Mezuniyet'];
