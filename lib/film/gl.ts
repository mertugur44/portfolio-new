import { VERT } from './shaders';

export interface Program {
  id: WebGLProgram;
  u: (name: string) => WebGLUniformLocation | null;
  /** Derleme hatasını bildirir. Sonucu sormak beklettiği için bütün programlar başlatıldıktan sonra çağrılır. */
  check: () => void;
}

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
}

export function program(gl: WebGL2RenderingContext, frag: string, vert = VERT): Program {
  const id = gl.createProgram()!;
  const v = compile(gl, gl.VERTEX_SHADER, vert);
  const f = compile(gl, gl.FRAGMENT_SHADER, frag);
  gl.attachShader(id, v);
  gl.attachShader(id, f);
  gl.linkProgram(id);
  const cache = new Map<string, WebGLUniformLocation | null>();
  return {
    id,
    check: () => {
      if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) {
        throw new Error(gl.getShaderInfoLog(f) || gl.getShaderInfoLog(v) || gl.getProgramInfoLog(id) || 'shader');
      }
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
  return { id, w: 1, h: 1, rect: [0, 0, 1, 1] };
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
