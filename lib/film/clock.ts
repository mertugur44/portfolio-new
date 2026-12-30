/**
 * Kaydırma -> film saati. Soldaki kaydırılan ekran sayısı, sağdaki filmin o anki saati.
 * Işık yolculuğu (5.0 – 10.5) baştan sona aynı hızda akar ki üç durak eşit okunsun.
 * Sayfa, SCREENS + 1 ekran boyundadır.
 */
export const CLOCK: [number, number][] = [
  [0, 0],
  [0.6, 0.85],
  [1.75, 2.6],
  [3.9, 5],
  [4.41, 5.6],
  [8.235, 10.1],
  [8.575, 10.5],
  [9.275, 11.2],
  [12.175, 14.6],
  // renkler dağılıp gezegenlere toplanırken biraz hızlanır
  [13.375, 15.9],
  [13.895, 16.72],
  [16.445, 19.45],
  [19.445, 22.45],
];
export const SCREENS = 19.445;
