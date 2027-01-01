import { PROJECTS, type Project } from '../content';

/** Prizmadan çıkan altı renk, vuruş sırasıyla. Her biri tuvalde düzensiz bir ışık lekesi açar. */
type RGB = [number, number, number];

export interface Band {
  id: string;
  project: Project;
  /** Yazının leke üstünde okunan rengi. */
  ink: string;
  /** Havadaki huzmenin ve odaya yansıyan ışığın rengi. */
  light: RGB;
  /** Lekenin kenardaki koyu ve ortadaki açık tonu. */
  tone: [RGB, RGB];
  /** Lekenin tuvaldeki yeri; birim tuvalin boyu (en = 2.03): x, y, yarı en, yarı boy, eğim. */
  spot: [number, number, number, number, number];
  /** Yazının yeri, lekenin ortasından farklıysa (geniş ekranda): tuvalin kenarı lekeyi kesince görünen alanın ortası kayar. */
  noteX?: number;
  noteY?: number;
  /** Dikey ekranda bez uzar (en = 0.66), lekeler iki sütuna dizilir. */
  spotTall: [number, number, number, number, number];
  /** Odaya kattığı aydınlık. İlk ışıklar az, sonrakiler çok ekler. */
  room: number;
}

const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

const CREAM = '#fff4e2';
const UMBER = '#140800';

const LOOKS: Omit<Band, 'project'>[] = [
  { id: 'kirmizi', ink: CREAM, light: rgb('#ff2f1e'), tone: [rgb('#7a0d12'), rgb('#981a12')], spot: [0.36, 0.3, 0.46, 0.38, -0.25], noteX: 0.33, noteY: 0.21, spotTall: [0.17, 0.165, 0.23, 0.2, -0.2], room: 0.14 },
  { id: 'turuncu', ink: UMBER, light: rgb('#ff8420'), tone: [rgb('#ab4a0a'), rgb('#ee9636')], spot: [1.0, 0.235, 0.44, 0.33, 0.1], spotTall: [0.49, 0.17, 0.25, 0.19, 0.05], room: 0.17 },
  { id: 'sari', ink: UMBER, light: rgb('#ffcf4a'), tone: [rgb('#b87a14'), rgb('#f2c04a')], spot: [1.08, 0.735, 0.43, 0.35, -0.2], spotTall: [0.168, 0.5, 0.23, 0.2, 0.2], room: 0.22 },
  { id: 'yesil', ink: CREAM, light: rgb('#4fd06a'), tone: [rgb('#0b4226'), rgb('#1a5f39')], spot: [1.67, 0.29, 0.45, 0.36, 0.25], noteY: 0.235, spotTall: [0.49, 0.525, 0.25, 0.22, -0.1], room: 0.28 },
  { id: 'mavi', ink: CREAM, light: rgb('#4a94ff'), tone: [rgb('#10357a'), rgb('#235a9e')], spot: [0.39, 0.78, 0.46, 0.34, 0.12], noteX: 0.316, spotTall: [0.17, 0.83, 0.23, 0.2, -0.15], room: 0.34 },
  { id: 'mor', ink: CREAM, light: rgb('#a85cf0'), tone: [rgb('#451a68'), rgb('#6c3592')], spot: [1.68, 0.775, 0.45, 0.34, -0.16], spotTall: [0.49, 0.855, 0.23, 0.2, 0.2], room: 0.42 },
];

export const BANDS: Band[] = LOOKS.map((b, i) => ({ ...b, project: PROJECTS[i] }));
