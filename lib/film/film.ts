import { createTextures, loadTextures, type Textures, type TexName, type Tier } from './assets';
import { BANDS, placeBands } from './bands';
import { program, type Program, type Tex } from './gl';
import { clamp, lerp, ramp, range } from './math';
import * as S from './shaders';
import { APPLE_END, HIT, LIGHT_IN, LIGHT_OUT, ROOM_IN, STILLS, SWAP, T, TOTAL } from './timeline';

const ASPECT = 16 / 9;
const HEAD_RECT = [0.299851, 0.207011, 0.149182, 0.278439];
const LEAF_RECT = [0.334821, 0.026455, 0.104167, 0.185185];
const HILITE = [0.6838 - 0.5, 0.3844 - 0.5];
const PRISM = [[1146, 640], [1408, 617], [1428, 690], [1120, 722]].map(([x, y]) => [x / 2576, y / 1449]);
const CANVAS = [0.258, 0.246, 0.743, 0.671];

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

type View = { x: number; y: number };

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
  private bands = placeBands(BANDS);
  private spec: Float32Array;
  private W = 1;
  private H = 1;
  private cover = 1;
  private tall = false;
  private time = 0;
  private now = 0;
  private shakeAt = -1e9;
  private idea = 0;
  private lastT = 0;
  private ptr: View = { x: 0, y: 0 };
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
      sprite: program(gl, S.SPRITE),
      workshop: program(gl, S.WORKSHOP),
      light: program(gl, S.LIGHT),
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

    // Yedi rengin toplamı hafif soğuk beyaz olsun diye kanal kanal dengele
    const white = [0.96, 1.0, 1.06];
    const sum = [0, 1, 2].map((k) => BANDS.reduce((a, b) => a + b.light[k], 0));
    this.spec = new Float32Array(BANDS.flatMap((b) => b.light.map((v, k) => (v / sum[k]) * white[k])));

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
    for (const t of [0.5, 2.6, 3.4, 4.2, 5.4, 6.8, 7.5, 9, 10.3, 11.5, 12.4, 13.6]) this.scene(t);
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
    return t > 6.6 || this.now - this.shakeAt < 900 || this.now - this.born < 2200;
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
  private hold(x: number, y: number, h: number, dolly = 0, d0 = 0): View {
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
    gl.clearColor(0.02, 0.017, 0.016, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    let dim = 0.34;
    if (t < SWAP) this.earth(t);
    else if (t < APPLE_END) this.newton(t);
    if (t > 2.1 && t < 5.3) this.clouds(t);
    if (t >= HIT && t < APPLE_END) this.flyingApple(t);
    if (t >= APPLE_END && t < 10.95) this.workshop(t);
    if (t >= ROOM_IN) this.room(t);
    if (t >= LIGHT_IN && t < LIGHT_OUT) {
      this.light(t);
      dim = lerp(0.34, 0.2, ramp(t, 10.2, 10.8));
    }
    if (t >= 12.55) this.beams(t);
    this.motes(t);
    const p = this.use('vignette');
    gl.uniform1f(p.u('uK'), dim);
    this.fill();
  }

  private earth(t: number) {
    const { gl, W, H, tall } = this;
    // çerçevenin uzun kenarı; dikey ekranda çerçeve dik asılır
    const F0 = tall ? Math.min(0.95 * W * ASPECT, 0.86 * H) : Math.min(0.82 * W, 0.84 * H * ASPECT);
    const open = tall ? [0.3214, 0.7507] : [0.7507, 0.3214];
    const zPass = Math.max(W / (open[0] * F0), H / (open[1] * F0)) * 1.06;
    const zEnd = ((tall ? 2.5 : 3.7) * H) / (0.41 * F0);
    const n = T.frameNear(t);
    const z = Math.exp(n <= 1 ? n * Math.log(zPass) : Math.log(zPass) + ((n - 1) / 1.6) * Math.log(zEnd / zPass));
    const F = F0 * z;
    const cx = W / 2;
    const cy = H / 2;
    const ow = open[0] * F;
    const oh = open[1] * F;
    const glow = this.opt.reduced ? 1 : ramp(this.now - this.born, 0, 1600);

    const p = this.use('earth');
    // tablo düzken derinlik yok; içine girdikçe küre gökyüzünden önce gelir
    const pop = 1 + 0.16 * ramp(t, 1.1, 3.4);
    const h = (tall ? 0.399 : 0.4043) * F;
    this.plane(p, 'earth', null, { fx: T.earthX(t), fy: T.earthY(t), ax: cx, ay: cy, h: h * pop });
    const skyH = tall ? oh * 1.12 * (1 - 0.12 * ramp(t, 0.6, 3)) : h;
    gl.uniform2f(p.u('uSkyFocus'), tall ? 0.862 : T.earthX(t), tall ? 0.46 : T.earthY(t));
    gl.uniform2f(p.u('uSkySize'), skyH * ASPECT, skyH);
    gl.uniform4f(p.u('uClip'), cx - ow / 2 - 2, cy - oh / 2 - 2, cx + ow / 2 + 2, cy + oh / 2 + 2);
    gl.uniform1f(p.u('uFrame'), 1 - ramp(t, 1.3, 2.0));
    gl.uniform1f(p.u('uHaze'), T.haze(t));
    gl.uniform1f(p.u('uAlpha'), glow);
    this.fill();

    if (ow < W * 1.02 || oh < H * 1.02) {
      const f = this.use('frame');
      this.bind(f, 'uTex', this.tex.frame, 0);
      this.bind(f, 'uDabs', this.tex.dabs, 1);
      gl.uniform2f(f.u('uCenter'), cx, cy);
      gl.uniform2f(f.u('uSize'), F, F / ASPECT);
      gl.uniform1f(f.u('uTurn'), tall ? 1 : 0);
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

  /** Newton sahnesinin kamerası ve resim noktasını ekrana taşıyan dönüşüm. */
  private newtonCam(t: number) {
    const { W, H, tall } = this;
    const k = this.opt.reduced ? 1e9 : (this.now - this.shakeAt) / 1000;
    const amp = k < 0.9 ? Math.exp(-k * 7.5) * H * 0.0125 : 0;
    const h = this.cover * (tall ? T.newtonZTall(t) : T.newtonZ(t)) * (1 + amp / H);
    const c = this.hold(tall ? T.newtonXTall(t) : T.newtonX(t), tall ? T.newtonYTall(t) : T.newtonY(t), h, T.newtonDolly(t), 0.6);
    const ax = W / 2 + Math.sin(k * 61) * amp * 0.65;
    const ay = H / 2 + Math.cos(k * 53) * amp;
    return { fx: c.x, fy: c.y, ax, ay, h, dolly: T.newtonDolly(t), d0: 0.6, shift: 1, at: (x: number, y: number): View => ({ x: ax + (x - c.x) * h * ASPECT, y: ay + (y - c.y) * h }) };
  }

  private newton(t: number) {
    const { gl } = this;
    const cam = this.newtonCam(t);
    const p = this.use('newton');
    this.plane(p, 'newton', 'newtonDepth', cam);
    this.bind(p, 'uHead', this.tex.head, 3);
    gl.uniform4fv(p.u('uHeadRect'), HEAD_RECT);
    gl.uniform1f(p.u('uIdea'), this.idea);
    gl.uniform1f(p.u('uDim'), 0.55 * ramp(t, 6.3, 7.2));
    this.fill();

    if (t < HIT) {
      const f = T.fall(t);
      const s = f * f;
      // kopmadan önce sapında titrer
      const wob = ramp(t, 4.5, 5.1) * (1 - range(f, 0, 0.12));
      const at = cam.at(0.3862 + Math.sin(t * 34) * 0.0007 * wob, lerp(0.136, 0.2085, s));
      this.apple(at, 0.035 * cam.h * ASPECT, Math.sin(t * 34) * 0.09 * wob + s * 0.1, 0);
      const l = this.use('sprite');
      const c = cam.at(LEAF_RECT[0] + LEAF_RECT[2] / 2, LEAF_RECT[1] + LEAF_RECT[3] / 2);
      const lw = LEAF_RECT[2] * cam.h * ASPECT;
      const lh = LEAF_RECT[3] * cam.h;
      this.bind(l, 'uTex', this.tex.leaf, 0);
      gl.uniform2f(l.u('uCenter'), c.x, c.y);
      gl.uniform2f(l.u('uSize'), lw, lh);
      gl.uniform1f(l.u('uGain'), 1.06);
      this.box(c.x, c.y, lw, lh, () => this.fill());
    }
  }

  private apple(at: View, px: number, rot: number, light: number, win?: { on: number; r: number; open: number; h: number }) {
    const { gl, W, H } = this;
    const p = this.use('apple');
    const focus = win ? this.shopView(7.9, win.h) : { x: 0.5, y: 0.5 };
    // yansımanın merkezi, elmanın parlak noktasının ekrandaki yeri
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const hx = at.x + (HILITE[0] * c - HILITE[1] * s) * px;
    const hy = at.y + (HILITE[0] * s + HILITE[1] * c) * px;
    this.plane(p, 'workshop', 'workshopDepth', { fx: focus.x, fy: focus.y, ax: hx, ay: hy, h: win?.h ?? H, d0: 0.75 });
    this.bind(p, 'uApple', this.tex.apple, 3);
    this.bind(p, 'uStrokes', this.tex.strokes, 4);
    gl.uniform2f(p.u('uCenter'), at.x, at.y);
    gl.uniform1f(p.u('uPx'), px);
    gl.uniform1f(p.u('uRot'), rot);
    gl.uniform1f(p.u('uLight'), light);
    gl.uniform1f(p.u('uWin'), win?.on ?? 0);
    gl.uniform1f(p.u('uWinR'), win?.r ?? 1);
    gl.uniform1f(p.u('uBulge'), win ? 0.55 * (1 - win.open) : 0);
    gl.uniform1f(p.u('uOpen'), win?.open ?? 0);
    if (win && win.on > 0) this.box(W / 2, H / 2, W, H, () => this.fill());
    else this.box(at.x, at.y, px * 1.45, px * 1.45, () => this.fill());
  }

  private flyingApple(t: number) {
    const { W, H, tall } = this;
    const from = this.newtonCam(t).at(0.3862, 0.2085);
    const start = 0.035 * this.newtonCam(HIT).h * ASPECT;
    // ilk an tam olarak düşen elmanın boyunda, sonra ekrana göre büyür
    const unit = tall ? W * 1.45 : H;
    const px = T.appleSize(t) * lerp(start / 0.1, unit, ramp(t, HIT, 6.35));
    const e = ramp(t, HIT, 6.95);
    const hop = Math.sin(Math.PI * range(t, HIT, 6.6)) * H * (tall ? 0.1 : 0.13);
    const rot = T.appleRot(t);
    const w = ramp(t, 6.25, 7.25);
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const ox = (HILITE[0] * c - HILITE[1] * s) * px * w;
    const oy = (HILITE[0] * s + HILITE[1] * c) * px * w;
    const at = { x: lerp(from.x, W * 0.5, e) + hop * 0.35 - ox, y: lerp(from.y, H * 0.5, e) - hop - oy };
    const h = this.cover * (tall ? T.shopZTall(t) : T.shopZ(t));
    const r = (h / this.cover) * Math.hypot(W, H) * 0.5 * lerp(0.6, 2.3, ramp(t, 7.74, 7.97));
    this.apple(at, px, rot, ramp(t, HIT, 6.5), { on: ramp(t, 6.62, 7.1), r, open: ramp(t, 7.15, 7.9), h });
  }

  private shopView(t: number, h: number) {
    const x = this.tall ? T.shopXTall(t) : T.shopX(t);
    return h < this.cover * 1.001 ? { x, y: T.shopY(t) } : this.hold(x, T.shopY(t), h, T.shopDolly(t), 0.5);
  }

  private shopCam(t: number) {
    const { W, H, tall } = this;
    const h = this.cover * (tall ? T.shopZTall(t) : T.shopZ(t));
    const v = this.shopView(t, h);
    const dolly = T.shopDolly(t);
    const at = (x: number, y: number, d: number): View => {
      const k = 1 + dolly * (d - 0.75);
      return { x: W / 2 + (x - v.x) * k * h * ASPECT, y: H / 2 + (y - v.y) * k * h };
    };
    return { fx: v.x, fy: v.y, ax: W / 2, ay: H / 2, h, dolly, d0: 0.75, shift: 1, at };
  }

  private beamEnds(cam: ReturnType<Film['shopCam']>) {
    return { a: cam.at(0.891, 0.131, 0.17), b: cam.at(0.513, 0.452, 0.78) };
  }

  private workshop(t: number) {
    const { gl } = this;
    const cam = this.shopCam(t);
    const p = this.use('workshop');
    this.plane(p, 'workshop', 'workshopDepth', cam);
    this.bind(p, 'uStrokes', this.tex.strokes, 3);
    const { a, b } = this.beamEnds(cam);
    gl.uniform2f(p.u('uA'), a.x, a.y);
    gl.uniform2f(p.u('uB'), b.x, b.y);
    gl.uniform1f(p.u('uW0'), cam.h * 0.006);
    gl.uniform1f(p.u('uW1'), cam.h * 0.024);
    gl.uniform1f(p.u('uBeam'), T.beamPower(t) * ramp(t, 7.9, 8.5));
    gl.uniform1f(p.u('uDim'), 0);
    this.fill();
  }

  private lightVp(t: number): View {
    const { W, H } = this;
    const at = this.shopCam(Math.min(t, 10.9)).at(PRISM[0][0] + 0.052, 0.46, 0.8);
    const k = ramp(t, 10.1, 10.8);
    const room = this.roomCam(Math.max(t, ROOM_IN));
    const mid = room.at(0.5, 0.458);
    const j = ramp(t, 11.6, 12.4);
    return { x: lerp(lerp(at.x, W / 2, k), mid.x, j), y: lerp(lerp(at.y, H / 2, k), mid.y, j) };
  }

  private light(t: number) {
    const { gl, H } = this;
    const p = this.use('light');
    this.bind(p, 'uStrokes', this.tex.strokes, 0);
    this.bind(p, 'uDabs', this.tex.dabs, 1);
    const vp = this.lightVp(t);
    const cam = this.shopCam(Math.min(t, 10.9));
    PRISM.forEach(([x, y], i) => {
      const q = cam.at(x, y, 0.8);
      gl.uniform2f(p.u(`uQuad[${i}]`), q.x, q.y);
    });
    gl.uniform2f(p.u('uVp'), vp.x, vp.y);
    gl.uniform2f(p.u('uDir'), -0.84, 0.54);
    gl.uniform1f(p.u('uEnter'), t > 10.85 ? 9 : T.enter(t));
    gl.uniform1f(p.u('uExit'), T.exit(t));
    gl.uniform1f(p.u('uTravel'), T.travel(t) + this.time * 0.012);
    gl.uniform1f(p.u('uSplit'), T.split(t));
    gl.uniform1f(p.u('uTurn'), T.turn(t));
    gl.uniform1f(p.u('uPower'), lerp(0.9, 1.25, ramp(t, 10.0, 10.7)) * (1 - 0.45 * ramp(t, 12.4, 13)));
    gl.uniform1f(p.u('uCore'), 1 - 0.8 * ramp(t, 11.9, 12.5));
    gl.uniform3fv(p.u('uSpec'), this.spec);
    this.fill();
    void H;
  }

  private roomCam(t: number) {
    const { W, H, tall } = this;
    // dikey ekranda tuval enine sığar, oda yukarı ve aşağı karanlığa uzar
    const base = tall ? (0.86 * W) / (CANVAS[2] - CANVAS[0]) / ASPECT : this.cover;
    const h = base * lerp(T.roomZ(t), Math.min(T.roomZ(t), 1.03 + (T.roomZ(t) - 1.03) * 0.5), tall ? 1 : 0);
    const y = tall ? 0.458 : lerp(0.5, 0.465, ramp(t, 12.6, TOTAL));
    const v = tall || h < this.cover * 1.001 ? { x: 0.5, y } : this.hold(0.5, y, h);
    const ay = tall ? H * 0.5 : H / 2;
    const dolly = T.roomDolly(t);
    const at = (x: number, yy: number): View => ({ x: W / 2 + (x - v.x) * h * ASPECT, y: ay + (yy - v.y) * h });
    return { fx: v.x, fy: v.y, ax: W / 2, ay, h, dolly, d0: 0.5, shift: 0.7, at };
  }

  private hit(t: number, delay: number) {
    return ramp(t - delay, 13.3, 13.46);
  }

  private room(t: number) {
    const { gl, tall } = this;
    const p = this.use('room');
    this.plane(p, 'room', 'roomDepth', this.roomCam(t));
    this.bind(p, 'uStrokes', this.tex.strokes, 3);
    gl.uniform4fv(p.u('uCanvas'), CANVAS);
    gl.uniform1f(p.u('uTall'), tall ? 1 : 0);
    gl.uniform1f(p.u('uAmb'), Math.min(1, 0.35 + 0.45 * this.hit(t, 0) + 0.45 * (1 - ramp(t, 12.3, 13.1))));
    gl.uniform1i(p.u('uCount'), this.bands.length);
    this.bands.forEach((b, i) => {
      gl.uniform3fv(p.u(`uLightC[${i}]`), b.light);
      gl.uniform3fv(p.u(`uPigA[${i}]`), b.pigment[0]);
      gl.uniform3fv(p.u(`uPigB[${i}]`), b.pigment[1]);
      gl.uniform4fv(p.u(`uSlot[${i}]`), b.slot);
      gl.uniform2fv(p.u(`uTerr[${i}]`), b.territory);
      gl.uniform1f(p.u(`uHit[${i}]`), this.hit(t, b.delay));
      gl.uniform1f(p.u(`uPaint[${i}]`), T.paint(t - b.delay * (1 - range(t, 14, TOTAL))));
    });
    this.fill();
  }

  private beamFrom(): View {
    return this.tall ? { x: this.W * 1.3, y: -this.H * 0.06 } : { x: this.W * 1.13, y: -this.H * 0.26 };
  }

  private beams(t: number) {
    const { gl } = this;
    const cam = this.roomCam(t);
    const o = this.beamFrom();
    const p = this.use('beam');
    this.bind(p, 'uStrokes', this.tex.strokes, 0);
    gl.uniform2f(p.u('uO'), o.x, o.y);
    this.bands.forEach((b, i) => {
      const front = T.beam(t - b.delay);
      if (front <= 0) return;
      const u = (k: number) => lerp(CANVAS[0], CANVAS[2], k);
      const v = (k: number) => lerp(CANVAS[1], CANVAS[3], k);
      const a = cam.at(u(b.slot[0]), v(b.slot[1]));
      const c = cam.at(u(b.slot[2]), v(b.slot[3]));
      gl.uniform4f(p.u('uTarget'), a.x, a.y, c.x, c.y);
      gl.uniform1f(p.u('uFront'), front);
      gl.uniform1f(p.u('uPow'), 1);
      gl.uniform1f(p.u('uSeed'), i * 0.37);
      gl.uniform3fv(p.u('uColor'), b.light);
      this.fill();
    });
  }

  /** Işığın içinde yüzen tozlar. Üç sahnede üç ayrı yol izler. */
  private motes(t: number) {
    const inShop = ramp(t, 8.0, 8.5) * (1 - ramp(t, 10.1, 10.5));
    const inLight = ramp(t, 10.35, 10.7) * (1 - ramp(t, 12.3, 12.8));
    const inRoom = ramp(t, 13.1, 13.5);
    const power = Math.max(inShop, inLight, inRoom);
    if (power <= 0.001) return;
    const { gl, W, H, dust, seeds, time } = this;
    const px = H / 900;
    const fr = (x: number) => x - Math.floor(x);
    let n = 0;
    const put = (x: number, y: number, s: number, a: number, c: number[]) => {
      if (x < -20 || y < -20 || x > W + 20 || y > H + 20 || a < 0.01) return;
      dust.set([x, y, Math.max(2, s), a, c[0], c[1], c[2]], n * 7);
      n++;
    };
    if (inShop > 0) {
      const cam = this.shopCam(t);
      const { a, b } = this.beamEnds(cam);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const dx = (b.x - a.x) / len;
      const dy = (b.y - a.y) / len;
      for (let i = 0; i < DUST; i++) {
        const q = i * 5;
        const s = fr(seeds[q] + time * (0.006 + 0.012 * seeds[q + 1]));
        const w = cam.h * lerp(0.006, 0.03, s);
        const sway = Math.sin(time * (0.25 + seeds[q + 3] * 0.5) + seeds[q + 4] * 40);
        const y = (seeds[q + 2] * 2 - 1) * 1.9 + sway * 0.4;
        const lit = Math.exp(-y * y * 0.9);
        const tw = 0.55 + 0.45 * Math.sin(time * (0.8 + seeds[q + 1] * 2) + i);
        const near = seeds[q + 3] ** 5;
        put(a.x + dx * len * s - dy * y * w, a.y + dy * len * s + dx * y * w, (2.4 + 3.4 * seeds[q + 4] + near * 9) * px * (cam.h / this.cover) ** 0.8, inShop * lit * tw * (0.95 - near * 0.5) * Math.sin(Math.PI * s) ** 0.4, [0.92, 0.95, 1]);
      }
    } else if (inLight > 0) {
      const vp = this.lightVp(t);
      const tr = T.travel(t) * 0.55 + time * 0.012;
      for (let i = 0; i < DUST; i++) {
        const q = i * 5;
        const z = 1 - fr(seeds[q] + tr);
        const ang = seeds[q + 1] * 6.283 + t * 0.3;
        const r = (0.05 + 0.3 * seeds[q + 2]) / (z + 0.04);
        put(vp.x + Math.cos(ang) * r * H, vp.y + Math.sin(ang) * r * H, (1.6 + 2 * seeds[q + 3]) * px * Math.min(7, 0.8 / (z + 0.06)), inLight * ramp(1 - z, 0, 0.3) * 0.7, [1, 0.97, 0.92]);
      }
    } else {
      const cam = this.roomCam(t);
      const o = this.beamFrom();
      const b = this.bands[0];
      if (!b) return;
      for (let i = 0; i < DUST; i++) {
        const q = i * 5;
        const s = 0.18 + 0.8 * fr(seeds[q] + time * (0.004 + 0.008 * seeds[q + 1]));
        const u = lerp(b.slot[0], b.slot[2], seeds[q + 2]) + Math.sin(time * 0.3 + i) * 0.01;
        const v = lerp(b.slot[1], b.slot[3], seeds[q + 3]) + Math.cos(time * 0.24 + i * 2) * 0.012;
        const c = cam.at(lerp(CANVAS[0], CANVAS[2], u), lerp(CANVAS[1], CANVAS[3], v));
        const tw = 0.5 + 0.5 * Math.sin(time * (0.7 + seeds[q + 1] * 2) + i);
        put(lerp(o.x, c.x, s), lerp(o.y, c.y, s), (2.2 + 4.2 * seeds[q + 4] * (1.4 - s)) * px, inRoom * tw * 0.75, [1, 0.6, 0.48]);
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
