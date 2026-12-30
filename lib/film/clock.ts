/**
 * Kaydırma -> film saati. Soldaki kaydırılan ekran sayısı, sağdaki filmin o anki saati.
 * Işık yolculuğunda (5.0 – 10.5) bir ekran bir birimdir; dalış ve bulutlar daha hızlı akar.
 * Sayfa, SCREENS + 1 ekran boyundadır.
 */
export const CLOCK: [number, number][] = [
  [0, 0],
  [0.6, 0.85],
  [1.75, 2.6],
  [3.9, 5],
  [6.65, 7.75],
  [9.4, 10.5],
  [10.1, 11.2],
  [13, 14.6],
  [17.55, 19.45],
];
export const SCREENS = 17.55;
