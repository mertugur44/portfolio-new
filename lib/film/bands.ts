import { PROJECTS } from '../content';

/** Prizmadan çıkan altı renk, vuruş sırasıyla. Her biri tuvalde düzensiz bir ışık lekesi açar. */
type RGB = [number, number, number];

export interface Band {
  id: string;
  label: string;
  /** Yazının leke üstünde okunan rengi. */
  ink: string;
  /** Havadaki huzmenin ve odaya yansıyan ışığın rengi. */
  light: RGB;
  /** Lekenin kenardaki koyu ve ortadaki açık tonu. */
  tone: [RGB, RGB];
  /** Lekenin tuvaldeki yeri; birim tuvalin boyu (en = 2.03): x, y, yarı en, yarı boy, eğim. */
  spot: [number, number, number, number, number];
  /** Odaya kattığı aydınlık. İlk ışıklar az, sonrakiler çok ekler. */
  room: number;
}

const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

const CREAM = '#fff4e2';
const UMBER = '#1f0f02';

const LOOKS: Omit<Band, 'label'>[] = [
  { id: 'kirmizi', ink: CREAM, light: rgb('#ff2f1e'), tone: [rgb('#5c0a10'), rgb('#a81f18')], spot: [0.36, 0.38, 0.37, 0.31, -0.45], room: 0.14 },
  { id: 'turuncu', ink: CREAM, light: rgb('#ff8420'), tone: [rgb('#702806'), rgb('#a4490e')], spot: [0.94, 0.225, 0.38, 0.22, 0.12], room: 0.17 },
  { id: 'sari', ink: UMBER, light: rgb('#ffcf4a'), tone: [rgb('#8f640c'), rgb('#d9a52c')], spot: [1.21, 0.63, 0.36, 0.27, -0.3], room: 0.22 },
  { id: 'yesil', ink: CREAM, light: rgb('#4fd06a'), tone: [rgb('#0b3320'), rgb('#256b3c')], spot: [1.66, 0.285, 0.37, 0.27, 0.38], room: 0.28 },
  { id: 'mavi', ink: CREAM, light: rgb('#4a94ff'), tone: [rgb('#0c2348'), rgb('#22589a')], spot: [0.68, 0.775, 0.37, 0.22, 0.16], room: 0.34 },
  { id: 'mor', ink: CREAM, light: rgb('#a85cf0'), tone: [rgb('#2a0f3e'), rgb('#62307f')], spot: [1.66, 0.77, 0.35, 0.25, -0.22], room: 0.42 },
];

export const BANDS: Band[] = LOOKS.map((b, i) => ({ ...b, label: PROJECTS[i] }));
