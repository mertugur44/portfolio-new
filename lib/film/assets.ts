import { blankTexture, upload, type Tex } from './gl';
import { PLACEHOLDERS } from './placeholders';

export type TexName =
  | 'frame' | 'earth' | 'newton' | 'newtonDepth' | 'idea' | 'apple'
  | 'workshop' | 'workshopDepth' | 'room' | 'roomDepth'
  | 'observatory' | 'observatoryDepth' | 'objects' | 'planets'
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
}

const cropped = (x0: number, x1: number) => (t: Tier): Rect => (t === 's' ? [x0, 0, x1 - x0, 1] : [0, 0, 1, 1]);
const sized = (n: string) => (t: Tier) => `${n}-${t}`;
const small = (n: string) => (t: Tier) => (t === 's' ? `${n}-s` : n);

// Yükleme sırası, sahnelerin sırasıdır.
const DEFS: Record<TexName, Def> = {
  frame: { file: sized('frame'), alpha: true, lq: 'frame' },
  earth: { file: sized('earth'), rect: cropped(0.27, 1), lq: 'earth' },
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
  idea: { file: () => 'idea', alpha: true, fill: [0, 0, 0, 0] },
  apple: { file: sized('apple'), alpha: true, lq: 'apple' },
  workshop: { file: sized('workshop'), lq: 'workshop' },
  workshopDepth: { file: () => 'workshop-depth', fill: [190, 190, 190, 255] },
  room: { file: sized('room'), lq: 'room' },
  roomDepth: { file: () => 'room-depth', fill: [128, 128, 128, 255] },
  observatory: { file: sized('observatory'), lq: 'observatory' },
  observatoryDepth: { file: () => 'observatory-depth', fill: [150, 150, 150, 255] },
  planets: { file: sized('planets'), alpha: true },
  objects: { file: sized('objects'), alpha: true },
};

export type Textures = Record<TexName, Tex>;

export function createTextures(gl: WebGL2RenderingContext): Textures {
  return Object.fromEntries(
    Object.entries(DEFS).map(([k, d]) => [k, blankTexture(gl, d.fill ?? [0, 0, 0, d.alpha ? 0 : 255], d.repeat)]),
  ) as Textures;
}

async function decode(url: string, alpha: boolean, signal: AbortSignal): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      const blob = await (await fetch(url, { signal })).blob();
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
 * Önce bütün sahnelerin minik kopyaları, sonra sırayla asıl görseller.
 * GPU'ya yükleme kare başına bir tanedir; ilk kaydırmada takılma olmaz.
 */
export async function loadTextures(
  gl: WebGL2RenderingContext,
  tex: Textures,
  tier: Tier,
  signal: AbortSignal,
  onChange: (done: number, total: number) => void,
) {
  const entries = Object.entries(DEFS) as [TexName, Def][];
  const full = new Set<TexName>();
  let done = 0;
  const gate = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
  let chain: Promise<void> = Promise.resolve();
  const put = (name: TexName, src: ImageBitmap | HTMLImageElement, final: boolean) => {
    chain = chain.then(async () => {
      if (signal.aborted || gl.isContextLost() || (!final && full.has(name))) return;
      const d = DEFS[name];
      // ImageBitmap zaten ön çarpımlı gelir, <img> yüklenirken çarpılır
      upload(gl, tex[name], src, !!d.alpha && !('close' in src));
      if (final) {
        full.add(name);
        tex[name].rect = d.rect?.(tier) ?? [0, 0, 1, 1];
        if ('close' in src) src.close();
        onChange(++done, entries.length);
        await gate();
      } else onChange(done, entries.length);
    });
    return chain;
  };

  const lq = entries.map(async ([name, d]) => {
    if (!d.lq) return;
    const img = new Image();
    img.src = PLACEHOLDERS[d.lq];
    await img.decode().catch(() => undefined);
    if (img.naturalWidth) await put(name, img, false);
  });
  const queue = [...entries];
  const worker = async () => {
    for (let next = queue.shift(); next && !signal.aborted; next = queue.shift()) {
      const [name, d] = next;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await put(name, await decode(`/film/${d.file(tier)}.webp`, !!d.alpha, signal), true);
          break;
        } catch {
          if (signal.aborted) return;
          await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
        }
      }
    }
  };
  await Promise.all([...lq, worker(), worker(), worker(), worker()]);
}
