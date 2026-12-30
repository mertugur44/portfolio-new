import { createTextures, loadTextures, type Textures, type TexName, type Tier } from './assets';
import { BANDS, region } from './bands';
import { program, type Program, type Tex } from './gl';
import { clamp, invert, lerp, project, ramp, range, warp, type Pt } from './math';
import * as S from './shaders';
import { FLIGHT, HIT, HITS, HOLE, PRISM, ROOM, ROOM_FULL, SPREAD, STILLS, STOPS, SWAP, T, TOTAL } from './timeline';

const ASPECT = 16 / 9;
const SHOP_ASPECT = 2986 / 1280;
/** 4. resimdeki Newton'un, resmin tamamı içindeki yeri (build.py yazar). */
const IDEA_RECT = [0.24516369, 0.5542328, 0.24330357, 0.38558201];
/** Düşen elma: x, dalda durduğu y, başa değdiği y. */
const FRUIT = [0.33296, 0.3765, 0.5835];
const FRUIT_SIZE = 0.0246;
const HILITE = [0.6838 - 0.5, 0.3844 - 0.5];
/** Işığın yolu, 6. resimde x, y, derinlik: delik, prizmanın sol yüzü, sağ yüzü. */
const LIGHT_A = [0.0899, 0.319, 0.45] as const;
const LIGHT_B = [0.6505, 0.697, 0.7] as const;
const LIGHT_E = [0.68, 0.69, 0.7] as const;
/** 6. resimdeki tuvalin köşeleri. */
const CLOTH: Pt[] = [[1866, 319], [2499, 283], [2488, 733], [1845, 695]].map(([x, y]) => ({ x: x / 2576, y: y / 1104 }));
/** 7. resimdeki tuval yüzeyi. */
const CANVAS = [0.258, 0.246, 0.743, 0.671];
/** Işıklar vurmadan önce odanın aydınlığı. */
const DARK = 0.17;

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

const DUST = 170;

export interface Mark {
  x: number;
  y: number;
  a: number;
}

export interface FilmOptions {
  tier: Tier;
  reduced: boolean;
  onReady?: () => void;
}

/** Bütün sahneleri tek kamerayla çizen küçük WebGL2 çizici. Saat (t) kaydırmadan gelir. */
export class Film {
  private gl: WebGL2RenderingContext;
  private tex: Textures;
  private p: Record<string, Program>;
  private vao: WebGLVertexArrayObject;
  private dustVao: WebGLVertexArrayObject;
  private dustBuf: WebGLBuffer;
  private dust = new Float32Array(DUST * 7);
  private seeds = new Float32Array(DUST * 5);
  private fbo: WebGLFramebuffer | null = null;
  private fboTex: WebGLTexture | null = null;
  private abort = new AbortController();
  private W = 1;
  private H = 1;
  private scale = 1;
  private cover = 1;
  private tall = false;
  private time = 0;
  private now = 0;
  private shakeAt = -1e9;
  private idea = 0;
  private lastT = 0;
  private ptr: Pt = { x: 0, y: 0 };
  private born = -1;
  private still = { from: 0, to: 0, at: -1e9 };
  /** Yeni görsel indiğinde artar; hareketsizken bile yeniden çizmek gerektiğini söyler. */
  version = 0;

  constructor(private canvas: HTMLCanvasElement, private opt: FilmOptions) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.p = {
      earth: program(gl, S.EARTH),
      frame: program(gl, S.FRAME),
      newton: program(gl, S.NEWTON),
      cloud: program(gl, S.CLOUD),
      wall: program(gl, S.WALL),
      apple: program(gl, S.APPLE),
      workshop: program(gl, S.WORKSHOP),
      glow: program(gl, S.GLOW),
      room: program(gl, S.ROOM),
      beam: program(gl, S.BEAM),
      vignette: program(gl, S.VIGNETTE),
      copy: program(gl, S.COPY),
      dust: program(gl, S.DUST_FRAG, S.DUST_VERT),
    };
    this.tex = createTextures(gl);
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

    let ready = false;
    void loadTextures(gl, this.tex, opt.tier, this.abort.signal, (done, total) => {
      this.version++;
      if (!ready && this.tex.frame.w > 200 && this.tex.earth.w > 200) {
        ready = true;
        opt.onReady?.();
      }
      if (done === total) this.warm();
    }).catch(() => undefined);
  }

  resize(cssW: number, cssH: number, scale: number) {
    this.W = Math.max(1, Math.round(cssW * scale));
    this.H = Math.max(1, Math.round(cssH * scale));
    this.scale = scale;
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.tall = this.W / this.H < 0.8;
    this.cover = Math.max(this.H, this.W / ASPECT);
    if (this.fbo) {
      this.gl.deleteFramebuffer(this.fbo);
      this.gl.deleteTexture(this.fboTex);
      this.fbo = null;
    }
  }

  pointer(x: number, y: number) {
    this.ptr = { x, y };
  }

  destroy() {
    this.abort.abort();
    const { gl } = this;
    Object.values(this.tex).forEach((t) => gl.deleteTexture(t.id));
    Object.values(this.p).forEach((p) => gl.deleteProgram(p.id));
    gl.deleteBuffer(this.dustBuf);
  }

  /** Her sahneyi 1 piksele bir kez çizer: ilk gösterimde derleme/yükleme takılması olmaz. */
  private warm() {
    const { gl } = this;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, 1, 1);
    const { idea, shakeAt, lastT } = this;
    for (const t of [0.5, 1.7, 2.1, 2.5, 3.7, 4.5, 5, 6, 7.4, 8, 8.7, 10]) this.scene(t);
    Object.assign(this, { idea, shakeAt, lastT });
    gl.disable(gl.SCISSOR_TEST);
    this.version++;
  }

  /** t: filmin saati (0..TOTAL). ms: gerçek zaman. */
  render(t: number, ms: number) {
    const { gl } = this;
    this.now = ms;
    if (this.born < 0) this.born = ms;
    if (!this.opt.reduced) {
      this.time = ms / 1000;
      if (this.lastT < HIT && t >= HIT) this.shakeAt = ms;
      const want = t >= HIT ? 1 : 0;
      const step = Math.min(1, (ms - (this.prev || ms)) / 70);
      this.idea = want > this.idea ? Math.min(1, this.idea + step) : Math.max(0, this.idea - step);
      this.prev = ms;
      this.lastT = t;
      this.scene(t);
      return;
    }
    // Hareketi azalt: duruşlar arasında zamanla yumuşak solma
    let near = 0;
    STILLS.forEach((s, i) => (near = Math.abs(s - t) < Math.abs(STILLS[near] - t) ? i : near));
    const st = this.still;
    const k = ramp(ms - st.at, 0, 700);
    if (near !== st.to && k >= 1) this.still = { from: st.to, to: near, at: ms };
    const f = ramp(ms - this.still.at, 0, 700);
    const draw = (i: number) => {
      this.idea = STILLS[i] >= HIT ? 1 : 0;
      this.time = 4;
      this.scene(STILLS[i]);
    };
    if (f >= 1) return draw(this.still.to);
    this.target();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    draw(this.still.to);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    draw(this.still.from);
    const p = this.use('copy');
    this.bind(p, 'uTex', { id: this.fboTex!, w: 1, h: 1, rect: [0, 0, 1, 1] }, 0);
    gl.uniform1f(p.u('uAlpha'), f);
    this.fill();
  }
  private prev = 0;

  /** Hareketi azalt açıkken solma sürüyor mu? */
  get fading() {
    return this.opt.reduced && (this.now - this.still.at < 800 || this.now - this.born < 1700);
  }

  /** O anki duruşta kendi kendine canlı kalan bir şey var mı? (ışık, toz) */
  alive(t: number) {
    if (this.opt.reduced) return this.fading;
    return t > 4.4 || (t > 1.25 && t < 3.3) || this.now - this.shakeAt < 900 || this.now - this.born < 2200;
  }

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

  private use(name: string) {
    const p = this.p[name];
    this.gl.useProgram(p.id);
    this.gl.uniform2f(p.u('uRes'), this.W, this.H);
    this.gl.uniform1f(p.u('uTime'), this.time);
    return p;
  }
  private bind(p: Program, name: string, t: Tex, unit: number) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t.id);
    gl.uniform1i(p.u(name), unit);
  }
  private fill() {
    this.gl.bindVertexArray(this.vao);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }
  /** Küçük parçalar için çizimi kendi kutusuyla sınırlar. */
  private box(cx: number, cy: number, w: number, h: number, draw: () => void) {
    const { gl } = this;
    if (gl.isEnabled(gl.SCISSOR_TEST)) return draw();
    const x0 = clamp(Math.floor(cx - w / 2), 0, this.W);
    const x1 = clamp(Math.ceil(cx + w / 2), 0, this.W);
    const y0 = clamp(Math.floor(this.H - cy - h / 2), 0, this.H);
    const y1 = clamp(Math.ceil(this.H - cy + h / 2), 0, this.H);
    if (x1 <= x0 || y1 <= y0) return;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, y0, x1 - x0, y1 - y0);
    draw();
    gl.disable(gl.SCISSOR_TEST);
  }

  private plane(p: Program, tex: TexName, depth: TexName | null, o: { fx: number; fy: number; ax: number; ay: number; h: number; dolly?: number; d0?: number; shift?: number }) {
    const { gl } = this;
    const t = this.tex[tex];
    this.bind(p, 'uTex', t, 0);
    if (depth) this.bind(p, 'uDepth', this.tex[depth], 1);
    this.bind(p, 'uDabs', this.tex.dabs, 2);
    gl.uniform4fv(p.u('uRect'), t.rect);
    gl.uniform2f(p.u('uTexPx'), t.w / t.rect[2], t.h / t.rect[3]);
    gl.uniform2f(p.u('uFocus'), o.fx, o.fy);
    gl.uniform2f(p.u('uAnchor'), o.ax, o.ay);
    gl.uniform2f(p.u('uSize'), o.h * ASPECT, o.h);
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

    if (t < SWAP) this.earth(t);
    else if (t < HOLE) this.newton(t);
    else if (t < ROOM_FULL) this.workshop(t);
    if (t > 1.25 && t < 3.3) this.clouds(t);
    if (t >= HIT && t < 5.15) this.flyingApple(t);
    if (t > 4.3 && t < 6.6) this.hole(t);
    if (t >= ROOM) this.room(t);
    if (t > PRISM) this.beams(t);
    this.motes(t);
    const p = this.use('vignette');
    gl.uniform1f(p.u('uK'), t < 1 ? 0.12 : 0.3);
    this.fill();
  }

  private earth(t: number) {
    const { gl, W, H, tall } = this;
    const turn = W < H;
    const unit = turn ? W : H;
    const z0 = T.earthZ(t);
    // dikey ekranda küre dardır; aynı yakınlığa varmak için biraz daha hızlı büyür
    const z = tall ? Math.pow(z0, 1.19) : z0;
    const zf = 1.002 * (1 + (z - 1) * 1.2); // çerçeve tablodan önde durur
    const ow = (W - 2 * (turn ? 0.0834 : 0.084) * unit) * zf;
    const oh = (H - 2 * (turn ? 0.084 : 0.0834) * unit) * zf;
    const cx = W / 2;
    const cy = H / 2;
    const glow = this.opt.reduced ? 1 : ramp(this.now - this.born, 0, 1600);

    const p = this.use('earth');
    const h = (tall ? 1.05 * W : Math.min(0.99 * H, 0.86 * W)) * z * (1 + 0.1 * ramp(t, 0.6, 2.1));
    this.plane(p, 'earth', null, { fx: T.earthX(t), fy: T.earthY(t), ax: cx, ay: cy, h });
    const skyH = tall ? oh * 1.12 * (1 - 0.12 * ramp(t, 0.3, 1.8)) : h;
    gl.uniform2f(p.u('uSkyFocus'), tall ? 0.862 : T.earthX(t), tall ? 0.46 : T.earthY(t));
    gl.uniform2f(p.u('uSkySize'), skyH * ASPECT, skyH);
    gl.uniform4f(p.u('uClip'), cx - ow / 2 - 2, cy - oh / 2 - 2, cx + ow / 2 + 2, cy + oh / 2 + 2);
    gl.uniform1f(p.u('uFrame'), 1 - ramp(t, 0.6, 1.1));
    gl.uniform1f(p.u('uHaze'), T.haze(t));
    gl.uniform1f(p.u('uAlpha'), glow);
    this.fill();

    if (ow < W * 1.01 || oh < H * 1.01) {
      const f = this.use('frame');
      this.bind(f, 'uTex', this.tex.frame, 0);
      gl.uniform2f(f.u('uHalf'), W / 2, H / 2);
      gl.uniform1f(f.u('uUnit'), unit);
      gl.uniform1f(f.u('uZoom'), zf);
      gl.uniform1f(f.u('uTurn'), turn ? 1 : 0);
      gl.uniform1f(f.u('uSweep'), T.sweep(t));
      gl.uniform1f(f.u('uGlow'), glow);
      this.fill();
    }
  }

  private clouds(t: number) {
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
  }

  // ---------------------------------------------------------------- Newton

  private newtonCam(t: number) {
    const { W, H, tall } = this;
    const k = this.opt.reduced ? 1e9 : (this.now - this.shakeAt) / 1000;
    const amp = k < 0.9 ? Math.exp(-k * 7.5) * H * 0.0125 : 0;
    const h = (tall ? H * T.newtonZTall(t) : this.cover * T.newtonZ(t)) * (1 + amp / H);
    const dolly = T.newtonDolly(t);
    // dikey ekranda manzara gökyüzüne ve toprağa doğru uzar, orada kenar tutulmaz
    const c = tall ? { x: T.newtonXTall(t), y: T.newtonYTall(t) } : this.hold(T.newtonX(t), T.newtonY(t), h, dolly, 0.6);
    const ax = W / 2 + Math.sin(k * 61) * amp * 0.65;
    const ay = H / 2 + Math.cos(k * 53) * amp;
    return { fx: c.x, fy: c.y, ax, ay, h, dolly, d0: 0.6, shift: 1, at: (x: number, y: number): Pt => ({ x: ax + (x - c.x) * h * ASPECT, y: ay + (y - c.y) * h }) };
  }

  private newton(t: number) {
    const { gl } = this;
    const cam = this.newtonCam(t);
    const p = this.use('newton');
    this.plane(p, 'newton', 'newtonDepth', cam);
    this.bind(p, 'uIdeaTex', this.tex.idea, 3);
    gl.uniform4fv(p.u('uIdeaRect'), IDEA_RECT);
    gl.uniform1f(p.u('uIdea'), this.idea);
    gl.uniform1f(p.u('uDim'), ramp(t, 4.35, 4.86));
    gl.uniform1f(p.u('uTall'), this.tall ? 1 : 0);
    this.fill();

    if (t < HIT) {
      const f = T.fall(t);
      // kopmadan önce sapında titrer, sonra hızlanarak düşer
      const wob = ramp(t, 3.2, 3.5) * (1 - range(f, 0, 0.1));
      const at = cam.at(FRUIT[0] + Math.sin(t * 46) * 0.0006 * wob, lerp(FRUIT[1], FRUIT[2], f * f));
      this.apple(at, FRUIT_SIZE * cam.h, Math.sin(t * 46) * 0.1 * wob + f * f * 0.1, 0, 0, 1);
    }
  }

  private apple(at: Pt, px: number, rot: number, light: number, gloom: number, alpha: number) {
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
    this.box(at.x, at.y, px * 1.45, px * 1.45, () => this.fill());
  }

  /** Elma sekip kameraya gelir; parlak noktası ekranın ortasına, yani deliğin yerine oturur. */
  private flyingApple(t: number) {
    const { W, H, tall } = this;
    const from = this.newtonCam(t).at(FRUIT[0], FRUIT[2]);
    const start = FRUIT_SIZE * this.newtonCam(HIT).h;
    const unit = tall ? W * 1.5 : H;
    const px = T.appleSize(t) * lerp(start / 0.042, unit, ramp(t, HIT, 4.45));
    const e = ramp(t, HIT, 4.72);
    const hop = Math.sin(Math.PI * range(t, HIT, 4.6)) * H * (tall ? 0.09 : 0.13);
    const rot = T.appleRot(t);
    const w = ramp(t, 4.25, 4.78);
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const ox = (HILITE[0] * c - HILITE[1] * s) * px * w;
    const oy = (HILITE[0] * s + HILITE[1] * c) * px * w;
    const at = { x: lerp(from.x, W * 0.5, e) + hop * 0.35 - ox, y: lerp(from.y, H * 0.5, e) - hop - oy };
    this.apple(at, px, rot, ramp(t, HIT, 4.4), ramp(t, 4.5, 5.0), 1 - ramp(t, 4.9, 5.06));
  }

  /** Elmanın parlak noktası ile kepenkteki delik aynı ışıktır. */
  private hole(t: number) {
    const { gl, H } = this;
    const cam = this.shopCam(t);
    const at = t < HOLE ? { x: this.W / 2, y: H / 2 } : cam.at(LIGHT_A[0], LIGHT_A[1], LIGHT_A[2]);
    const px = T.appleSize(t) * (this.tall ? this.W * 1.5 : H);
    const j = ramp(t, 4.7, 5.0);
    const p = this.use('glow');
    gl.uniform2f(p.u('uAt'), at.x, at.y);
    gl.uniform2f(p.u('uCore'), lerp(px * 0.034, cam.h * 0.0074, j), lerp(px * 0.037, cam.h * 0.0185, j));
    gl.uniform1f(p.u('uPow'), ramp(t, 4.38, 4.85) * (1 - 0.75 * ramp(t, 5.1, 6.4)));
    gl.uniform1f(p.u('uHalo'), H * lerp(0.05, 0.42, ramp(t, 4.45, 4.9)) * (1 - 0.6 * ramp(t, 5.0, 5.6)));
    gl.uniform3f(p.u('uTint'), lerp(1, 0.74, j), lerp(0.8, 0.83, j), lerp(0.72, 1, j));
    this.fill();
  }

  // ---------------------------------------------------------------- atölye

  /** Atölye kamerası. Tuvale yaklaşırken resmin perspektifi 7. resimdeki tuvale oturana kadar bükülür. */
  private shopCam(t: number) {
    const { W, H, tall } = this;
    const cover = Math.max(H, W / SHOP_ASPECT / 1.25);
    const h = cover * (tall ? T.shopZTall(t) : T.shopZ(t));
    const s = T.light(t);
    const go = ramp(t, 5.0, 5.75);
    const off = ramp(t, 7.0, 7.76);
    // ışığın ucunu biraz geriden izler
    let x = lerp(LIGHT_A[0], LIGHT_B[0], s) - (tall ? 0.034 : 0.045) * go * s ** 0.3;
    let y = lerp(LIGHT_A[1], 0.46, ramp(t, 4.95, 5.6)) + 0.15 * range(s, 0.2, 1);
    if (tall) x = lerp(x, x + 0.03, go * (1 - range(s, 0, 0.3)));
    const mx = Math.min(0.5, W / (h * SHOP_ASPECT) / 2 - 0.03);
    const my = Math.min(0.5, H / h / 2);
    x = lerp(x, Math.max(x, mx), ramp(t, 5.0, 5.6));
    y = clamp(y, my, 1 - my);
    const cc = CLOTH.reduce((a, q) => ({ x: a.x + q.x / 4, y: a.y + q.y / 4 }), { x: 0, y: 0 });
    x = lerp(x, cc.x, off);
    y = lerp(y, cc.y, off);

    const dolly = 0.08 * ramp(t, 5.0, 5.8) - 0.04 * ramp(t, 7.2, 7.65);
    const quad = CLOTH.map((q) => ({ x: W / 2 + (q.x - x) * h * SHOP_ASPECT, y: H / 2 + (q.y - y) * h }));
    const m = ramp(t, 7.36, ROOM);
    const goal = this.cloth(t);
    const to = quad.map((q, i) => ({ x: lerp(q.x, goal[i].x, m), y: lerp(q.y, goal[i].y, m) }));
    // sayılar küçük kalsın diye ekran yüksekliğine bölünmüş birimde çalışır
    const map = warp(CLOTH, to.map((q) => ({ x: q.x / H, y: q.y / H })));
    const shift = 1 - m;
    const sx = this.ptr.x * shift * 0.014;
    const sy = this.ptr.y * shift * 0.014 * ASPECT * 0.6;
    const at = (u: number, v: number, d: number): Pt => {
      const k = 1 + dolly * (d - 0.5);
      const q = project(map, x + (u - x) * k + sx * (d - 0.5), y + (v - y) * k + sy * (d - 0.5));
      return { x: q.x * H, y: q.y * H };
    };
    return { fx: x, fy: y, h, dolly, shift, map, at, quad: to };
  }

  private along(cam: ReturnType<Film['shopCam']>, s: number): Pt {
    return cam.at(lerp(LIGHT_A[0], LIGHT_B[0], s), lerp(LIGHT_A[1], LIGHT_B[1], s), lerp(LIGHT_A[2], LIGHT_B[2], s));
  }

  private workshop(t: number) {
    const { gl } = this;
    const cam = this.shopCam(t);
    const p = this.use('workshop');
    this.plane(p, 'workshop', 'workshopDepth', { fx: cam.fx, fy: cam.fy, ax: 0, ay: 0, h: cam.h, dolly: cam.dolly, d0: 0.5, shift: cam.shift });
    this.bind(p, 'uStrokes', this.tex.strokes, 3);
    const inv = invert(cam.map);
    gl.uniformMatrix3fv(p.u('uInv'), true, inv);
    const s = T.light(t);
    const a = this.along(cam, 0);
    const b = this.along(cam, 1);
    const tip = this.along(cam, s);
    const pr = cam.at(0.664, 0.7, 0.7);
    gl.uniform2f(p.u('uA'), a.x, a.y);
    gl.uniform2f(p.u('uB'), b.x, b.y);
    gl.uniform2f(p.u('uTip'), tip.x, tip.y);
    gl.uniform2f(p.u('uPrism'), pr.x, pr.y);
    STOPS.forEach((q, i) => {
      const c = this.along(cam, q);
      gl.uniform2f(p.u(`uStop[${i}]`), c.x, c.y - cam.h * 0.02);
      gl.uniform1f(p.u(`uStopOn[${i}]`), this.stopOn(t, i));
    });
    const fade = 1 - ramp(t, 7.4, 7.82);
    gl.uniform1f(p.u('uUnit'), cam.h);
    gl.uniform1f(p.u('uFront'), s);
    gl.uniform1f(p.u('uAmb'), lerp(0.36 * ramp(t, HOLE - 0.08, 5.3), DARK, 1 - fade));
    gl.uniform1f(p.u('uLit'), 1.15 * fade);
    gl.uniform1f(p.u('uBeam'), 1.05 * lerp(0.25, 1, fade));
    gl.uniform1f(p.u('uPrismOn'), ramp(t, PRISM - 0.05, PRISM + 0.12) * lerp(0.2, 1, fade));
    this.fill();
  }

  private stopOn(t: number, i: number) {
    return ramp(T.light(t), STOPS[i] - 0.015, STOPS[i] + 0.055);
  }

  // ---------------------------------------------------------------- tuval

  private roomCam(t: number) {
    const { W, H, tall } = this;
    const wide = tall ? 0.93 * W : Math.min(0.72 * W, 0.58 * H * 2.029);
    const h = (wide / (CANVAS[2] - CANVAS[0]) / ASPECT) * (tall ? Math.min(1.02, T.roomZ(t)) : T.roomZ(t));
    const fx = (CANVAS[0] + CANVAS[2]) / 2;
    const fy = (CANVAS[1] + CANVAS[3]) / 2;
    const ax = W / 2;
    const ay = H * (tall ? 0.47 : 0.485);
    const at = (x: number, y: number): Pt => ({ x: ax + (x - fx) * h * ASPECT, y: ay + (y - fy) * h });
    return { fx, fy, ax, ay, h, dolly: 0.12 * range(t, ROOM, TOTAL), d0: 0.5, shift: 0.8 * ramp(t, ROOM_FULL, 8.5), at };
  }

  /** Tuvalin 7. resme göre ekrandaki köşeleri. */
  private cloth(t: number): Pt[] {
    const { at } = this.roomCam(t);
    return [at(CANVAS[0], CANVAS[1]), at(CANVAS[2], CANVAS[1]), at(CANVAS[2], CANVAS[3]), at(CANVAS[0], CANVAS[3])];
  }

  private hit(t: number, i: number) {
    return ramp(t, HITS[i] - 0.012, HITS[i] + 0.06);
  }
  private flash(t: number, i: number) {
    return this.hit(t, i) * (1 - ramp(t, HITS[i] + 0.05, HITS[i] + 0.34));
  }
  private shine(t: number) {
    return ramp(t, HITS[5] + 0.15, TOTAL - 0.06);
  }

  private room(t: number) {
    const { gl, H } = this;
    const p = this.use('room');
    const cam = this.roomCam(t);
    this.plane(p, 'room', 'roomDepth', cam);
    this.bind(p, 'uStrokes', this.tex.strokes, 3);
    gl.uniform4fv(p.u('uCanvas'), CANVAS);
    gl.uniform1f(p.u('uTall'), cam.h < H * 1.06 ? 1 : 0);
    gl.uniform1f(p.u('uAlpha'), ramp(t, ROOM, ROOM_FULL));
    gl.uniform1f(p.u('uShine'), this.shine(t));
    // her vuruş odayı bir basamak aydınlatır
    const steps = BANDS.reduce((a, _, i) => a + this.hit(t, i), 0);
    gl.uniform1f(p.u('uAmb'), DARK + steps * 0.095 + this.shine(t) * 0.2);
    BANDS.forEach((b, i) => {
      gl.uniform3fv(p.u(`uLightC[${i}]`), b.light);
      gl.uniform3fv(p.u(`uPigA[${i}]`), b.pigment[0]);
      gl.uniform3fv(p.u(`uPigB[${i}]`), b.pigment[1]);
      gl.uniform1f(p.u(`uHit[${i}]`), this.hit(t, i));
      gl.uniform1f(p.u(`uFlash[${i}]`), this.flash(t, i));
      gl.uniform1f(p.u(`uPaint[${i}]`), range(t, HITS[i], HITS[i] + SPREAD));
    });
    this.fill();
  }

  /** Huzmelerin çıktığı yer: önce prizmanın sağ yüzü, kamera yaklaşınca ekranın solu. */
  private source(t: number): Pt {
    const { W, H, tall } = this;
    const cam = this.shopCam(Math.min(t, ROOM_FULL));
    const e = cam.at(LIGHT_E[0], LIGHT_E[1], LIGHT_E[2]);
    const k = ramp(t, 7.5, 7.88);
    return { x: lerp(e.x, -W * (tall ? 0.3 : 0.11), k), y: lerp(e.y, H * (tall ? 0.84 : 0.8), k) };
  }

  private quad(t: number): Pt[] {
    return t < ROOM ? this.shopCam(t).quad : this.cloth(t);
  }

  private beams(t: number) {
    const { gl, W, H } = this;
    const o = this.source(t);
    const q = this.quad(t);
    const x0 = (q[0].x + q[3].x) / 2;
    const x1 = (q[1].x + q[2].x) / 2;
    const y0 = (q[0].y + q[1].y) / 2;
    const y1 = (q[2].y + q[3].y) / 2;
    const box = (r: number[]) => [lerp(x0, x1, r[0]), lerp(y0, y1, r[1]), lerp(x0, x1, r[2]), lerp(y0, y1, r[3])] as const;
    const p = this.use('beam');
    this.bind(p, 'uStrokes', this.tex.strokes, 0);
    gl.uniform2f(p.u('uO'), o.x, o.y);
    gl.uniform4f(p.u('uCloth'), x0, y0, x1, y1);
    const grow = ramp(t, PRISM, 7.42);
    BANDS.forEach((b, i) => {
      const g = box(region(i, 0.2));
      const cell = box(region(i));
      // sırasını bekleyen huzmenin ucu tuvalin önünde durur
      const tx = (g[0] + g[2]) / 2 - o.x;
      const ty = (g[1] + g[3]) / 2 - o.y;
      const enter = Math.max((x0 - W * 0.012 - o.x) / tx, o.y > y1 ? (y1 + H * 0.01 - o.y) / ty : 0);
      const wait = clamp(enter, 0.06, 0.9) * grow;
      const fly = range(t, HITS[i] - FLIGHT, HITS[i]);
      const front = lerp(wait, 1, fly * fly * (1.6 - 0.6 * fly));
      if (front <= 0.004) return;
      const pow = lerp(0.85, 1.35, ramp(fly, 0, 0.4)) - 0.75 * ramp(t, HITS[i] + 0.06, HITS[i] + 0.4) + 0.55 * this.shine(t);
      gl.uniform4f(p.u('uTarget'), g[0], g[1], g[2], g[3]);
      gl.uniform4f(p.u('uCell'), cell[0], cell[1], cell[2], cell[3]);
      gl.uniform1f(p.u('uFront'), front);
      gl.uniform1f(p.u('uPow'), pow);
      gl.uniform1f(p.u('uSeed'), i * 0.37);
      gl.uniform1f(p.u('uRest'), ramp(t, HITS[i] + 0.05, HITS[i] + 0.3));
      gl.uniform3fv(p.u('uColor'), b.light);
      const l = Math.min(o.x, g[0]);
      const r = Math.max(o.x, g[2]);
      const u = Math.min(o.y, g[1]);
      const d = Math.max(o.y, g[3]);
      this.box((l + r) / 2, (u + d) / 2, r - l + 4, d - u + 4, () => this.fill());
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
    const out: Mark[] = [];
    const shop = t > 5 && t < 7.5 ? this.shopCam(t) : null;
    STOPS.forEach((s, i) => {
      const at = shop ? this.along(shop, s) : { x: 0, y: 0 };
      out.push({ x: at.x / scale, y: at.y / scale, a: shop ? k * this.stopOn(t, i) * (1 - ramp(t, 7.12, 7.4)) * ramp(at.x / this.W, this.tall ? 0.13 : 0.02, this.tall ? 0.24 : 0.12) : 0 });
    });
    const room = t > HITS[0] ? this.roomCam(t) : null;
    BANDS.forEach((_, i) => {
      const r = region(i);
      const at = room ? room.at(lerp(CANVAS[0], CANVAS[2], (r[0] + r[2]) / 2), lerp(CANVAS[1], CANVAS[3], (r[1] + r[3]) / 2)) : { x: 0, y: 0 };
      out.push({ x: at.x / scale, y: at.y / scale, a: room ? k * ramp(t, HITS[i] + 0.13, HITS[i] + 0.27) : 0 });
    });
    return out;
  }

  /** Işığın içinde yüzen tozlar. */
  private motes(t: number) {
    const inShop = ramp(t, 5.1, 5.4) * (1 - ramp(t, 7.35, 7.7));
    const inRoom = ramp(t, 7.95, 8.2);
    if (Math.max(inShop, inRoom) <= 0.001) return;
    const { gl, W, H, dust, seeds, time } = this;
    const px = H / 900;
    const fr = (x: number) => x - Math.floor(x);
    let n = 0;
    const put = (x: number, y: number, s: number, a: number, c: readonly number[]) => {
      if (x < -20 || y < -20 || x > W + 20 || y > H + 20 || a < 0.01) return;
      dust.set([x, y, Math.max(2, s), a, c[0], c[1], c[2]], n * 7);
      n++;
    };
    if (inShop > 0) {
      const cam = this.shopCam(t);
      const a = this.along(cam, 0);
      const b = this.along(cam, 1);
      const front = T.light(t);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const dx = (b.x - a.x) / len;
      const dy = (b.y - a.y) / len;
      for (let i = 0; i < DUST; i++) {
        const q = i * 5;
        const s = fr(seeds[q] + time * (0.003 + 0.006 * seeds[q + 1]));
        if (s > front) continue;
        const w = cam.h * lerp(0.006, 0.02, s);
        const y = (seeds[q + 2] * 2 - 1) * 1.9 + Math.sin(time * (0.25 + seeds[q + 3] * 0.5) + seeds[q + 4] * 40) * 0.4;
        const lit = Math.exp(-y * y * 0.8);
        const tw = 0.55 + 0.45 * Math.sin(time * (0.8 + seeds[q + 1] * 2) + i);
        const near = seeds[q + 3] ** 5;
        put(a.x + dx * len * s - dy * y * w, a.y + dy * len * s + dx * y * w, (2.2 + 3 * seeds[q + 4] + near * 7) * px, inShop * lit * tw * (0.9 - near * 0.5), [0.95, 0.96, 1]);
      }
    } else {
      const cam = this.roomCam(t);
      const o = this.source(t);
      for (let i = 0; i < DUST; i++) {
        const j = i % BANDS.length;
        const fly = range(t, HITS[j] - FLIGHT, HITS[j]);
        const q = i * 5;
        const s = 0.25 + 0.72 * fr(seeds[q] + time * (0.004 + 0.008 * seeds[q + 1]));
        if (s > fly) continue;
        const r = region(j, 0.22);
        const c = cam.at(lerp(CANVAS[0], CANVAS[2], lerp(r[0], r[2], seeds[q + 2])), lerp(CANVAS[1], CANVAS[3], lerp(r[1], r[3], seeds[q + 3])));
        const tw = 0.5 + 0.5 * Math.sin(time * (0.7 + seeds[q + 1] * 2) + i);
        const l = BANDS[j].light;
        put(lerp(o.x, c.x, s), lerp(o.y, c.y, s), (1.8 + 2.8 * seeds[q + 4]) * px, inRoom * tw * 0.5, [lerp(l[0], 1, 0.4), lerp(l[1], 1, 0.4), lerp(l[2], 1, 0.4)]);
      }
    }
    if (!n) return;
    const p = this.p.dust;
    gl.useProgram(p.id);
    gl.uniform2f(p.u('uRes'), W, H);
    gl.bindVertexArray(this.dustVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dustBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, dust.subarray(0, n * 7));
    gl.drawArrays(gl.POINTS, 0, n);
  }
}
