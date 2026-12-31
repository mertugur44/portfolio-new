import { createTextures, loaded, loadTextures, type Textures, type TexName, type Tier } from './assets';
import { BANDS } from './bands';
import { blankTexture, program, upload, type Program, type Tex } from './gl';
import { drawPlaque } from './plaque';
import { Finale, type Shut } from './finale';
import { Story } from './story';
import { Weightless } from './weightless';
import { clamp, lerp, ramp, range, track, type Pt } from './math';
import * as S from './shaders';
import { LONE, SPACE } from './clock';
import { PLAQUE, type Lang } from '../content';
import { APPLE_END, BURST, DIVE, DROP_AT, FLIGHT, HIT, HOVER, GLIDE, HITS, HOLE, PRISM, READ, ROOM, ROOM_END, SPREAD, STAY, STILLS, STOPS, STOP_FADE, STOP_FROM, seen, SWAP, T, TOTAL } from './timeline';

const ASPECT = 16 / 9;
const SHOP_ASPECT = 2986 / 1280;
/** 4. resimdeki Newton'un, resmin tamamı içindeki yeri (build.py yazar). */
const IDEA_RECT = [0.24516369, 0.5542328, 0.24330357, 0.38558201];
/** Düşen elma: x, yaprakların altında asılı durduğu y, başa değdiği y. Kapanışta da aynı yere döner. */
const FRUIT = [0.33296, 0.3765, 0.5835];
/** Boyu: başa değerken ve ağaçta, öbür elmalar kadarken. */
export const FRUIT_SIZE = 0.0246;
const HUNG_SIZE = 0.0238;
/** Deliğe dönüşen elmanın son boyu, ekran boyuna göre. */
const BIG = 1.75;
/** Elmanın düşerken attığı tam tur ve bunun daldan başa kadar olan payı. */
const TURN = -2 * Math.PI;
const FALLING = 0.75;
/** Başa değdikten sonra kalan çeyreğin sürdüğü zaman: dönüş, çarpma anındaki hızından düzgün yavaşlayarak durur. */
const SETTLE = ((1 - FALLING) / FALLING) * (HIT - DROP_AT);
const HILITE = [0.6838 - 0.5, 0.3844 - 0.5];
/** Işığın yolu, 6. resimde x, y, derinlik: delik, prizmanın sol yüzü, sağ yüzü. */
const LIGHT_A = [0.0899, 0.319, 0.45] as const;
const LIGHT_B = [0.6505, 0.697, 0.7] as const;
const LIGHT_E = [0.68, 0.69, 0.7] as const;
/** Beyaz huzmenin yarı eni, atölye resminin boyuna oranla: delikte ve prizmada. */
const WIDE = [0.0072, 0.112] as const;
/** Prizmadan çıkan yelpazenin üst ve alt açısı (radyan). */
const FAN = [-0.6, 0.24] as const;
/** 7. resimdeki tuval yüzeyi. */
const CANVAS = [0.258, 0.246, 0.743, 0.671];
/** Durak yazısının altı ile huzmenin üst kenarı arasındaki boşluk ve yazının ekrandaki yüksekliği. */
const CLEAR = 0.022;
const STOP_Y = 0.445;
/** Huzmenin üst kenarı, 6. resimde y. */
const beamTop = (x: number) => {
  const s = clamp((x - LIGHT_A[0]) / (LIGHT_B[0] - LIGHT_A[0]));
  return lerp(LIGHT_A[1], LIGHT_B[1], s) - 1.3 * lerp(WIDE[0], WIDE[1], s);
};
/** Tuvalin eni / boyu; lekelerin yeri bu ölçüyle verilir. */
const CLOTH_ASPECT = 2.03;

/** x, y: kameranın ekseninden uzaklık; z: derinlik; s: boy. Ortadakiler az, kamera aralarından geçer. */
const CLOUDS: { t: number; x: number; y: number; z: number; s: number; f: 0 | 1 }[] = [
  { t: 0, x: -0.62, y: 0.3, z: 2.75, s: 1.05, f: 0 },
  { t: 2, x: 0.66, y: -0.26, z: 2.9, s: 1.15, f: 1 },
  { t: 1, x: 0.2, y: 0.42, z: 3.1, s: 1.0, f: 0 },
  { t: 3, x: -0.36, y: -0.36, z: 3.3, s: 1.2, f: 0 },
  { t: 4, x: 0.5, y: 0.22, z: 3.55, s: 1.25, f: 0 },
  { t: 0, x: -0.7, y: 0.02, z: 3.75, s: 1.3, f: 1 },
  { t: 2, x: 0.06, y: -0.2, z: 4.0, s: 1.35, f: 0 },
  { t: 1, x: 0.74, y: 0.06, z: 4.25, s: 1.4, f: 1 },
  { t: 4, x: -0.44, y: 0.36, z: 4.5, s: 1.4, f: 1 },
  { t: 3, x: 0.42, y: -0.4, z: 4.8, s: 1.4, f: 1 },
  { t: 0, x: -0.72, y: -0.28, z: 5.1, s: 1.4, f: 0 },
  { t: 2, x: 0.66, y: 0.4, z: 5.4, s: 1.35, f: 0 },
  { t: 1, x: -0.6, y: 0.42, z: 5.75, s: 1.25, f: 1 },
  { t: 4, x: 0.8, y: -0.2, z: 6.1, s: 1.2, f: 1 },
];

/** Çayır seyredilirken kadrajın köşelerinden ağır ağır çekilen bulutlar: doku, ilk ve son yeri (ekrana oran), boyu. Sağdaki göğün ortası boş kalır. */
const LINGER: { t: number; from: [number, number]; to: [number, number]; s: number; f: 0 | 1 }[] = [
  { t: 2, from: [0.95, 0.03], to: [1.2, -0.05], s: 0.44, f: 1 },
  { t: 0, from: [0.03, 0.02], to: [-0.2, -0.06], s: 0.42, f: 0 },
  { t: 4, from: [0.97, 0.96], to: [1.24, 1.06], s: 0.46, f: 0 },
];

/** Işıktaki toz ve bir kerede çizilebilen en çok zerre. */
const MOTES = 320;
const DUST = 640;
/** Önceden ısıtılan anlar: her gölgelendirici ve her görsel en az birinde geçer. */
const WARM = [0, 0.5, 1.7, 2.1, 2.5, 3.7, 4.5, 5, 6, 8, 10.8, 11.7, 12.5, ROOM_END, 15.5, 16.1, 16.4, ...[17.1, 18, 19.5, 20.2, 21, 21.8, 22.8, 23.3].map((t) => t + SPACE), ...[25, 25.3, 25.8, 26.2, 26.7].map((t) => t + SPACE + LONE), TOTAL];
/** Açılış karesinin gölgelendiricileri. */
const FIRST = ['earth', 'frame', 'museum', 'plaque', 'vignette'];
/** Sahnelerin ekran kartına yükü: güçlü bir kartta, 2560 x 1230'da ölçülen süre (ms). Zayıf kartta sıradaki bölümü kestirmeye yarar. */
const COST = track([[0, 0.37], [0.3, 0.24], [1.2, 0.12], [2.4, 0.36], [3.3, 0.17], [4.5, 0.2], [5.1, 0.28], [10.5, 0.25], [12.5, 0.38], [14.6, 0.56], [15.1, 0.6], [15.5, 1.2], [15.78, 1.7], [16.4, 0.9], [16.6, 0.15], ...([[20, 0.16], [21, 0.32], [22.8, 0.42], [23.9, 0.42]] as const).map(([t, c]): [number, number] => [t + SPACE, c]), ...([[25, 0.32], [25.4, 0.18], [27.6, 0.33]] as const).map(([t, c]): [number, number] => [t + SPACE + LONE, c])]);
/** Zayıf kartta bulut katmanının ekrana oranı. */
const HALF = 0.5;
/** Tablonun girişteki boyu; kamera yaklaşınca eski boyuna gelir. */
const SMALL = 0.84;
/** Plakanın eni / boyu. */
const PLAQUE_ASPECT = 3.5;
/** Dil değişince plakadaki eski yazının silinme süresi (ms). */
const WORN = 400;

export interface Mark {
  x: number;
  y: number;
  a: number;
  /** Ölçek; verilmezse 1. */
  s?: number;
}

/** Ekran dışı çizim yüzeyi. */
interface Surface {
  id: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
}

export interface FilmOptions {
  tier: Tier;
  reduced: boolean;
  /** Sayfa açıldığında bakılan an; görseller oradan başlayarak iner. */
  start: number;
  /** Plakanın ikinci satırı. */
  role: string;
  /** Hikâye yazılarının dili. */
  lang: Lang;
  onReady?: () => void;
}

/** Bütün sahneleri tek kamerayla çizen küçük WebGL2 çizici. Saat (t) kaydırmadan gelir. */
export class Film {
  gl: WebGL2RenderingContext;
  tex: Textures;
  private p: Record<string, Program>;
  private vao: WebGLVertexArrayObject;
  private dustVao: WebGLVertexArrayObject;
  private dustBuf: WebGLBuffer;
  private dust = new Float32Array(DUST * 7);
  seeds = new Float32Array(DUST * 5);
  private fbo: WebGLFramebuffer | null = null;
  private fboTex: WebGLTexture | null = null;
  private abort = new AbortController();
  W = 1;
  H = 1;
  scale = 1;
  private cover = 1;
  tall = false;
  time = 0;
  private now = 0;
  private idea = 0;
  private ptr: Pt = { x: 0, y: 0 };
  private born = -1;
  /** Menü açıkken gidilebilecek anlar: görselleri öne alınır. */
  ahead: number[] = [];
  private dots_ = 0;
  readonly reduced: boolean;
  /** Tuvalden sonraki bölüm. */
  readonly after = new Weightless(this);
  /** Kapanış. */
  readonly end = new Finale(this);
  /** Hikâye yazıları. */
  readonly story: Story;
  /** Tarayıcı çubukları açıkken görünen yükseklik; plaka onların altında kalmasın. */
  open = 1;
  private plate: Tex;
  /** Dil değişince silinen eski kazı ve silinmenin başladığı an. */
  private worn: Tex;
  private wornAt = -1e9;
  private etched = 0;
  /** Durak yazılarının eni, CSS pikseli. */
  private wide: number[] = [];
  get widths() {
    return this.wide;
  }
  set widths(w: number[]) {
    this.wide = w;
    this.path = undefined;
  }
  private still = { from: 0, to: 0, at: -1e9 };
  /** Yeni görsel indiğinde artar; hareketsizken bile yeniden çizmek gerektiğini söyler. */
  version = 0;

  constructor(private canvas: HTMLCanvasElement, private opt: FilmOptions) {
    this.reduced = opt.reduced;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.lastT = opt.start;
    this.tex = createTextures(gl);
    // indirme, gölgelendiriciler derlenirken arkada sürer
    let ready = false;
    void loadTextures(gl, this.tex, opt.tier, this.abort.signal, () => [Math.max(0, this.lastT), ...this.ahead], new Promise((go) => (this.go = go)), (done, total, late) => {
      this.version++;
      if (late) return void this.warming.push(late);
      if (!ready && this.tex.frame.w > 200 && this.tex.earth.w > 200) {
        ready = true;
        opt.onReady?.();
      }
      if (done === total) this.warming = [...WARM];
    }).catch(() => undefined);
    this.p = {
      earth: program(gl, S.EARTH),
      frame: program(gl, S.FRAME),
      museum: program(gl, S.MUSEUM),
      plaque: program(gl, S.PLAQUE),
      sheet: program(gl, S.SHEET),
      newton: program(gl, S.NEWTON),
      cloud: program(gl, S.CLOUD),
      wall: program(gl, S.WALL),
      apple: program(gl, S.APPLE),
      workshop: program(gl, S.WORKSHOP),
      glow: program(gl, S.GLOW),
      room: program(gl, S.ROOM),
      observatory: program(gl, S.OBSERVATORY),
      sky: program(gl, S.SKY),
      shade: program(gl, S.SHADE),
      thing: program(gl, S.THING),
      certificate: program(gl, S.CERTIFICATE),
      planet: program(gl, S.PLANET),
      puff: program(gl, S.PUFF),
      paint: program(gl, S.PAINT),
      beam: program(gl, S.BEAM),
      vignette: program(gl, S.VIGNETTE),
      copy: program(gl, S.COPY),
      veil: program(gl, S.VEIL),
      dust: program(gl, S.DUST_FRAG, S.DUST_VERT),
      letters: program(gl, S.LETTERS),
      grains: program(gl, S.GRAINS_FRAG, S.GRAINS_VERT),
    };
    this.story = new Story(this, opt.lang);
    this.asleep = Object.keys(this.p);
    this.clockGpu = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.plate = blankTexture(gl, [0, 0, 0, 255]);
    this.worn = blankTexture(gl, [0, 0, 0, 255]);
    this.vao = gl.createVertexArray()!;
    this.dustVao = gl.createVertexArray()!;
    this.dustBuf = gl.createBuffer()!;
    gl.bindVertexArray(this.dustVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dustBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.dust.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    let r = 12345;
    const rnd = () => ((r = (r * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < this.seeds.length; i++) this.seeds[i] = rnd();
  }

  resize(cssW: number, cssH: number, scale: number, openH = cssH) {
    this.W = Math.max(1, Math.round(cssW * scale));
    this.H = Math.max(1, Math.round(cssH * scale));
    this.scale = scale;
    this.part = 1;
    this.path = undefined;
    this.open = openH * scale;
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.tall = this.W / this.H < 0.8;
    this.cover = Math.max(this.H, this.W / ASPECT);
    this.etch();
    if (this.fbo) {
      this.gl.deleteFramebuffer(this.fbo);
      this.gl.deleteTexture(this.fboTex);
      this.fbo = null;
    }
  }

  /**
   * Çizim çözünürlüğü, tuvalinkine oranla. 1'in altında sahne ayrı bir yüzeye çizilip büyütülür: tuvalin kendisi yeniden
   * boyutlansa sürücü kuyruktaki kareleri bekler ve film takılırdı.
   */
  quality(k: number) {
    const { canvas } = this;
    this.scale *= k / this.part;
    this.open *= k / this.part;
    this.part = k;
    this.W = Math.round(canvas.width * k);
    this.H = Math.round(canvas.height * k);
    this.cover = Math.max(this.H, this.W / ASPECT);
    this.path = undefined;
  }
  private part = 1;
  /** Tuvalin kendi ölçüsü ve tarayıcı çubukları açıkken görünen payı; kalite düşse de değişmez. */
  get view() {
    return { w: this.canvas.width, h: this.canvas.height };
  }
  get openShare() {
    return this.open / this.H;
  }
  private stage?: Surface;
  /** Sahnenin çizildiği yüzey; null: doğrudan tuval. */
  private base: WebGLFramebuffer | null = null;
  private surface(old: Surface | undefined, w: number, h: number): Surface {
    if (old?.w === w && old.h === h) return old;
    const { gl } = this;
    if (old) {
      gl.deleteTexture(old.id);
      gl.deleteFramebuffer(old.fbo);
    }
    const id = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, id);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, id, 0);
    return { id, fbo, w, h };
  }
  /** Bir yüzeyin sol alttan w x h'lik parçasını, o an bağlı yüzeyi (W x H) kaplayacak biçimde büyütür. */
  private spread(s: Surface, w: number, h: number, W: number, H: number) {
    const { gl } = this;
    gl.viewport(0, 0, W, H);
    const p = this.use('veil');
    this.bind(p, 'uTex', s, 0);
    gl.uniform4f(p.u('uPart'), w / s.w / W, h / s.h / H, (w - 0.5) / s.w, (h - 0.5) / s.h);
    this.fill();
  }
  private present(t: number) {
    const { gl, canvas } = this;
    if (this.part === 1) return this.scene(t);
    this.stage = this.surface(this.stage, canvas.width, canvas.height);
    this.base = this.stage.fbo;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.base);
    this.scene(t);
    this.base = null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.spread(this.stage, this.W, this.H, canvas.width, canvas.height);
  }

  /** Plakanın yazısını ekrandaki boyuna göre yeniden çizer; bire bir oturan yazı keskin kalır. */
  private etch(fade = false) {
    const { gl, opt } = this;
    const { ph } = this.hanging();
    if ((ph === this.etched && !fade) || !this.gate) return;
    this.etched = ph;
    const { role } = opt;
    void drawPlaque({ name: PLAQUE.name, role }, ph * PLAQUE_ASPECT, ph).then((c) => {
      if (ph !== this.etched || role !== opt.role || this.abort.signal.aborted || gl.isContextLost()) return;
      if (fade) {
        [this.plate, this.worn] = [this.worn, this.plate];
        this.wornAt = performance.now();
      }
      upload(gl, this.plate, c, false);
      this.version++;
    });
  }

  /** Plakaya öbür dili kazır; eski yazı yumuşakça silinir. */
  engrave(role: string, lang: Lang) {
    this.story.tell(lang);
    if (role === this.opt.role) return;
    this.opt.role = role;
    this.etch(true);
  }

  get ptrX() {
    return this.ptr.x;
  }
  get ptrY() {
    return this.ptr.y;
  }
  pointer(x: number, y: number) {
    this.ptr = { x, y };
  }

  destroy() {
    this.abort.abort();
    const { gl } = this;
    Object.values(this.tex).forEach((t) => gl.deleteTexture(t.id));
    gl.deleteTexture(this.plate.id);
    gl.deleteTexture(this.worn.id);
    Object.values(this.p).forEach((p) => gl.deleteProgram(p.id));
    gl.deleteBuffer(this.dustBuf);
    this.story.destroy();
  }

  /** Isıtılmayı bekleyen anlar; önce gölgelendiriciler derlenince, sonra bütün görseller inince. */
  private warming = [...WARM];
  /** Henüz derlenmeye başlamamış gölgelendiriciler, sahnelerin sırasıyla. */
  private asleep: string[] = [];
  /**
   * İlk kare çizilebilir mi? Açılışta yalnız ilk karenin gölgelendiricileri derlenir, ötekiler film sürerken kare başına
   * bir tane (warm); hepsi birden başlatılınca sayfa çeyrek saniye donar.
   */
  ready(t: number) {
    const { gl } = this;
    if (this.born >= 0) return true;
    const now = t < 1 ? FIRST : Object.keys(this.p);
    if (!this.gate) {
      now.forEach((name) => this.p[name].start());
      this.gate = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      return false;
    }
    // ekran kartı başlatılırken sorulan her şey sayfayı bekletir; önce onun sıraya yetiştiği görülür
    if (gl.getSyncParameter(this.gate, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost()) return false;
    if (!now.every((name) => this.p[name].ready())) return false;
    this.go();
    this.etch();
    return true;
  }
  /** t anı bütün ayrıntısıyla çizilebilir mi? Perde ancak o zaman açılır. */
  sharp(t: number) {
    return loaded(this.tex, t) && !this.asleep.length && Object.values(this.p).every((p) => p.ready());
  }
  /** Kaydırmadan başka bir ana geçildi: hareketi azalt açıkken aradaki solma oynatılmaz. */
  cut(t: number) {
    const to = STILLS.reduce((a, s, i) => (Math.abs(s - t) < Math.abs(STILLS[a] - t) ? i : a), 0);
    this.still = { from: to, to, at: -1e9 };
  }
  /** Görselleri ekran kartına göndermeye başlatır. */
  private go = () => {};
  private gate: WebGLSync | null = null;

  /**
   * Bir sahneyi 1 piksele çizer: sürücü asıl işi ilk çizimde yapar, o takılma sahne görünmeden atlatılır.
   * Kare başına bir sahnedir ve asıl çizimden hemen önce gelir, üstü boyanır.
   */
  private warm() {
    if (!this.warming.length) return;
    if (this.asleep.length) return this.p[this.asleep.shift()!].start();
    const all = Object.values(this.p);
    if (!all.every((p) => p.ready())) return;
    if (all.some((p) => p.check())) return;
    const { gl, idea } = this;
    // yaklaşılan sahne önce
    const at = this.warming.reduce((a, b) => (Math.abs(b - this.lastT - 1) < Math.abs(a - this.lastT - 1) ? b : a));
    this.warming.splice(this.warming.indexOf(at), 1);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, 1, 1);
    this.scene(at);
    this.idea = idea;
    gl.disable(gl.SCISSOR_TEST);
  }

  /** Ekran kartının hızı: aynı sahneyi güçlü bir kartın kaç katı sürede çizdiği (COST birimi). 0: bilinmiyor. */
  private slowness = 0;
  private clockGpu: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null = null;
  private query: { id: WebGLQuery; cost: number } | null = null;
  private tick = 0;
  /** Ara sıra bir karenin ekran kartında ne kadar sürdüğünü ölçer; sonucu beklemez. */
  private timed(t: number, draw: () => void) {
    const { gl, clockGpu: ext, query } = this;
    if (query && gl.getQueryParameter(query.id, gl.QUERY_RESULT_AVAILABLE)) {
      const ms = gl.getQueryParameter(query.id, gl.QUERY_RESULT) / 1e6;
      if (!gl.getParameter(ext!.GPU_DISJOINT_EXT) && ms > 0) {
        const s = ms / query.cost;
        this.slowness = this.slowness ? lerp(this.slowness, s, s < this.slowness ? 0.4 : 0.15) : s;
      }
      gl.deleteQuery(query.id);
      this.query = null;
    }
    if (!ext || this.query || this.tick++ % 10) return draw();
    const id = gl.createQuery()!;
    gl.beginQuery(ext.TIME_ELAPSED_EXT, id);
    draw();
    gl.endQuery(ext.TIME_ELAPSED_EXT);
    this.query = { id, cost: this.cost(t) * this.part ** 2 };
  }
  /** Bulutlar yarı boyda çizilirken patlamanın yükü iner. */
  private cost(t: number) {
    const c = COST(t);
    return this.easy && t > DIVE && t < BURST + 0.8 ? 0.3 + Math.max(0, c - 0.3) * HALF * HALF : c;
  }
  private get easy() {
    return this.weak || this.slowness >= 4;
  }
  /** Bir bölümün en ağır karesinin tam çözünürlükte süreceği tahmini süre, ms. 0: bilinmiyor. */
  expected(from: number, to: number) {
    let most = 0;
    for (let t = from; t <= to; t += 0.05) most = Math.max(most, this.cost(t));
    return this.slowness * most;
  }

  /** t: filmin saati (0..TOTAL). ms: gerçek zaman. */
  render(t: number, ms: number) {
    const { gl } = this;
    this.now = ms;
    if (this.born < 0) this.born = ms;
    this.warm();
    if (!this.opt.reduced) {
      this.time = ms / 1000;
      // iki poz üst üste binmesin: değiştiği kare, elmanın başa değdiği karedir
      this.idea = this.awake(t) ? 1 : 0;
      this.lastT = t;
      this.after.step(t, ms - this.last);
      this.end.step(t, ms - this.last);
      this.last = ms;
      if (!this.asleep.length && this.p.letters.ready() && this.p.grains.ready()) this.story.prepare(t);
      this.timed(t, () => {
        this.present(t);
        this.story.draw(t, ms);
      });
      return;
    }
    // Hareketi azalt: duruşlar arasında zamanla yumuşak solma
    this.lastT = t;
    let near = 0;
    STILLS.forEach((s, i) => (near = Math.abs(s - t) < Math.abs(STILLS[near] - t) ? i : near));
    const st = this.still;
    const k = ramp(ms - st.at, 0, 700);
    if (near !== st.to && k >= 1) this.still = { from: st.to, to: near, at: ms };
    const f = ramp(ms - this.still.at, 0, 700);
    const draw = (i: number) => {
      this.idea = this.awake(STILLS[i]) ? 1 : 0;
      this.time = 4;
      this.scene(STILLS[i]);
      this.story.draw(STILLS[i], ms);
    };
    if (!this.asleep.length && this.p.letters.ready() && this.p.grains.ready()) this.story.prepare(t);
    if (f >= 1) return draw(this.still.to);
    this.target();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    draw(this.still.to);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    draw(this.still.from);
    const p = this.use('copy');
    this.bind(p, 'uTex', { id: this.fboTex! }, 0);
    gl.uniform1f(p.u('uAlpha'), f);
    this.fill();
  }
  private awake(t: number) {
    return t >= HIT && (t < APPLE_END || this.end.awake(t));
  }
  private last = 0;
  /** Son çizilen an. */
  private lastT = 0;

  /** Hareketi azalt açıkken solma sürüyor mu? */
  get fading() {
    return this.opt.reduced && (this.now - this.still.at < 800 || this.now - this.born < 1700);
  }

  /**
   * Kameranın kaydırmayı ne kadar geriden izlediği (ms). coarse: kaydırma kesik adımlarla geliyor (tekerlek), 0..1.
   * Elma düşerken ve renkler tuvalde açılırken artar: tekerleğin adımları görüntüye geçmez.
   */
  lag(t: number, coarse: number) {
    const paint = ramp(t, 11, 11.5) * (1 - ramp(t, BURST, BURST + 0.3));
    return lerp(lerp(80, lerp(130, 190, paint), coarse), 165, ramp(t, 3.2, DROP_AT) * (1 - ramp(t, 4.1, 4.6)));
  }

  /** O anki duruşta kendi kendine canlı kalan bir şey var mı? (ışık, toz) */
  alive(t: number) {
    if (this.warming.length || this.now - this.wornAt < WORN || this.story.busy(this.now)) return true;
    if (this.opt.reduced) return this.fading;
    return t > 4.4 || (t > 1.25 && t < DROP_AT) || this.now - this.born < 2200;
  }

  /**
   * Yumuşak kenarlı, ekranı kat kat kaplayan bulutlar. Zayıf ekran kartında yarı boyda çizilip büyütülür:
   * hepsi buğu olduğu için göze aynı görünür, işi dörtte bire iner.
   */
  soft(draw: () => void) {
    const { gl } = this;
    if (!this.easy) return draw();
    const full = { W: this.W, H: this.H, scale: this.scale, open: this.open, cover: this.cover };
    const W = Math.ceil(full.W * HALF);
    const H = Math.ceil(full.H * HALF);
    this.veil = this.surface(this.veil, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.veil.fbo);
    Object.assign(this, { W, H, scale: full.scale * HALF, open: full.open * HALF, cover: full.cover * HALF });
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    draw();
    Object.assign(this, full);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.base);
    this.spread(this.veil, W, H, this.W, this.H);
  }
  private veil?: Surface;
  /** Cihaz zayıf bulundu: çözünürlük düşürülmüştür. */
  weak = false;

  private target() {
    if (this.fbo) return;
    const { gl } = this;
    this.fboTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.fboTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.W, this.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.fboTex, 0);
  }

  // ---------------------------------------------------------------- yardımcılar

  use(name: string) {
    const p = this.p[name];
    p.start();
    this.gl.useProgram(p.id);
    this.gl.uniform2f(p.u('uRes'), this.W, this.H);
    this.gl.uniform1f(p.u('uTime'), this.time);
    return p;
  }
  bind(p: Program, name: string, t: Pick<Tex, 'id'>, unit: number) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t.id);
    gl.uniform1i(p.u(name), unit);
  }
  fill() {
    this.gl.bindVertexArray(this.vao);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }
  /** Küçük parçalar için çizimi kendi kutusuyla sınırlar. */
  box(cx: number, cy: number, w: number, h: number, draw: () => void) {
    this.boxOn(this.W, this.H, cx, cy, w, h, draw);
  }
  /** W, H: çizilen yüzeyin ölçüsü. */
  boxOn(W: number, H: number, cx: number, cy: number, w: number, h: number, draw: () => void) {
    const { gl } = this;
    if (gl.isEnabled(gl.SCISSOR_TEST)) return draw();
    const x0 = clamp(Math.floor(cx - w / 2), 0, W);
    const x1 = clamp(Math.ceil(cx + w / 2), 0, W);
    const y0 = clamp(Math.floor(H - cy - h / 2), 0, H);
    const y1 = clamp(Math.ceil(H - cy + h / 2), 0, H);
    if (x1 <= x0 || y1 <= y0) return;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, y0, x1 - x0, y1 - y0);
    draw();
    gl.disable(gl.SCISSOR_TEST);
  }

  plane(p: Program, tex: TexName, depth: TexName | null, o: { fx: number; fy: number; ax: number; ay: number; h: number; aspect?: number; dolly?: number; d0?: number; shift?: number }) {
    const { gl } = this;
    const t = this.tex[tex];
    this.bind(p, 'uTex', t, 0);
    if (depth) this.bind(p, 'uDepth', this.tex[depth], 1);
    this.bind(p, 'uDabs', this.tex.dabs, 2);
    gl.uniform4fv(p.u('uRect'), t.rect);
    gl.uniform2f(p.u('uTexPx'), t.w / t.rect[2], t.h / t.rect[3]);
    gl.uniform2f(p.u('uFocus'), o.fx, o.fy);
    gl.uniform2f(p.u('uAnchor'), o.ax, o.ay);
    gl.uniform2f(p.u('uSize'), o.h * (o.aspect ?? ASPECT), o.h);
    gl.uniform1f(p.u('uDolly'), o.dolly ?? 0);
    gl.uniform1f(p.u('uD0'), o.d0 ?? 0.5);
    const s = (o.shift ?? 0) * 0.014;
    gl.uniform2f(p.u('uShift'), this.ptr.x * s, this.ptr.y * s * ASPECT * 0.6);
  }

  /** Kadraj resmin dışına taşmasın. */
  private hold(x: number, y: number, h: number, dolly = 0, d0 = 0): Pt {
    // yakına odaklanınca uzak zemin küçülür; o pay da hesaba katılır
    const far = 1 / (1 - Math.max(0, dolly) * d0);
    const mx = Math.min(0.5, (this.W / (h * ASPECT) / 2) * far + 0.01);
    const my = Math.min(0.5, (this.H / h / 2) * far + 0.01);
    return { x: clamp(x, mx, 1 - mx), y: clamp(y, my, 1 - my) };
  }

  // ---------------------------------------------------------------- film

  private scene(t: number) {
    const { gl, W, H } = this;
    gl.viewport(0, 0, W, H);
    gl.clearColor(0.012, 0.01, 0.01, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    this.close = 0;
    if (t >= APPLE_END) this.end.draw(t);
    else if (t < SWAP) this.earth(t);
    else if (t < HOLE) this.newton(t);
    else if (t < ROOM) this.workshop(t);
    else if (t < BURST) this.room(t);
    if (t > 1.25 && t < 3.3) this.clouds(t);
    if (t >= HIT && t < 5.15) this.flyingApple(t);
    if (t > 4.3 && t < 9) this.hole(t);
    if (t > PRISM && t < DIVE + 0.2) this.beams(t);
    if (t < DIVE + 0.5) this.motes(t);
    if (t > DIVE && t < APPLE_END) this.after.draw(t);
    const p = this.use('vignette');
    gl.uniform1f(p.u('uK'), lerp(0.12, 0.3, ramp(t, 0.5, 1.2)));
    // prizmadan sonra ekran tamamen kararır, tuval bu karanlığın içinden belirir
    gl.uniform1f(p.u('uBlack'), t < ROOM ? ramp(t, ROOM - 0.3, ROOM - 0.05) : 1 - ramp(t, ROOM + 0.03, ROOM + 0.4));
    this.fill();
  }

  /** Tablonun duvardaki yeri. Plaka, çerçevenin altından çerçeve boyunun %4,3'ü kadar aşağıdadır; yazısı keskin kalsın diye piksele oturtulur. */
  hanging() {
    const { W, tall, open } = this;
    const w = W * 0.86;
    const h = open * (tall ? 0.8 : 0.805);
    const cy = open * 0.045 + h / 2;
    const ph = Math.round(Math.min(open * (tall ? 0.082 : 0.083), W * 0.2) * 0.612);
    return { w, h, cy, ph, py: Math.round(cy + h / 2 + h * 0.043) + ph / 2 };
  }

  /** Çerçevenin o anki büyüklüğü, duvardaki boyunun katı. */
  zoomOf(t: number) {
    const z0 = T.earthZ(t);
    // dikey ekranda küre dardır; aynı yakınlığa varmak için biraz daha hızlı büyür
    const z = this.tall ? Math.pow(z0, 1.19) : z0;
    return (1 + (z - 1) * 1.2) * Math.pow(1 / SMALL, T.hang(t)); // çerçeve tablodan önde durur
  }

  /** shut: kapanıştaki duvar; verilmezse açılış. over: çerçeve ile plaka arasına çizilecek olan. */
  earth(t: number, shut?: Shut, over?: () => void) {
    const { gl, W, H, tall } = this;
    const turn = W < H;
    const g = shut?.g ?? 1;
    const unit = (turn ? W : H) * SMALL * g;
    const wall = shut?.wall ?? this.hanging();
    const near = Math.pow(1 / SMALL, T.hang(t));
    const z0 = T.earthZ(t);
    // dikey ekranda küre dardır; aynı yakınlığa varmak için biraz daha hızlı büyür
    const z = tall ? Math.pow(z0, 1.19) : z0;
    const zf = this.zoomOf(t);
    const ow = (wall.w - 2 * (turn ? 0.0834 : 0.084) * unit) * zf;
    const oh = (wall.h - 2 * (turn ? 0.084 : 0.0834) * unit) * zf;
    const cx = W / 2;
    const cy = lerp(wall.cy, H / 2, ramp(t, 0, 1.2));
    const glow = this.opt.reduced || shut ? 1 : ramp(this.now - this.born, 0, 1600);
    const framed = ow < W * 1.01 || cy - oh / 2 > -0.01 * H || cy + oh / 2 < H * 1.01;

    if (framed) {
      const m = this.use('museum');
      this.bind(m, 'uDabs', this.tex.dabs, 0);
      gl.uniform2f(m.u('uCenter'), cx, cy);
      gl.uniform2f(m.u('uHalf'), wall.w / 2, wall.h / 2);
      gl.uniform1f(m.u('uZoom'), zf);
      gl.uniform1f(m.u('uUnit'), H);
      gl.uniform1f(m.u('uGlow'), glow * (shut?.lamp ?? 1));
      gl.uniform1f(m.u('uShut'), shut ? 1 : 0);
      // logoların duvara düşen ışığı
      gl.uniform4f(m.u('uPool'), cx + wall.ph * 0.4 * zf, cy + (wall.py - wall.cy) * zf, wall.ph * 2.1 * zf, shut ? 1.5 * shut.lit : 0);
      this.fill();
    }

    const p = this.use('earth');
    const h = (tall ? 1.05 * W : Math.min(0.99 * H, 0.86 * W)) * SMALL * g * near * z * (1 + 0.1 * ramp(t, 0.6, 2.1));
    this.plane(p, 'earth', null, { fx: T.earthX(t), fy: T.earthY(t), ax: cx, ay: cy, h });
    const skyH = tall ? oh * 1.12 * (1 - 0.12 * ramp(t, 0.3, 1.8)) : h;
    gl.uniform2f(p.u('uSkyFocus'), tall ? 0.862 : T.earthX(t), tall ? 0.46 : T.earthY(t));
    gl.uniform2f(p.u('uSkySize'), skyH * ASPECT, skyH);
    gl.uniform4f(p.u('uClip'), cx - ow / 2 - 2, cy - oh / 2 - 2, cx + ow / 2 + 2, cy + oh / 2 + 2);
    gl.uniform1f(p.u('uFrame'), 1 - ramp(t, 0.6, 1.1));
    gl.uniform1f(p.u('uHaze'), T.haze(t));
    gl.uniform1f(p.u('uAlpha'), glow);
    gl.uniform1f(p.u('uOff'), shut ? (1 - shut.paint) * (1 - ramp(t, 1.1, 1.9)) : 0);
    this.fill();

    if (!framed) return;
    const f = this.use('frame');
    this.bind(f, 'uTex', this.tex.frame, 0);
    gl.uniform2f(f.u('uCenter'), cx, cy);
    gl.uniform2f(f.u('uHalf'), wall.w / 2, wall.h / 2);
    gl.uniform1f(f.u('uUnit'), unit);
    gl.uniform1f(f.u('uZoom'), zf);
    gl.uniform1f(f.u('uTurn'), turn ? 1 : 0);
    gl.uniform1f(f.u('uSweep'), T.sweep(t));
    gl.uniform1f(f.u('uGlow'), glow * (shut?.gold ?? 1));
    gl.uniform1f(f.u('uSpot'), shut ? 0 : 1 - ramp(t, 0.35, 0.95));
    gl.uniform4f(f.u('uLamp'), cx + wall.ph * 0.4 * zf, cy + (wall.py - wall.cy) * zf, wall.ph * 2.6 * zf, shut ? 0.75 * shut.lit : 0);
    this.fill();

    over?.();
    const ph = wall.ph * zf;
    const pw = ph * PLAQUE_ASPECT;
    const py = cy + (wall.py - wall.cy) * zf;
    if (py - ph < H) {
      const q = this.use('plaque');
      this.bind(q, 'uText', this.plate, 0);
      this.bind(q, 'uDabs', this.tex.dabs, 1);
      this.bind(q, 'uWorn', this.worn, 2);
      gl.uniform1f(q.u('uOld'), 1 - ramp(this.now - this.wornAt, 0, WORN));
      gl.uniform2f(q.u('uAt'), cx, py);
      gl.uniform2f(q.u('uSize'), pw, ph);
      gl.uniform1f(q.u('uGlow'), glow * (shut?.plate ?? 1));
      gl.uniform1f(q.u('uAge'), shut ? 1 : 0);
      gl.uniform1f(q.u('uTilt'), shut?.tilt ?? 0);
      gl.uniform1f(q.u('uLit'), shut?.lit ?? 0);
      gl.uniform3f(q.u('uScrew'), shut?.screw.x ?? 0, shut?.screw.y ?? 0, shut?.screw.turn ?? 0);
      if (shut) this.box(cx, (py - ph * 1.2 + H) / 2, pw * 2.9, H - py + ph * 1.2, () => this.fill());
      else this.box(cx, py + ph * 0.1, pw + ph, ph * 2, () => this.fill());
    }
  }

  clouds(t: number) {
    const { gl, W, H } = this;
    const D = T.cloudZ(t);
    const night = T.night(t);
    const unit = Math.max(H, W * 0.62);
    const sprites = (from: number, to: number) => {
      const p = this.use('cloud');
      gl.uniform1f(p.u('uNight'), night);
      for (let i = CLOUDS.length - 1; i >= 0; i--) {
        const c = CLOUDS[i];
        const zz = c.z - D;
        if (zz < Math.max(0.16, from) || zz >= Math.min(2.7, to)) continue;
        const a = (1 - ramp(zz, 1.7, 2.7)) * ramp(zz, 0.16, 0.5) * 0.97;
        const k = unit / zz;
        const drift = Math.sin(this.time * 0.12 + i * 1.7) * 0.012;
        const x = W / 2 + (c.x + drift - this.ptr.x * 0.02) * k;
        const y = H / 2 + (c.y - this.ptr.y * 0.012) * k;
        const w = c.s * k;
        const h = w * 0.6;
        if (x + w / 2 < 0 || x - w / 2 > W || y + h / 2 < 0 || y - h / 2 > H) continue;
        this.bind(p, 'uTex', this.tex[`cloud${c.t}` as TexName], 0);
        gl.uniform2f(p.u('uCenter'), x, y);
        gl.uniform2f(p.u('uSize'), w, h);
        gl.uniform1f(p.u('uFlip'), c.f);
        gl.uniform1f(p.u('uAlpha'), a);
        this.box(x, y, w, h, () => this.fill());
      }
    };
    sprites(1.15, 9);
    const cover = Math.min(T.wallIn(t), T.wallOut(t));
    if (cover > 0) {
      const p = this.use('wall');
      this.bind(p, 'uTex', this.tex.wall, 0);
      const h = this.cover * T.wallZoom(t) * 1.02;
      gl.uniform2f(p.u('uSize'), h * ASPECT, h);
      gl.uniform1f(p.u('uCover'), cover);
      gl.uniform1f(p.u('uNight'), night);
      gl.uniform1f(p.u('uSpin'), 0);
      this.fill();
    }
    sprites(0, 1.15);
    const go = seen(t);
    const left = 0.6 * ramp(t, 2.3, 2.65) * (1 - ramp(go, 0.6, 0.95));
    if (this.close > 0 || t < SWAP || left <= 0) return;
    const p = this.use('cloud');
    gl.uniform1f(p.u('uNight'), night);
    LINGER.forEach((c, i) => {
      // dikey ekranda alt köşe zaten karanlık topraktır
      if (this.tall && c.from[1] > 0.5) return;
      const x = W * lerp(c.from[0], c.to[0], go) + Math.sin(this.time * 0.1 + i * 2) * H * 0.006;
      const y = H * lerp(c.from[1], c.to[1], go);
      const w = c.s * unit * (1 + 0.25 * go);
      this.bind(p, 'uTex', this.tex[`cloud${c.t}` as TexName], 0);
      gl.uniform2f(p.u('uCenter'), x, y);
      gl.uniform2f(p.u('uSize'), w, w * 0.6);
      gl.uniform1f(p.u('uFlip'), c.f);
      gl.uniform1f(p.u('uAlpha'), left);
      this.box(x, y, w, w * 0.6, () => this.fill());
    });
  }

  // ---------------------------------------------------------------- Newton

  /** Geri sarmada kameranın çayıra yakınlığı: 1 = resmin tamamı, 2 = iki kat yakın. 0: açılıştayız. */
  close = 0;
  /** Resmin tamamı göründüğünde çayırın boyu; geri sarmanın vardığı kadraj. */
  get meadowH() {
    return this.tall ? this.H * T.newtonZTall(SWAP) : this.cover * T.newtonZ(SWAP);
  }
  private newtonCam(t: number) {
    const { W, H, tall } = this;
    if (this.close > 0) return this.backCam(t);
    const zoom = tall ? T.newtonZTall : T.newtonZ;
    const h = (tall ? H : this.cover) * zoom(t);
    const dolly = T.newtonDolly(t);
    // dikey ekranda manzara gökyüzüne ve toprağa doğru uzar, orada kenar tutulmaz
    const c = tall ? { x: T.newtonXTall(t), y: T.newtonYTall(t) } : this.hold(T.newtonX(t), T.newtonY(t), h, dolly, 0.6);
    if (t > DROP_AT) {
      // elma düşerken koptuğu dal ekranda kıpırdamaz; böylece elma dümdüz ve yalnız aşağı iner
      const k = zoom(DROP_AT) / zoom(t);
      c.x = FRUIT[0] + (c.x - FRUIT[0]) * k;
      c.y = FRUIT[1] + (c.y - FRUIT[1]) * k;
    }
    const ax = W / 2;
    const ay = H / 2;
    return { fx: c.x, fy: c.y, ax, ay, h, dolly, d0: 0.6, shift: 1, at: (x: number, y: number): Pt => ({ x: ax + (x - c.x) * h * ASPECT, y: ay + (y - c.y) * h }) };
  }

  /** Geri sarmanın çayır kamerası: tek bir noktadan dümdüz uzaklaşır; yakınken elma ve Newton, sonunda resmin tamamı kadrajdadır. */
  private backCam(t: number) {
    const { W, H, tall, close } = this;
    const full = this.meadowH;
    const h = full * close;
    const dolly = T.newtonDolly(t);
    const end = tall ? { x: T.newtonXTall(SWAP), y: T.newtonYTall(SWAP) } : this.hold(T.newtonX(SWAP), T.newtonY(SWAP), full, T.newtonDolly(SWAP), 0.6);
    // NEAR kat yakınken MID ekranın ortasındadır
    const NEAR = 2.7;
    const from = (mid: number, last: number) => (mid - last / NEAR) / (1 - 1 / NEAR);
    const x0 = from(FRUIT[0] + 0.02, end.x);
    const y0 = from(0.548, end.y);
    const fx = x0 + (end.x - x0) / close;
    const fy = y0 + (end.y - y0) / close;
    return { fx, fy, ax: W / 2, ay: H / 2, h, dolly, d0: 0.6, shift: 1, at: (x: number, y: number): Pt => ({ x: W / 2 + (x - fx) * h * ASPECT, y: H / 2 + (y - fy) * h }) };
  }

  /**
   * Elmanın kendi etrafında dönüşü, hep aynı yöne: düştüğü yol kadar döner (daldan başa 270 derece),
   * kalan çeyreği küçük sekmede yavaşlayarak tamamlar. Kameraya gelirken dimdiktir ve dönmez.
   */
  turn(t: number) {
    if (t <= HIT) return TURN * FALLING * T.fall(t) ** 2;
    const left = 1 - range(t, HIT, HIT + SETTLE);
    return left > 0 ? TURN * (1 - (1 - FALLING) * left * left) : 0;
  }

  /**
   * Dalındaki, düşmekte ya da geri yükselmekte olan elma. low: kapanışta dalından ne kadar aşağıda (1 = başın üstü);
   * verilmezse açılıştaki düşüş. Yükselirken aynı turu tersine atar: başın üstünde de ağaçta da dimdiktir.
   */
  fruit(t: number, low?: number) {
    const cam = this.newtonCam(t);
    const q = low ?? T.fall(t) ** 2;
    return {
      at: cam.at(FRUIT[0], lerp(FRUIT[1], FRUIT[2], q)),
      px: lerp(HUNG_SIZE, FRUIT_SIZE, ramp(q, 0, 0.6)) * cam.h,
      rot: low === undefined ? this.turn(t) : low < HOVER ? (TURN * low) / HOVER : 0,
      kin: 1 - ramp(q, 0.1, 0.9),
    };
  }
  /** Ağacın sağındaki boş gök: ortası ve kenarlarından pay bırakılmış eni, ekrana oran. Sağda ekranın, üstte resmin ya da ekranın kenarı, altta tepeler. */
  sky(t: number) {
    const { W, H, close } = this;
    // geri sarma sürerken de açılışın kamerasıyla ölçülür
    this.close = 0;
    const { at } = this.newtonCam(t);
    this.close = close;
    const left = at(0.533, 0).x / W;
    const top = Math.max(0, at(0, 0).y / H);
    return { x: (left + 1) / 2, y: (top + at(0, 0.645).y / H) / 2, w: (1 - left) * 0.92 };
  }
  /** Çayırdaki bir yerin ekrandaki konumu. */
  meadowAt(t: number, x: number, y: number) {
    return this.newtonCam(t).at(x, y);
  }

  /** Kapanış için ekler. to: elma öndeyken ekrandaki yeri, çayır ona göre durur; bare: elmasız; low: elmanın yeri (fruit); shake: yaprakların titreyişi. */
  newton(t: number, o: { to?: Pt; bare?: boolean; low?: number; shake?: number } = {}) {
    const { gl } = this;
    const cam = this.newtonCam(t);
    if (o.to) {
      const y = lerp(FRUIT[1], FRUIT[2], o.low ?? T.fall(t) ** 2);
      cam.ax = o.to.x - (FRUIT[0] - cam.fx) * cam.h * ASPECT;
      cam.ay = o.to.y - (y - cam.fy) * cam.h;
    }
    const p = this.use('newton');
    this.plane(p, 'newton', 'newtonDepth', cam);
    this.bind(p, 'uIdeaTex', this.tex.idea, 3);
    gl.uniform4fv(p.u('uIdeaRect'), IDEA_RECT);
    gl.uniform1f(p.u('uIdea'), this.idea);
    gl.uniform1f(p.u('uDim'), ramp(t, 4.35, 4.86));
    gl.uniform1f(p.u('uTall'), this.tall ? 1 : 0);
    // elma koparken yapraklar silkinir
    const shake = o.shake ?? 0.8 * range(t, DROP_AT, DROP_AT + 0.05) * (1 - ramp(t, DROP_AT + 0.05, DROP_AT + 0.4));
    gl.uniform3f(p.u('uShake'), FRUIT[0], FRUIT[1], shake);
    // çayır yalnız açılışta seyredilir; geri sarmada hava durgundur
    const live = this.close > 0 ? 0 : ramp(t, 2.3, STAY[0]);
    const go = this.close > 0 ? 0 : seen(t);
    gl.uniform3f(p.u('uAir'), live * (1 - ramp(go, 0.85, 1)), live * (1 - ramp(go, 0.7, 1)), go);
    gl.uniform1f(p.u('uOver'), 0);
    this.fill();

    if (t >= HIT || o.bare) return;
    const a = this.fruit(t, o.low);
    this.apple(a.at, a.px, a.rot, 0, 0, 1, 0, a.kin);
    if (a.kin < 0.8) return;
    // önündeki yaprakların arasından sarkar
    this.use('newton');
    this.plane(p, 'newton', 'newtonDepth', cam);
    this.bind(p, 'uIdeaTex', this.tex.idea, 3);
    gl.uniform1f(p.u('uOver'), 1);
    this.box(a.at.x, a.at.y, a.px * 1.3, a.px * 1.3, () => this.fill());
  }

  apple(at: Pt, px: number, rot: number, light: number, gloom: number, alpha: number, moon = 0, kin = 0) {
    const { gl } = this;
    const p = this.use('apple');
    this.bind(p, 'uApple', this.tex.apple, 0);
    this.bind(p, 'uDabs', this.tex.dabs, 1);
    gl.uniform2f(p.u('uCenter'), at.x, at.y);
    gl.uniform1f(p.u('uPx'), px);
    gl.uniform1f(p.u('uRot'), rot);
    gl.uniform1f(p.u('uLight'), light);
    gl.uniform1f(p.u('uGloom'), gloom);
    gl.uniform1f(p.u('uAlpha'), alpha);
    gl.uniform1f(p.u('uMoon'), moon);
    gl.uniform1f(p.u('uKin'), kin);
    this.box(at.x, at.y, px * 1.45, px * 1.45, () => this.fill());
  }

  /** Elma sekip kameraya gelir. Büyüdükçe parlak noktası ekranın ortasına, yani deliğin yerine yürür. */
  private flight(t: number) {
    const { W, H, tall } = this;
    const from = this.newtonCam(t).at(FRUIT[0], FRUIT[2]);
    const start = FRUIT_SIZE * this.newtonCam(HIT).h;
    const unit = tall ? W * 1.5 : H;
    // büyüklük üstel artar: her eşit kaydırmada aynı oranda büyür
    const grown = (u: number) => start * ((BIG * unit) / start) ** T.come(u);
    const px = grown(t);
    const near = range(px, start, grown(HOLE));
    // başa değince tek küçük sekme, sonra dosdoğru kameraya
    const up = range(t, HIT, 4.4);
    const hop = 6.75 * up * (1 - up) ** 2 * H * 0.055;
    return { px, x: lerp(from.x, W * 0.5 - HILITE[0] * px, near), y: lerp(from.y, H * 0.5 - HILITE[1] * px, near) - hop };
  }

  private flyingApple(t: number) {
    const at = this.flight(t);
    // elma dönse de parlak noktası ışığa bakan yerinde kalır (APPLE gölgelendiricisi)
    this.apple(at, at.px, this.turn(t), ramp(t, HIT, 4.4), ramp(t, 4.5, 5.0), 1 - ramp(t, 4.9, 5.06));
  }

  /** Elmanın parlak noktası ile kepenkteki delik aynı ışıktır. */
  private hole(t: number) {
    const { gl, H } = this;
    const cam = this.shopCam(t);
    const f = this.flight(Math.min(t, HOLE));
    const at = t < HOLE ? { x: f.x + HILITE[0] * f.px, y: f.y + HILITE[1] * f.px } : cam.at(LIGHT_A[0], LIGHT_A[1], LIGHT_A[2]);
    const px = this.flight(t).px;
    const j = ramp(t, 4.7, 5.0);
    if (at.x < -H * 0.4) return;
    const p = this.use('glow');
    gl.uniform2f(p.u('uAt'), at.x, at.y);
    gl.uniform2f(p.u('uCore'), lerp(px * 0.034, cam.h * 0.0074, j), lerp(px * 0.037, cam.h * 0.0185, j));
    gl.uniform1f(p.u('uPow'), ramp(t, 4.38, 4.85) * (1 - 0.75 * ramp(t, 5.1, 6.4)));
    gl.uniform1f(p.u('uHalo'), H * lerp(0.05, 0.42, ramp(t, 4.45, 4.9)) * (1 - 0.6 * ramp(t, 5.0, 5.6)));
    gl.uniform3f(p.u('uTint'), lerp(1, 0.74, j), lerp(0.8, 0.83, j), lerp(0.72, 1, j));
    this.fill();
  }

  // ---------------------------------------------------------------- atölye

  /**
   * Üç durağın ortak yolu. Kamera duraklar boyunca sabit hızla yürür; yazılar duvara bağlıdır.
   * Böylece üçü de ekranın aynı yerinde belirir, aynı hızla kayar, aynı yerde söner.
   */
  private walk() {
    const { W, H, tall, scale } = this;
    const cover = Math.max(H, W / SHOP_ASPECT / 1.25);
    const z = (tall ? T.shopZTall : T.shopZ)(STOPS[0][0]);
    const span = W / (cover * z * SHOP_ASPECT); // ekranın eni, resmin enine oran
    const from = Math.min(STOP_FROM, 0.965 - (Math.max(0, ...this.widths) * scale) / W);
    const speed = (GLIDE * span) / (STOPS[0][1] - STOPS[0][0]);
    // ilk yazı Newton'un sağındaki boş duvarda başlar; kamera resmin sol kenarını da göstermez
    const first = Math.max(0.34 - 0.12 * span, span / 2 - 0.03 + (from - 0.5) * span);
    const x0 = first - (from - 0.5) * span;
    const camX = (t: number) => x0 + speed * (t - STOPS[0][0]);
    const at = (i: number) => first + speed * (STOPS[i][0] - STOPS[0][0]);
    // kamera huzmenin eğimini izler: üç yazı da aynı yükseklikte durur
    const half = H / (cover * z) / 2;
    const slope = (beamTop(at(2)) - beamTop(at(0))) / (at(2) - at(0));
    const y0 = Math.max(half + 0.002, beamTop(first) - CLEAR + (0.5 - STOP_Y) * 2 * half);
    const camY = (t: number) => y0 + slope * (camX(t) - x0);
    const s = (x: number) => (x - LIGHT_A[0]) / (LIGHT_B[0] - LIGHT_A[0]);
    const end = STOPS[2][1];
    const reach = tall ? 0.4 : 0.24;
    const light = track([
      [4.98, 0],
      [5.35, 0.4 * s(x0 + reach * span)],
      [STOPS[0][0], s(x0 + reach * span)],
      [end, Math.min(0.94, s(camX(end) + reach * span))],
      [PRISM, 1],
    ]);
    return { camX, camY, at, light };
  }
  private path?: ReturnType<Film['walk']>;
  private get stops() {
    return (this.path ??= this.walk());
  }

  /** Atölye kamerası: ışıkla birlikte soldan sağa yürür, tuvale yaklaşmaz. */
  private shopCam(t: number) {
    const { W, H, tall } = this;
    const cover = Math.max(H, W / SHOP_ASPECT / 1.25);
    const h = cover * (tall ? T.shopZTall(t) : T.shopZ(t));
    const { camX, camY } = this.stops;
    const into = ramp(t, 5.0, STOPS[0][0]);
    const out = ramp(t, STOPS[2][1], PRISM);
    // delikten durakların yoluna girer, sonra prizmaya ve renklerle birlikte sağa kayar
    let x = lerp(lerp(LIGHT_A[0], camX(t), into), LIGHT_B[0] - (tall ? 0.028 : 0.045) + 0.075 * ramp(t, PRISM - 0.3, ROOM + 0.2), out);
    let y = lerp(lerp(LIGHT_A[1], camY(t), into), 0.61, out);
    const mx = Math.min(0.5, W / (h * SHOP_ASPECT) / 2 - 0.03);
    const my = Math.min(0.5, H / h / 2);
    x = lerp(x, Math.max(x, mx - 0.002), ramp(t, 5.0, 5.6));
    y = clamp(y, my, 1 - my);
    const dolly = 0.08 * ramp(t, 5.0, 5.8);
    const sx = this.ptr.x * 0.014;
    const sy = this.ptr.y * 0.014 * ASPECT * 0.6;
    const at = (u: number, v: number, d: number): Pt => {
      const k = 1 + dolly * (d - 0.5);
      return { x: W / 2 + ((u - x) * k + sx * (d - 0.5)) * h * SHOP_ASPECT, y: H / 2 + ((v - y) * k + sy * (d - 0.5)) * h };
    };
    return { fx: x, fy: y, ax: W / 2, ay: H / 2, h, aspect: SHOP_ASPECT, dolly, d0: 0.5, shift: 1, at };
  }

  private along(cam: ReturnType<Film['shopCam']>, s: number): Pt {
    return cam.at(lerp(LIGHT_A[0], LIGHT_B[0], s), lerp(LIGHT_A[1], LIGHT_B[1], s), lerp(LIGHT_A[2], LIGHT_B[2], s));
  }

  private workshop(t: number) {
    const { gl } = this;
    const cam = this.shopCam(t);
    const p = this.use('workshop');
    this.plane(p, 'workshop', 'workshopDepth', cam);
    this.bind(p, 'uStrokes', this.tex.strokes, 3);
    const s = this.stops.light(t);
    const a = this.along(cam, 0);
    const b = this.along(cam, 1);
    const tip = this.along(cam, s);
    const pr = cam.at(0.664, 0.7, 0.7);
    gl.uniform2f(p.u('uA'), a.x, a.y);
    gl.uniform2f(p.u('uB'), b.x, b.y);
    gl.uniform2f(p.u('uTip'), tip.x, tip.y);
    gl.uniform2f(p.u('uPrism'), pr.x, pr.y);
    gl.uniform2f(p.u('uWide'), WIDE[0] * cam.h, WIDE[1] * cam.h);
    gl.uniform1f(p.u('uUnit'), cam.h);
    gl.uniform1f(p.u('uFront'), s);
    // giriş aydınlığı, huzme odayı devralınca kısılır
    gl.uniform1f(p.u('uAmb'), ramp(t, HOLE - 0.08, 5.3) * lerp(0.36, 0.2, ramp(t, 5.4, 6.4)));
    gl.uniform1f(p.u('uPrismOn'), ramp(t, PRISM - 0.12, PRISM + 0.08));
    gl.uniform1f(p.u('uFlash'), ramp(t, PRISM - 0.04, PRISM + 0.12) * (1 - 0.75 * ramp(t, PRISM + 0.14, PRISM + 0.4)));
    this.fill();
  }

  // ---------------------------------------------------------------- tuval

  roomCam(t: number) {
    const { W, H, tall } = this;
    // dar pencerede tuval biraz daha yer kaplar ki yazılar okunsun
    const wide = tall ? 0.95 * W : Math.min(lerp(0.86, 0.72, range(W / H, 1.25, 1.6)) * W, 0.58 * H * CLOTH_ASPECT);
    const h = (wide / (CANVAS[2] - CANVAS[0]) / ASPECT) * (tall ? Math.min(1.01, T.roomZ(t)) : T.roomZ(t)) * T.dive(t);
    const fx = (CANVAS[0] + CANVAS[2]) / 2;
    const fy = (CANVAS[1] + CANVAS[3]) / 2;
    const ax = W / 2;
    const ay = H * (tall ? 0.46 : 0.485);
    const cw = h * ASPECT * (CANVAS[2] - CANVAS[0]);
    const flat = h * (CANVAS[3] - CANVAS[1]);
    // dikey ekranda bez, yazılara yer açmak için boyuna uzar
    const ch = tall ? Math.max(flat, 0.66 * H * T.dive(t)) : flat;
    return { fx, fy, ax, ay, h, dolly: 0.12 * range(t, ROOM, ROOM_END), d0: 0.5, shift: 0.8 * ramp(t, ROOM, ROOM + 0.6), cw, ch, stretch: ch / flat };
  }

  /** Tuvalin son haldeki eni, CSS pikseli; yazı boyları buna göre verilir. */
  get cloth() {
    return this.roomCam(ROOM_END).cw / this.scale;
  }

  spot(i: number) {
    return this.tall ? BANDS[i].spotTall : BANDS[i].spot;
  }

  /** Tuval üstündeki bir yerin (birim tuvalin boyu) ekrandaki konumu. */
  spotAt(cam: ReturnType<Film['roomCam']>, [x, y]: readonly number[]): Pt {
    return { x: cam.ax + x * cam.ch - cam.cw / 2, y: cam.ay + (y - 0.5) * cam.ch };
  }

  private hit(t: number, i: number) {
    return ramp(t, HITS[i] - 0.02, HITS[i] + 0.12);
  }
  /** Rengin odaya verdiği ışık: lekesiyle birlikte, sabit hızla artar. */
  private lit(t: number, i: number) {
    return range(t, HITS[i] - 0.04, HITS[i] + SPREAD);
  }
  private flash(t: number, i: number) {
    return this.hit(t, i) * (1 - ramp(t, HITS[i] + 0.06, HITS[i] + SPREAD));
  }
  private shine(t: number) {
    return ramp(t, HITS[5] + 0.2, ROOM_END - 0.06);
  }

  private room(t: number) {
    const { gl } = this;
    const p = this.use('room');
    const cam = this.roomCam(t);
    this.plane(p, 'room', 'roomDepth', cam);
    gl.uniform1f(p.u('uAsp'), cam.cw / cam.ch);
    gl.uniform1f(p.u('uStretch'), cam.stretch);
    this.bind(p, 'uStrokes', this.tex.strokes, 3);
    gl.uniform4fv(p.u('uCanvas'), CANVAS);
    gl.uniform1f(p.u('uTall'), this.tall ? 1 : 0);
    gl.uniform1f(p.u('uShine'), this.shine(t));
    gl.uniform1f(p.u('uAmb'), 0.05);
    BANDS.forEach((b, i) => {
      gl.uniform3fv(p.u(`uLightC[${i}]`), b.light);
      gl.uniform3fv(p.u(`uToneA[${i}]`), b.tone[0]);
      gl.uniform3fv(p.u(`uToneB[${i}]`), b.tone[1]);
      const s = this.spot(i);
      gl.uniform4f(p.u(`uSpot[${i}]`), s[0], s[1], s[2], s[3]);
      gl.uniform2f(p.u(`uTurn[${i}]`), Math.cos(s[4]), Math.sin(s[4]));
      gl.uniform1f(p.u(`uGain[${i}]`), b.room);
      gl.uniform1f(p.u(`uHit[${i}]`), this.hit(t, i));
      gl.uniform1f(p.u(`uLit[${i}]`), this.lit(t, i));
      gl.uniform1f(p.u(`uFlash[${i}]`), this.flash(t, i));
      // alan sabit hızla büyür
      gl.uniform1f(p.u(`uOpen[${i}]`), Math.sqrt(lerp(0.012, 1, range(t, HITS[i], HITS[i] + SPREAD))));
    });
    this.fill();
  }

  /** Tuvale gelen huzmelerin çıktığı yer: prizma artık ekranın solunda, görünmez. */
  private source(): Pt {
    const { W, H, tall } = this;
    return { x: -W * (tall ? 0.3 : 0.11), y: H * (tall ? 0.84 : 0.86) };
  }

  private beams(t: number) {
    const { gl, H } = this;
    const p = this.use('beam');
    this.bind(p, 'uStrokes', this.tex.strokes, 0);
    this.bind(p, 'uDabs', this.tex.dabs, 1);
    const draw = (i: number, o: Pt, to: Pt, w0: number, w1: number, front: number, pow: number, rest: number, unit: number) => {
      if (front <= 0.004) return;
      gl.uniform2f(p.u('uO'), o.x, o.y);
      gl.uniform2f(p.u('uTo'), to.x, to.y);
      gl.uniform2f(p.u('uWide'), w0, w1);
      gl.uniform1f(p.u('uFront'), front);
      gl.uniform1f(p.u('uPow'), pow);
      gl.uniform1f(p.u('uRest'), rest);
      gl.uniform1f(p.u('uSeed'), i * 0.37);
      gl.uniform1f(p.u('uUnit'), unit);
      gl.uniform3fv(p.u('uColor'), BANDS[i].light);
      const pad = 2 * 1.7 * w1;
      this.box((o.x + to.x) / 2, (o.y + to.y) / 2, Math.abs(to.x - o.x) + pad, Math.abs(to.y - o.y) + pad, () => this.fill());
    };
    if (t < ROOM) {
      // prizmanın sağ yüzünden çıkan yelpaze: kırmızı üstte, mor altta
      const cam = this.shopCam(t);
      const o = cam.at(LIGHT_E[0], LIGHT_E[1], LIGHT_E[2]);
      const g = range(t, PRISM + 0.06, ROOM - 0.02);
      gl.uniform4f(p.u('uCloth'), 0, 0, 0, 0);
      BANDS.forEach((_, i) => {
        const a = lerp(FAN[0], FAN[1], i / 5);
        const len = cam.h * 0.72;
        draw(i, o, { x: o.x + Math.cos(a) * len, y: o.y + Math.sin(a) * len }, cam.h * 0.008, cam.h * 0.072, 1 - (1 - g) ** 1.7, 0.78, 0, cam.h);
      });
      return;
    }
    const cam = this.roomCam(t);
    const o = this.source();
    const a = this.spotAt(cam, [0, 0]);
    const b = { x: a.x + cam.cw, y: a.y + cam.ch };
    const size = (cam.cw / CLOTH_ASPECT) * (this.tall ? 0.32 : 0.2);
    gl.uniform4f(p.u('uCloth'), a.x, a.y, b.x, b.y);
    BANDS.forEach((_, i) => {
      const to = this.spotAt(cam, this.spot(i));
      const fly = range(t, HITS[i] - FLIGHT, HITS[i]);
      const rest = ramp(t, HITS[i] + 0.06, HITS[i] + 0.56);
      draw(i, o, to, H * 0.006, size, fly, 0.95 * (1 - 0.6 * rest) * (1 - ramp(t, ROOM_END + 0.15, DIVE + 0.15)), rest, H);
    });
  }

  // ---------------------------------------------------------------- yazılar

  /** Ekrandaki yazıların yeri (CSS pikseli) ve görünürlüğü. Sıra: duraklar, sonra bölgeler. */
  marks(): Mark[] {
    const { scale } = this;
    const reduced = this.opt.reduced;
    let t = this.lastT;
    let k = 1;
    if (reduced) {
      const f = range(this.now - this.still.at, 0, 700);
      t = STILLS[f < 0.5 ? this.still.from : this.still.to];
      k = this.still.from === this.still.to ? 1 : Math.abs(2 * f - 1);
    }
    const out: Mark[] = STOPS.map(([a, b], i) => {
      const on = k * ramp(t, a, a + STOP_FADE) * (1 - ramp(t, b - STOP_FADE, b));
      if (on <= 0) return { x: 0, y: 0, a: 0 };
      const at = this.stopAt(t, i);
      return { x: at.x / scale, y: at.y / scale, a: on };
    });
    const room = t > HITS[0] && t < DIVE + 0.3 ? this.roomCam(t) : null;
    BANDS.forEach((_, i) => {
      const [x, y] = this.spot(i);
      const { noteX = x, noteY = y } = this.tall ? {} : BANDS[i];
      const at = room ? this.spotAt(room, [noteX, noteY]) : { x: 0, y: 0 };
      out.push({ x: at.x / scale, y: at.y / scale, a: room ? k * ramp(t, HITS[i] + READ - 0.2, HITS[i] + READ) * (1 - ramp(t, DIVE - 0.12, DIVE + 0.08)) : 0, s: T.dive(t) });
    });
    return out.concat(this.after.marks(t, k), this.end.marks(t, k));
  }

  /** Durak yazısının sol alt köşesi: huzmenin hemen üstündeki karanlık duvara bağlıdır. */
  private stopAt(t: number, i: number): Pt {
    const x = this.stops.at(i);
    return this.shopCam(t).at(x, beamTop(x) - CLEAR, 0.5);
  }

  /** Hikâye yazısının tozunun karıştığı yer: huzmenin içi, prizmanın renkleri ya da masadaki elma. Sahnenin pikseli. */
  sink(to: 'beam' | 'fan' | 'apple', t: number): { a: Pt; b: Pt; wide: [number, number]; /** Yol boyunca konulan pay. */ part: [number, number]; tints: readonly (readonly number[])[] } {
    if (to === 'apple') {
      const { at, px } = this.after.fruit(t);
      return { a: at, b: { x: at.x, y: at.y + 1 }, wide: [px * 0.3, px * 0.3], part: [0, 1], tints: [[1, 0.8, 0.55]] };
    }
    const cam = this.shopCam(t);
    if (to === 'beam') return { a: this.along(cam, 0), b: this.along(cam, 1), wide: [WIDE[0] * cam.h, WIDE[1] * cam.h * 0.8], part: [0.3 * this.stops.light(t), this.stops.light(t)], tints: [[0.95, 0.94, 0.92]] };
    const o = cam.at(LIGHT_E[0], LIGHT_E[1], LIGHT_E[2]);
    const [up, down] = FAN;
    const mid = (up + down) / 2;
    const len = cam.h * 0.62;
    return { a: o, b: { x: o.x + Math.cos(mid) * len, y: o.y + Math.sin(mid) * len }, wide: [cam.h * 0.008, Math.tan((down - up) / 2 + 0.05) * len], part: [0.25, 0.95], tints: BANDS.map((b) => b.light.map((c) => lerp(c, 1, 0.25))) };
  }

  /** Işığın içinde yüzen tozlar. */
  private motes(t: number) {
    const inShop = t < ROOM ? ramp(t, 5.1, 5.4) : 0;
    const inRoom = t < ROOM ? 0 : 1 - ramp(t, DIVE, DIVE + 0.4);
    if (Math.max(inShop, inRoom) <= 0.001) return;
    const { W, H, seeds, time } = this;
    const px = H / 900;
    const fr = (x: number) => x - Math.floor(x);
    if (inShop > 0) {
      const cam = this.shopCam(t);
      const a = this.along(cam, 0);
      const b = this.along(cam, 1);
      const front = this.stops.light(t);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const dx = (b.x - a.x) / len;
      const dy = (b.y - a.y) / len;
      for (let i = 0; i < MOTES; i++) {
        const q = i * 5;
        const s = Math.sqrt(fr(seeds[q] + time * (0.003 + 0.006 * seeds[q + 1])));
        if (s > front) continue;
        const w = cam.h * lerp(WIDE[0], WIDE[1], s);
        const y = (seeds[q + 2] * 2 - 1) * 1.1 + Math.sin(time * (0.25 + seeds[q + 3] * 0.5) + seeds[q + 4] * 40) * 0.12;
        const lit = Math.exp(-y * y * 1.6);
        const tw = 0.55 + 0.45 * Math.sin(time * (0.8 + seeds[q + 1] * 2) + i);
        const near = seeds[q + 3] ** 5;
        this.put(a.x + dx * len * s - dy * y * w, a.y + dy * len * s + dx * y * w, (2.2 + 3 * seeds[q + 4] + near * 7) * px, inShop * lit * tw * (0.8 - near * 0.5), [0.95, 0.96, 1]);
      }
    } else {
      const cam = this.roomCam(t);
      const o = this.source();
      for (let i = 0; i < MOTES; i++) {
        const j = i % BANDS.length;
        const fly = range(t, HITS[j] - FLIGHT, HITS[j]);
        const q = i * 5;
        const s = 0.25 + 0.72 * fr(seeds[q] + time * (0.004 + 0.008 * seeds[q + 1]));
        if (s > fly) continue;
        const [x, y, rx, ry] = this.spot(j);
        const c = this.spotAt(cam, [x + (seeds[q + 2] - 0.5) * rx, y + (seeds[q + 3] - 0.5) * ry]);
        const tw = 0.5 + 0.5 * Math.sin(time * (0.7 + seeds[q + 1] * 2) + i);
        const l = BANDS[j].light;
        this.put(lerp(o.x, c.x, s), lerp(o.y, c.y, s), (1.8 + 2.8 * seeds[q + 4]) * px, inRoom * tw * 0.5 * (1 - 0.7 * ramp(t, HITS[j], HITS[j] + 0.4)), [lerp(l[0], 1, 0.4), lerp(l[1], 1, 0.4), lerp(l[2], 1, 0.4)]);
      }
    }
    this.dots();
  }

  /** Bir zerre ekler; dots() hepsini birden çizer. */
  put(x: number, y: number, s: number, a: number, c: readonly number[]) {
    if (x < -20 || y < -20 || x > this.W + 20 || y > this.H + 20 || a < 0.01 || this.dots_ >= DUST) return;
    this.dust.set([x, y, Math.max(2, s), a, c[0], c[1], c[2]], this.dots_++ * 7);
  }
  dots() {
    const { gl, W, H, dust } = this;
    const n = this.dots_;
    this.dots_ = 0;
    if (!n) return;
    const p = this.p.dust;
    // açılır açılmaz uzağa atlanınca sırası gelmemiş olabilir; derlenmeden kullanılırsa toz hiç görünmez
    p.start();
    gl.useProgram(p.id);
    gl.uniform2f(p.u('uRes'), W, H);
    gl.bindVertexArray(this.dustVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dustBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, dust.subarray(0, n * 7));
    gl.drawArrays(gl.POINTS, 0, n);
  }
}
