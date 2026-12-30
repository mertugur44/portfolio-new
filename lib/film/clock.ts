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
  // renkler dağılıp gezegenlere toplanırken biraz hızlanır
  [14.2, 15.9],
  [14.72, 16.72],
  [17.27, 19.45],
  [19.77, 21.95],
];
export const SCREENS = 19.77;
