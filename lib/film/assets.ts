import { blankTexture, upload, uploadStrips, type Tex } from './gl';
import { LONE, READING, SPACE } from './clock';
import { PLACEHOLDERS } from './placeholders';

export type TexName =
  | 'frame' | 'earth' | 'label' | 'plaster' | 'newton' | 'newtonDepth' | 'idea' | 'apple'
  | 'workshop' | 'workshopDepth' | 'room' | 'roomDepth'
  | 'sky' | 'observatory' | 'observatoryDepth' | 'objects' | 'objects2' | 'planets' | 'sheet' | 'certificates'
  | 'cloud0' | 'cloud1' | 'cloud2' | 'cloud3' | 'cloud4' | 'wall' | 'strokes' | 'dabs';

export type Tier = 'l' | 'm' | 's';
type Rect = [number, number, number, number];

interface Def {
  file: (t: Tier) => string;
  rect?: (t: Tier) => Rect;
  repeat?: boolean;
  alpha?: boolean;
  fill?: number[];
  /** Yerine geçici olarak konacak minik kopya. */
  lq?: string;
  /** Açılışta inmez: sahnesine LATE kadar yaklaşılınca istenir. */
  late?: true;
}

const cropped = (x0: number, x1: number) => (t: Tier): Rect => (t === 's' ? [x0, 0, x1 - x0, 1] : [0, 0, 1, 1]);
const sized = (n: string) => (t: Tier) => `${n}-${t}`;
const small = (n: string) => (t: Tier) => (t === 's' ? `${n}-s` : n);

// Yükleme sırası, sahnelerin sırasıdır.
const DEFS: Record<TexName, Def> = {
  frame: { file: sized('frame'), alpha: true, lq: 'frame' },
  earth: { file: sized('earth'), rect: cropped(0.27, 1), lq: 'earth' },
  label: { file: () => 'label', alpha: true, lq: 'label' },
  plaster: { file: sized('plaster'), rect: cropped(0.24, 0.76), lq: 'plaster' },
  dabs: { file: () => 'dabs', repeat: true, fill: [115, 115, 115, 255] },
  strokes: { file: () => 'strokes', repeat: true, fill: [110, 110, 110, 255] },
  wall: { file: small('wall'), alpha: true, lq: 'wall' },
  cloud0: { file: small('cloud0'), alpha: true, lq: 'cloud0' },
  cloud1: { file: small('cloud1'), alpha: true, lq: 'cloud0' },
  cloud2: { file: small('cloud2'), alpha: true, lq: 'cloud0' },
  cloud3: { file: small('cloud3'), alpha: true, lq: 'cloud0' },
  cloud4: { file: small('cloud4'), alpha: true, lq: 'cloud0' },
  newton: { file: sized('newton'), rect: cropped(0, 0.86), lq: 'newton' },
  newtonDepth: { file: () => 'newton-depth', fill: [153, 153, 153, 255] },
  idea: { file: () => 'strike', alpha: true, fill: [0, 0, 0, 0] },
  apple: { file: sized('apple'), alpha: true, lq: 'apple' },
  workshop: { file: sized('workshop'), lq: 'workshop' },
  workshopDepth: { file: () => 'workshop-depth', fill: [190, 190, 190, 255] },
  room: { file: sized('room'), lq: 'room' },
  roomDepth: { file: () => 'room-depth', fill: [128, 128, 128, 255] },
  sky: { file: sized('sky'), rect: cropped(0.22, 0.78), lq: 'sky' },
  observatory: { file: sized('observatory'), rect: cropped(0.22, 0.78), alpha: true, lq: 'observatory' },
  observatoryDepth: { file: () => 'observatory-depth', fill: [150, 150, 150, 255] },
  sheet: { file: sized('sheet'), alpha: true, lq: 'sheet' },
  planets: { file: sized('planets'), alpha: true, lq: 'planets' },
  objects: { file: sized('objects'), alpha: true, lq: 'objects' },
  objects2: { file: sized('objects2'), alpha: true, lq: 'objects2' },
  certificates: { file: sized('certificates'), alpha: true, late: true },
};

/** Her görselin gerektiği an (film saati). Yükleme, bakılan yere en yakın olandan başlar. */
const sky = (...at: number[]) => at.map((t) => t + SPACE);
const back = (...at: number[]) => at.map((t) => t + SPACE + LONE);
const wall = (...at: number[]) => back(...at.map((t) => t + READING));
const ROOMY = [...sky(19.9, 21, 22.8, 24.2), ...back(24.2)];
const LOOSE = sky(20.5, 21.8, 23, 24.4);
const NEEDED: Partial<Record<TexName, number[]>> = {
  frame: [0, ...wall(26.4)], label: [0, ...wall(26.4)], plaster: [0, ...wall(26.4)], earth: [0.5, ...wall(26.2)], sheet: wall(26.2), dabs: [0], strokes: [4.9],
  wall: [2, 15.8, ...wall(25.9)], cloud0: [2, 15.5], cloud1: [2, 15.5], cloud2: [2, 15.5], cloud3: [2, 15.5], cloud4: [2, 15.5],
  newton: [3.2, ...back(25.4), ...wall(25.6)], newtonDepth: [3.2, ...back(25.4), ...wall(25.6)], idea: [4, ...back(25.3)], apple: [3.5, ...sky(20.8, 23.3), ...back(23.3, 25.2)],
  workshop: [5, 8, 10.5], workshopDepth: [5, 8, 10.5], room: [11.5, 14.5], roomDepth: [11.5, 14.5],
  sky: [16, ...sky(16, 18, 20, 22.5, 24), ...back(24)], planets: [16.1, ...sky(16.1, 18, 20)], observatory: ROOMY, observatoryDepth: ROOMY, objects: LOOSE, objects2: LOOSE,
  certificates: sky(22, 23.3),
};

/**
 * Geç inen görsel, sahnesine bu kadar (film saati) kala istenir: gezegen turunun ortası.
 * Sayfa açılınca da yalnız bu kadar ilerinin görselleri iner (atölyeye kadar); kalanı ziyaretçi kaydırınca ya da menüyü açınca başlar.
 */
const LATE = 5;

/** Açılış karesinin görselleri; bant genişliğini paylaşmasınlar diye yalnız bunlar koddan önce istenir. */
const FIRST: TexName[] = ['frame', 'earth', 'plaster', 'label', 'dabs'];

/**
 * Kod daha inerken açılışın görsellerini istemeye başlayan küçük betik; layout.tsx sayfanın başına koyar.
 * Yenilemede tarayıcı ortadaki bir sahneye dönebilir; o zaman sırayı loadTextures'a bırakır.
 */
export const EARLY = `(function(){var n=performance.getEntriesByType('navigation')[0];if(n&&n.type!=='navigate')return;var w=innerWidth,h=innerHeight,t=w/h<.8?'s':Math.max(w,h*16/9)*Math.min(devicePixelRatio,2)>1950?'l':'m',f=${JSON.stringify(
  Object.fromEntries((['l', 'm', 's'] as Tier[]).map((t) => [t, FIRST.map((n) => DEFS[n].file(t))])),
)}[t];window.__film={};f.forEach(function(n){var u='/film/'+n+'.webp';window.__film[u]=fetch(u).then(function(r){return r.ok?r.blob():Promise.reject()});window.__film[u].catch(function(){})})})()`;

type Early = Record<string, Promise<Blob> | undefined>;
const early = () => ((window as unknown as { __film?: Early }).__film ??= {});

/** Bir görselin t anına uzaklığı. Öndekiler arkadakilerden önce gelir: ziyaretçi genelde ileri kaydırır. */
const far = (name: TexName, t: number) => Math.min(...(NEEDED[name] ?? [0]).map((at) => (at >= t - 1 ? at - t : (t - at) * 2)).map(Math.abs));

/** t anının bütün görselleri asıl haliyle yüklendi mi? */
export const loaded = (tex: Textures, t: number) =>
  (Object.keys(DEFS) as TexName[]).every((n) => tex[n].full || !(NEEDED[n] ?? [0]).some((at) => at === 0 || Math.abs(at - t) < 1.5));

/** Bakılan sahnenin görsellerini, çizici kurulmadan (kurulum sayfayı bir an meşgul eder) istemeye başlar. */
export function prefetch(tier: Tier, t: number) {
  for (const [name, d] of Object.entries(DEFS) as [TexName, Def][]) {
    const url = `/film/${d.file(tier)}.webp`;
    if (early()[url] || far(name, t) > 1.6) continue;
    const blob = fetch(url, { priority: 'high' }).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(url))));
    blob.catch(() => undefined);
    early()[url] = blob;
  }
}

export type Textures = Record<TexName, Tex>;

export function createTextures(gl: WebGL2RenderingContext): Textures {
  return Object.fromEntries(
    Object.entries(DEFS).map(([k, d]) => [k, blankTexture(gl, d.fill ?? [0, 0, 0, d.alpha ? 0 : 255], d.repeat)]),
  ) as Textures;
}

async function decode(url: string, alpha: boolean, signal: AbortSignal, near: boolean): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      const sent = early()[url];
      delete early()[url];
      const blob = (sent && (await sent.catch(() => null))) || (await (await fetch(url, { signal, priority: near ? 'high' : 'low' })).blob());
      return await createImageBitmap(blob, { premultiplyAlpha: alpha ? 'premultiply' : 'none', colorSpaceConversion: 'none' });
    } catch (e) {
      if (signal.aborted) throw e;
    }
  }
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

/**
 * Önce bütün sahnelerin minik kopyaları, sonra asıl görseller; sıra bakılan sahneden başlar.
 * Ekran kartına yükleme şerit şeritledir ve her karede en çok BUDGET kadar sürer; ilk kaydırmada takılma olmaz.
 */
export async function loadTextures(
  gl: WebGL2RenderingContext,
  tex: Textures,
  tier: Tier,
  signal: AbortSignal,
  /** Bakılan an ve menünün götürebileceği yerler; en yakın olan görsel önce iner. */
  now: () => number[],
  /** Ekran kartı hazır olunca çözülür; ondan önce gönderilen veri sayfayı bekletir. */
  open: Promise<void>,
  /** ready: bekleyen bir grup (açılıştakiler ya da hepsi) tamam. late: geç inen bir görsel hazır; anı verilir. */
  onChange: (ready: boolean, late?: number) => void,
) {
  const entries = Object.entries(DEFS) as [TexName, Def][];
  const first = entries.filter(([, d]) => !d.late);
  const near = first.filter(([name]) => far(name, 0) <= LATE).length;
  const full = new Set<TexName>();
  let done = 0;
  const gate = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
  /** Bir karede yüklemeye ayrılan süre (ms). Açılış karesi beklenirken kaydıracak bir şey yoktur, daha hızlı gidilir. */
  const budget = () => (full.has('frame') && full.has('earth') ? 2 : 6);
  let spent = 0;
  const work = (step: () => unknown) => {
    const s = performance.now();
    const r = step();
    spent += performance.now() - s;
    return r;
  };
  const breathe = async () => {
    if (spent < budget()) return;
    await gate();
    spent = 0;
  };
  let chain = open;
  const put = (name: TexName, src: ImageBitmap | HTMLImageElement, final: boolean) => {
    chain = chain.then(async () => {
      if (signal.aborted || gl.isContextLost() || (!final && full.has(name))) return;
      const d = DEFS[name];
      // ImageBitmap zaten ön çarpımlı gelir, <img> yüklenirken çarpılır
      if (final && 'close' in src) {
        const strips = uploadStrips(gl, tex[name], src);
        while (!work(() => strips.next().done)) {
          await breathe();
          if (signal.aborted || gl.isContextLost()) return;
        }
      } else work(() => upload(gl, tex[name], src, !!d.alpha && !('close' in src)));
      if (final) {
        full.add(name);
        tex[name].full = true;
        tex[name].rect = d.rect?.(tier) ?? [0, 0, 1, 1];
        if ('close' in src) src.close();
        if (d.late) onChange(false, NEEDED[name]!.at(-1));
        else onChange(++done === near || done === first.length);
      } else onChange(false);
      await breathe();
    });
    return chain;
  };

  const lq = () => entries.map(async ([name, d]) => {
    if (!d.lq) return;
    const img = new Image();
    img.src = PLACEHOLDERS[d.lq];
    await img.decode().catch(() => undefined);
    if (img.naturalWidth) await put(name, img, false);
  });
  const gap = (name: TexName) => Math.min(...now().map((t) => far(name, t)));
  const fetchOne = async ([name, d]: [TexName, Def]) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await put(name, await decode(`/film/${d.file(tier)}.webp`, !!d.alpha, signal, gap(name) < 1.6), true);
        break;
      } catch {
        if (signal.aborted) return;
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
  };
  /** Sahnesine yaklaşılana kadar bekler, sonra indirir. */
  const later = async (e: [TexName, Def]) => {
    while (!signal.aborted && gap(e[0]) > LATE) await new Promise((r) => setTimeout(r, 250));
    if (!signal.aborted) await fetchOne(e);
  };
  const queue = [...first];
  /** Ziyaretçi yola çıktı mı: kaydırdı ya da menüyü açtı. */
  const moved = () => now().some((t) => t > 0.01);
  const worker = async () => {
    while (queue.length && !signal.aborted) {
      const next = queue.reduce((a, b) => (gap(b[0]) < gap(a[0]) ? b : a));
      if (gap(next[0]) > LATE && !moved()) {
        await new Promise((r) => setTimeout(r, 50));
        continue;
      }
      queue.splice(queue.indexOf(next), 1);
      await fetchOne(next);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker(), worker(), worker(), ...entries.filter(([, d]) => d.late).map(later), ...lq()]);
}
