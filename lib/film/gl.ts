import { VERT } from './shaders';

export interface Program {
  id: WebGLProgram;
  u: (name: string) => WebGLUniformLocation | null;
  /** Derlemeyi başlatır; beklemez. */
  start: () => void;
  /** Derleme bitti mi? Sayfayı bekletmeden sorar; tarayıcı bunu bilmiyorsa bitti sayılır. */
  ready: () => boolean;
  /** Derleme hatasını fırlatır. Sormak sayfayı bir an bekletir; sorduysa true döner, sonraki çağrılarda false. */
  check: () => boolean;
}

const COMPLETION_STATUS = 0x91b1;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
}

export function program(gl: WebGL2RenderingContext, frag: string, vert = VERT): Program {
  const id = gl.createProgram()!;
  let v: WebGLShader | undefined;
  let f: WebGLShader | undefined;
  const start = () => {
    if (v) return;
    v = compile(gl, gl.VERTEX_SHADER, vert);
    f = compile(gl, gl.FRAGMENT_SHADER, frag);
    gl.attachShader(id, v);
    gl.attachShader(id, f);
    gl.linkProgram(id);
  };
  let ok = false;
  let good = false;
  const cache = new Map<string, WebGLUniformLocation | null>();
  return {
    id,
    start,
    ready: () => {
      if (ok) return true;
      start();
      if (gl.getExtension('KHR_parallel_shader_compile') && !gl.isContextLost() && !gl.getProgramParameter(id, COMPLETION_STATUS)) return false;
      return (ok = true);
    },
    check: () => {
      if (good) return false;
      good = true;
      if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) {
        throw new Error(gl.getShaderInfoLog(f!) || gl.getShaderInfoLog(v!) || gl.getProgramInfoLog(id) || 'shader');
      }
      return true;
    },
    u: (name) => {
      if (!cache.has(name)) cache.set(name, gl.getUniformLocation(id, name));
      return cache.get(name)!;
    },
  };
}

export interface Tex {
  id: WebGLTexture;
  w: number;
  h: number;
  /** Dokunun, resmin tamamı içindeki yeri: x, y, genişlik, yükseklik. */
  rect: [number, number, number, number];
  repeat: boolean;
  /** Asıl resim yüklendi; öncesinde minik kopyası durur. */
  full?: boolean;
}

export function blankTexture(gl: WebGL2RenderingContext, rgba: number[], repeat = false): Tex {
  const id = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, id);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba));
  const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return { id, w: 1, h: 1, rect: [0, 0, 1, 1], repeat };
}

export function upload(gl: WebGL2RenderingContext, tex: Tex, src: ImageBitmap | HTMLImageElement | HTMLCanvasElement, premultiply: boolean) {
  gl.bindTexture(gl.TEXTURE_2D, tex.id);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  tex.w = src.width;
  tex.h = src.height;
}

/** Bir seferde ekran kartına gönderilen en çok veri. */
const STRIP = 768 * 1024;

/**
 * Büyük bir resmi şerit şerit gönderir; her adımdan sonra çağıran, kareyi bekletmemek için durabilir.
 * Yeni doku ancak tamamlanınca eskisinin yerine geçer: yarım resim görünmez.
 */
export function* uploadStrips(gl: WebGL2RenderingContext, tex: Tex, src: ImageBitmap) {
  const { width: w, height: h } = src;
  const id = gl.createTexture()!;
  const wrap = tex.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.bindTexture(gl.TEXTURE_2D, id);
  gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const rows = Math.max(16, Math.floor(STRIP / (w * 4)));
  try {
    for (let y = 0; y < h; y += rows) {
      gl.bindTexture(gl.TEXTURE_2D, id);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, Math.min(rows, h - y), gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
      yield;
    }
    gl.bindTexture(gl.TEXTURE_2D, id);
    gl.generateMipmap(gl.TEXTURE_2D);
    yield;
  } catch (e) {
    gl.deleteTexture(id);
    throw e;
  }
  gl.deleteTexture(tex.id);
  tex.id = id;
  tex.w = w;
  tex.h = h;
}
