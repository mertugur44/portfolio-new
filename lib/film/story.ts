import { LANGS, say, STORY, UNDER, type Lang, type Tale } from '../content';
import type { Film } from './film';
import { clamp, lerp, ramp, range, type Pt } from './math';
import { BURST, scrolledAt, TALES } from './timeline';

/**
 * Sahnelerin üstündeki kısa hikâye yazıları. İnce altın tozu toplanıp harfleri kurar, yazı net durur, sonra harfler
 * yeniden toza çözülüp dağılır. Zerrenin kalktığı nokta, harfin o an silinen noktasıdır: ikisinin sırasını ekran kartında
 * aynı fonksiyon verir (shaders.ts, ORDER). Her şey kaydırmanın sonucudur; zamanla kendiliğinden kıpırdayan bir şey yoktur.
 */

/** Tozun bir yazıda en çok kaç zerre olduğu: geniş ve dikey ekranda. */
const GRAINS = [5200, 2000];
/** Dil değişince eskisinin sönmesi ve yenisinin belirmesi (ms). */
const OUT = 200;
const IN = 260;
/** Yazının çevresindeki ışıma ve koyulaşma için bırakılan pay, harf boyu cinsinden. */
const PAD = 1.7;
/** Koyulaşmanın yumuşaklığı, harf boyu cinsinden. */
const SOFT = 0.36;
/** Işıma ve koyulaşma bu kadar küçük çizilir: ikisi de buğudur. */
const SMALL = 4;
/** Yazı hazırlığının bir karede alabileceği süre (ms); yazısı gelmek üzereyse fazlası. */
const BUDGET = 3;
const HURRY = 8;
/** Bir seferde okunan satır. */
const ROWS = 32;

/**
 * Yedi yazının ortak harf boyu: geniş ekranda boya, dikeyde ene oranla yerlerine sığan en büyük boyun (SIZE) SCALE kadarı.
 * En dar yere sığmayan dilde yedisi birden küçülür. FLOOR, UNDER_FLOOR: telefonda rahat okunan en küçük boy, CSS pikseli.
 */
const SIZE = [0.068, 0.076];
const SCALE = 0.84;
const FLOOR = 26.4;
/** Karşılama yazısının ikinci satırı, üsttekine oranla. */
const UNDERLINE = 0.6;
const UNDER_FLOOR = 16.8;

/** Ekranın enine ve boyuna oran: yazının ortası ve en çok eni. */
interface Seat {
  x: number;
  y: number;
  w: number;
  /** Verilirse yazı ortalanmaz, buradan başlar. */
  from?: number;
  /** Yazının geçmediği sağ sınır. */
  till?: number;
}
/** Tozun yolu, ekran boyuna oran. out: ortadan iki yana açılır. */
interface Flow {
  x: number;
  y: number;
  out?: true;
}
/** Harflerin kurulma ve çözülme sırası: yazının solundan sağına (x) ve üstünden altına (y) pay; mid: ortadan kenarlara. Eksisi tersidir. */
interface Sweep {
  x?: number;
  y?: number;
  mid?: number;
}

interface Scene {
  /** 'sky': ağacın sağındaki boş gökte, dalların ucuna yakın başlar; yeri resimden ölçülür (Film.sky). */
  wide: Seat | 'sky';
  tall: Seat;
  come: Flow;
  /** Gidişi; to verilirse toz o sahnedeki yere akar. */
  go: Flow & { to?: 'beam' | 'fan' | 'apple' };
  form: Sweep;
  fade: Sweep;
  /** Arkadaki resmin koyulaşması; soft: yumuşaklığı (verilmezse SOFT). */
  shade: number;
  soft?: number;
}

const SCENES: Record<Tale, Scene> = {
  // bulutlar iki yana açılır, toz da onlarla
  bulut: { wide: { x: 0.5, y: 0.5, w: 0.74 }, tall: { x: 0.5, y: 0.47, w: 0.86 }, come: { x: 0.2, y: 0.02, out: true }, go: { x: 0.5, y: 0.05, out: true }, form: { mid: 1 }, fade: { mid: -1 }, shade: 0.62 },
  // hafif rüzgâr soldan eser; dikey ekranda da ağacın sağındaki boş gökte
  merak: { wide: 'sky', tall: { x: 0.77, y: 0.5, w: 0.45 }, come: { x: 0.26, y: 0.03 }, go: { x: 0.42, y: -0.07 }, form: { x: -1 }, fade: { x: 1 }, shade: 0.3 },
  // elma gibi aşağı düşer
  an: { wide: { x: 0.772, y: 0.615, w: 0.38 }, tall: { x: 0.768, y: 0.615, w: 0.372 }, come: { x: 0, y: 0.17 }, go: { x: 0.015, y: 0.3 }, form: { x: 0.7, y: -0.3 }, fade: { x: 0.45, y: -0.55 }, shade: 0.34 },
  // delikten giren ışıkla gelir: kepengin altındaki karanlıkta durur, tozu huzmenin içindekilere karışır
  isik: { wide: { x: 0.226, y: 0.815, w: 0.38 }, tall: { x: 0.62, y: 0.21, w: 0.64 }, come: { x: 0.12, y: -0.12 }, go: { x: 0, y: 0, to: 'beam' }, form: { x: 0.8, y: 0.2 }, fade: { x: -0.6, y: -0.4 }, shade: 0.2 },
  // prizmanın tepesinde, tuvale binmeden: harfler tamamlanınca renkler çıkar
  renk: { wide: { x: 0.57, y: 0.28, w: 0.45, till: 0.64 }, tall: { x: 0.5, y: 0.2, w: 0.86 }, come: { x: 0.28, y: 0.03 }, go: { x: 0, y: 0, to: 'fan' }, form: { x: 1 }, fade: { x: -0.8, y: -0.2 }, shade: 0.25 },
  // renkler sönerken, gökte henüz hiçbir şey yokken, ortada; arkası renklerin üstünde de okunacak kadar loştur
  uzay: { wide: { x: 0.5, y: 0.5, w: 0.74 }, tall: { x: 0.5, y: 0.482, w: 0.86 }, come: { x: 0, y: -0.13 }, go: { x: 0.01, y: -0.26 }, form: { x: 0.5, y: 0.5 }, fade: { x: 0.35, y: 0.65 }, shade: 0.54, soft: 1.15 },
  // elmanın koyu kabuğunda, tam ortada: elma ekranı kaplarken de, uzaklaşmaya başlarken de üstündedir; tozu derinine çekilir
  elma: { wide: { x: 0.5, y: 0.5, w: 0.72 }, tall: { x: 0.5, y: 0.5, w: 0.86 }, come: { x: 0.16, y: 0.03, out: true }, go: { x: 0, y: 0, to: 'apple' }, form: { mid: 1 }, fade: { mid: -1 }, shade: 0.36, soft: 1.5 },
};
const IDS = Object.keys(SCENES) as Tale[];
/** Yazıların anları, kaydırılan ekran cinsinden: toz saate değil kaydırmaya bağlıdır. */
const SPANS = Object.fromEntries(IDS.map((id) => [id, TALES[id].map(scrolledAt)])) as Record<Tale, number[]>;

/** Bir yazının o ekrana göre çizilmiş hali. */
interface Set {
  key: string;
  /** Sol üst köşesi ve boyu, tuval pikseli (pay dahil). */
  x: number;
  y: number;
  w: number;
  h: number;
  em: number;
  /** Harflerin kapladığı yer. */
  ink: { x: number; y: number; w: number; h: number };
  text: WebGLTexture;
  haze: WebGLTexture;
  vao: WebGLVertexArrayObject;
  buf: WebGLBuffer;
  n: number;
}

const sweep = ({ x = 0, y = 0, mid = 0 }: Sweep): [number, number, number, number] => [x, y, mid, Math.max(0, -x) + Math.max(0, -y) + Math.max(0, -mid)];

export class Story {
  private lang: Lang;
  /** Ekranda duran dil; değişirken eskisi önce söner. */
  private shown: Lang;
  private turned = -1e9;
  private sets = new Map<string, Set>();
  private family = '';
  /** Yarıda kalan hazırlık: her karede biraz ilerler, hiçbir kare uzamaz. */
  private job: { name: string; id: Tale; key: string; run: Generator<void, Set> } | null = null;

  constructor(private f: Film, lang: Lang) {
    this.lang = this.shown = lang;
    const family = getComputedStyle(document.documentElement).getPropertyValue('--font-fell') || 'Georgia, serif';
    const all = IDS.map((id) => say(STORY[id], 'tr') + say(STORY[id], 'en')).join('') + LANGS.map((l) => say(UNDER.bulut, l)).join('');
    void document.fonts.load(`100px ${family}`, all).catch(() => undefined).then(() => {
      this.family = family;
      f.version++;
    });
  }

  tell(lang: Lang) {
    if (lang === this.lang) return;
    this.lang = lang;
    this.turned = performance.now();
  }
  /** Dil değişimi ya da yazı hazırlığı sürüyor mu? */
  busy(ms: number) {
    return ms - this.turned < OUT + IN || !!this.job;
  }

  destroy() {
    this.job = null;
    this.sets.forEach((s) => this.drop(s));
    this.sets.clear();
  }
  private drop(s: Set) {
    const { gl } = this.f;
    gl.deleteTexture(s.text);
    gl.deleteTexture(s.haze);
    gl.deleteVertexArray(s.vao);
    gl.deleteBuffer(s.buf);
  }

  /** O an ekranda olan yazı, kurulmasının ve çözülmesinin payı. */
  private at(t: number) {
    for (const id of IDS) {
      if (t <= TALES[id][0] || t >= TALES[id][3]) continue;
      if (this.f.reduced) return { id, p: 1, q: 0 };
      const [a, b, c, d] = SPANS[id];
      const s = scrolledAt(t);
      return { id, p: range(s, a, b), q: range(s, c, d) };
    }
    return null;
  }

  /** Yazının ekrandaki kutusu ve görünürlüğü: yıldızlar üstüne düşmesin. Sahnenin pikseli. */
  clear(t: number): { x: number; y: number; w: number; h: number; a: number } | null {
    const now = this.at(t);
    const s = now && this.sets.get(`${now.id} ${this.shown}`);
    if (!now || !s) return null;
    const k = this.f.W / this.f.view.w;
    return { x: (s.x + s.ink.x) * k, y: (s.y + s.ink.y) * k, w: s.ink.w * k, h: s.ink.h * k, a: ramp(now.p, 0.1, 0.8) * (1 - ramp(now.q, 0.2, 0.9)) };
  }

  /** Yazıları sırayla ve azar azar hazırlar, yakındaki önce: okunacağı ana iş kalmaz. */
  prepare(t: number) {
    if (!this.family) return;
    const { view } = this.f;
    const size = `${view.w} ${view.h}`;
    const far = (id: Tale) => {
      const [a, , , d] = TALES[id];
      return t > d ? 2 * (t - d) : Math.max(0, a - t);
    };
    const missing = (lang: Lang) => IDS.filter((id) => this.sets.get(`${id} ${lang}`)?.key !== size).sort((a, b) => far(a) - far(b))[0];
    const lang = missing(this.lang) ? this.lang : this.lang === 'tr' ? 'en' : 'tr';
    const id = missing(lang);
    if (!id) return void (this.job = null);
    const name = `${id} ${lang}`;
    if (this.job?.name !== name || this.job.key !== size) this.job = { name, id, key: size, run: this.build(id, lang, size) };
    const end = performance.now() + (lang === this.lang && far(id) < 0.3 ? HURRY : BUDGET);
    let step = this.job.run.next();
    while (!step.done && performance.now() < end) step = this.job.run.next();
    if (!step.done) return;
    this.job = null;
    const set = step.value;
    const old = this.sets.get(name);
    if (old) this.drop(old);
    this.sets.set(name, set);
    this.f.version++;
    // ilk çizim, görünmeden: sürücünün hazırlığı okunacağı ana kalmaz
    const { gl } = this.f;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, 1, 1);
    this.paint(set, id, 0.5, 0.5, 1, TALES[id][2]);
    gl.disable(gl.SCISSOR_TEST);
  }

  /** Yazıyı dizer, dokusunu ve ışımasını çizer, zerrelerin harflerdeki yerlerini seçer. Ekran kartına ancak sonda dokunur; yarıda bırakılabilir. */
  private *build(id: Tale, lang: Lang, key: string): Generator<void, Set> {
    const { f, family } = this;
    const { gl, tall } = f;
    const { w: W, h: H } = f.view;
    const open = f.openShare * H;
    const ruler = document.createElement('canvas').getContext('2d')!;
    ruler.font = `100px ${family}`;
    const wide = (s: string) => ruler.measureText(s).width / 100;
    const cap = SIZE[tall ? 1 : 0] * (tall ? W : H);
    const set = (id: Tale) => {
      const { tall: high, wide: low } = SCENES[id];
      const seat = tall ? high : low === 'sky' ? f.sky((TALES.merak[1] + TALES.merak[2]) / 2) : low;
      const words = say(STORY[id], lang);
      let lines = [words];
      // dikey ekranda tek satıra sığmayan iki dengeli satıra bölünür
      if (tall && seat.w * W < wide(words) * cap) {
        const parts = words.split(' ');
        const cuts = parts.slice(1).map((_, i) => [parts.slice(0, i + 1).join(' '), parts.slice(i + 1).join(' ')]);
        lines = cuts.sort((a, b) => Math.max(...a.map(wide)) - Math.max(...b.map(wide)))[0] ?? lines;
      }
      return { seat, lines, fits: (seat.w * W) / Math.max(...lines.map(wide)) };
    };
    const { seat, lines: cut } = set(id);
    /** Bir CSS pikselinin tuvaldeki karşılığı. */
    const css = (W / f.W) * f.scale;
    // yedisi de aynı boydadır
    const fits = Math.min(...IDS.map((id) => set(id).fits));
    const em = Math.max(SCALE * Math.min(cap, fits), Math.min(FLOOR * css, fits));
    const words = say(STORY[id], lang);
    const lines = (wide(words) * em <= seat.w * W ? [words] : cut).map((s) => ({ s, k: 1 }));
    if (id === 'bulut') lines.push({ s: say(UNDER.bulut, lang), k: Math.max(UNDERLINE, (UNDER_FLOOR * css) / em) });
    /** Satırların taban çizgileri, mürekkebin üstünden. */
    const base = lines.map(() => 0.74 * em);
    for (let i = 1; i < lines.length; i++) base[i] = base[i - 1] + em * (lines[i].k === 1 ? 1.08 : 0.34 + lines[i].k);
    const inkW = Math.max(...lines.map((l) => wide(l.s) * l.k)) * em;
    const inkH = base[base.length - 1] + 0.24 * em * lines[lines.length - 1].k;
    const soft = SCENES[id].soft ?? SOFT;
    const pad = Math.max(PAD, soft * 3.2) * em;
    const w = Math.ceil((inkW + 2 * pad) / SMALL) * SMALL;
    const h = Math.ceil((inkH + 2 * pad) / SMALL) * SMALL;

    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.textAlign = 'center';
    g.fillStyle = g.strokeStyle = '#fff';
    g.lineJoin = 'round';
    yield;
    for (const [i, { s, k }] of lines.entries()) {
      const y = pad + base[i];
      g.font = `${em * k}px ${family}`;
      // küçük boyda ince çizgiler kaybolmasın
      g.lineWidth = Math.max(0.012 * em * k, 0.35);
      g.fillText(s, w / 2, y);
      yield;
      g.strokeText(s, w / 2, y);
      yield;
    }
    // yalnız harflerin olduğu satırlar okunur; pay boştur
    const cover = new Uint8Array(w * h);
    const [top, end] = [Math.floor(pad * 0.6), Math.ceil(h - pad * 0.6)];
    for (let y = top; y < end; y += ROWS) {
      const { data } = g.getImageData(0, y, w, Math.min(ROWS, end - y));
      for (let i = 0, k = y * w; i < data.length; i += 4) cover[k++] = data[i + 3];
      yield;
    }

    // zerrelerin evi: harflerin kapladığı pikseller
    let r = 9241 + words.length;
    const rnd = () => ((r = (r * 16807) % 2147483647) - 1) / 2147483646;
    const want = GRAINS[tall ? 1 : 0];
    const grains = new Float32Array(want * 6);
    let n = 0;
    for (let tries = 0; tries < want * 60 && n < want; tries++) {
      if (tries % 4096 === 4095) yield;
      const x = pad + rnd() * (w - 2 * pad);
      const y = pad * 0.8 + rnd() * (h - 1.6 * pad);
      if (cover[Math.floor(y) * w + Math.floor(x)] < 120) continue;
      grains.set([x, y, rnd(), rnd(), rnd(), rnd()], n++ * 6);
    }

    const buff = yield* this.haze(cover, w, h, em, soft);
    yield;

    const text = this.texture(w, h, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, cover);
    const haze = this.texture(w / SMALL, h / SMALL, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w / SMALL, h / SMALL, 0, gl.RGBA, gl.UNSIGNED_BYTE, buff);

    const vao = gl.createVertexArray()!;
    const buf = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, grains.subarray(0, n * 6), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);
    // piksele oturan yazı keskin kalır
    const { from, till = 0.965 }: Seat = seat;
    const mid = Math.min(from === undefined ? seat.x * W : from * W + inkW / 2, till * W - inkW / 2);
    const x = Math.round(mid - w / 2);
    const y = Math.round(seat.y * (tall ? open : H) - h / 2);
    return { key, x, y, w, h, em, ink: { x: (w - inkW) / 2, y: pad, w: inkW, h: inkH }, text, haze, vao, buf, n };
  }

  private texture(w: number, h: number, filter: number) {
    const { gl } = this.f;
    const id = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, id);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return id;
  }

  /** Harflerin yumuşatılmış iki kopyası: dar olanı ışıma, geniş olanı arkadaki resmin koyulaşması. */
  private *haze(cover: Uint8Array, w: number, h: number, em: number, soft: number): Generator<void, Uint8Array<ArrayBuffer>> {
    const [sw, sh] = [w / SMALL, h / SMALL];
    const base = new Float32Array(sw * sh);
    for (let y = 0; y < h; y++) {
      if (y % ROWS === 0) yield;
      for (let x = 0; x < w; x++) base[((y / SMALL) | 0) * sw + ((x / SMALL) | 0)] += cover[y * w + x] / (255 * SMALL * SMALL);
    }
    function* blur(r: number) {
      let a = base.slice();
      const n = Math.max(1, Math.round(r));
      // art arda üç kutu, çan eğrisine çok yakındır
      for (let pass = 0; pass < 3; pass++)
        for (const [len, count, by, next] of [[sw, sh, 1, sw], [sh, sw, sw, 1]]) {
          const b = new Float32Array(a.length);
          for (let j = 0; j < count; j++) {
            let sum = 0;
            for (let i = -n; i < len; i++) {
              if (i + n < len) sum += a[j * next + (i + n) * by];
              if (i - n - 1 >= 0) sum -= a[j * next + (i - n - 1) * by];
              if (i >= 0) b[j * next + i * by] = sum / (2 * n + 1);
            }
          }
          a = b;
          yield;
        }
      return a;
    }
    const near = yield* blur((0.07 * em) / SMALL);
    const wide = yield* blur((soft * em) / SMALL);
    const top = wide.reduce((a, b) => Math.max(a, b), 1e-6);
    const out = new Uint8Array(sw * sh * 4);
    for (let i = 0; i < base.length; i++) {
      out[i * 4] = 255 * clamp(near[i]);
      out[i * 4 + 1] = 255 * clamp((wide[i] / top) * 1.25);
      out[i * 4 + 3] = 255;
    }
    return out;
  }

  /** Sahnenin üstüne, tuvalin kendi çözünürlüğünde çizer: sahne küçük çizilse de yazı keskindir. */
  draw(t: number, ms: number) {
    const now = this.at(t);
    const past = ms - this.turned;
    if (this.shown !== this.lang && past >= OUT) this.shown = this.lang;
    if (!now) return;
    const set = this.sets.get(`${now.id} ${this.shown}`);
    if (!set) return;
    const a = this.shown !== this.lang ? 1 - range(past, 0, OUT) : range(past, OUT, OUT + IN);
    this.paint(set, now.id, now.p, now.q, a, t);
  }

  private paint(s: Set, id: Tale, p: number, q: number, alpha: number, t: number) {
    const { f } = this;
    const { gl } = f;
    const { w: W, h: H } = f.view;
    const { come, go, form, fade, shade } = SCENES[id];
    const still = p >= 1 && q <= 0;
    const common = (name: string) => {
      const u = f.use(name);
      gl.uniform2f(u.u('uRes'), W, H);
      gl.uniform4f(u.u('uBox'), s.x, s.y, s.w, s.h);
      gl.uniform4f(u.u('uInk'), s.ink.x, s.ink.y, s.ink.w, s.ink.h);
      gl.uniform1f(u.u('uEm'), s.em);
      gl.uniform2f(u.u('uGo'), p, q);
      gl.uniform4f(u.u('uForm'), ...sweep(form));
      gl.uniform4f(u.u('uFade'), ...sweep(fade));
      gl.uniform1f(u.u('uAlpha'), alpha);
      return u;
    };
    gl.viewport(0, 0, W, H);
    const l = common('letters');
    f.bind(l, 'uText', { id: s.text }, 0);
    f.bind(l, 'uHaze', { id: s.haze }, 1);
    // renkler sönünce göğün kendisi yeterince koyudur
    const calm = id === 'uzay' ? lerp(1, 0.4, ramp(t, BURST + 0.45, BURST + 0.9)) : 1;
    gl.uniform1f(l.u('uShade'), calm * shade * ramp(p, 0, 0.75) * (1 - ramp(q, 0.3, 1)));
    f.boxOn(W, H, s.x + s.w / 2, s.y + s.h / 2, s.w, s.h, () => f.fill());
    if (still) return;

    const d = common('grains');
    const short = f.tall ? W * 1.15 : H;
    gl.uniform3f(d.u('uCome'), come.x * short, come.y * short, come.out ? 1 : 0);
    gl.uniform3f(d.u('uLeave'), go.x * short, go.y * short, go.out ? 1 : 0);
    gl.uniform1f(d.u('uPx'), (f.tall ? W * 1.9 : H) / 900);
    const to = go.to && f.sink(go.to, t);
    // sahnenin pikselinden tuvalin pikseline
    const k = W / f.W;
    const at = (v: Pt) => [v.x * k, v.y * k] as const;
    gl.uniform1f(d.u('uDrawn'), to ? 1 : 0);
    if (to) {
      gl.uniform4f(d.u('uRay'), ...at(to.a), ...at(to.b));
      gl.uniform4f(d.u('uWide'), to.wide[0] * k, to.wide[1] * k, to.part[0], to.part[1]);
    }
    const tints = to?.tints ?? [[0.96, 0.89, 0.72]];
    for (let i = 0; i < 6; i++) gl.uniform3fv(d.u(`uTint[${i}]`), tints[i % tints.length] as number[]);
    gl.bindVertexArray(s.vao);
    gl.drawArrays(gl.POINTS, 0, s.n);
  }
}
