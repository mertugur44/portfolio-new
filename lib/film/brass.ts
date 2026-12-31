/**
 * İsim plakasının pirinci, küçük levhalar için: PLAQUE gölgelendiricisinin yeni plakasıyla aynı renk, fırça izi,
 * pah, oyuk çizgi ve vida. Levha küçüktür, bir kez işlemcide boyanır; film çalışmasa da görünür.
 */

const hash = (x: number, y: number) => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/** Yatayda uzun, düşeyde ince fırça izi, -0.5..0.5. */
const streak = (x: number, y: number) => {
  const i = Math.floor(x);
  const f = x - i;
  const k = f * f * (3 - 2 * f);
  return hash(i, y) * (1 - k) + hash(i + 1, y) * k - 0.5;
};
const step = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const bell = (x: number) => Math.exp(-x * x);
/** Köşesi yuvarlak kutunun kenarına uzaklık; içeride eksi. */
const box = (x: number, y: number, w: number, h: number, r: number) => {
  const qx = Math.abs(x) - w + r;
  const qy = Math.abs(y) - h + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};

/** w, h: ekran pikseli. unit: pahın ve çizginin ölçüsünü veren plaka boyu, ekran pikseli. dpr: bir CSS pikselinin eni. lined: kenar çizgisi. */
export function paintBrass(c: HTMLCanvasElement, w: number, h: number, unit: number, dpr: number, screws: boolean, lined: boolean) {
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const image = g.createImageData(w, h);
  const out = image.data;
  const round = unit * 0.05;
  // küçük levhada da pah ve çizgi en az bir piksel kalır, yoksa bulanır
  const rim = Math.max(1.6 * dpr, unit * 0.045);
  const inset = Math.round(Math.max(3 * dpr, unit * 0.095)) + 0.5;
  const fine = Math.max(0.5, unit * 0.01);
  const head = unit * 0.058;
  const pin = unit * 0.23;
  for (let j = 0; j < h; j++) {
    const y = j + 0.5 - h / 2;
    const v = (j + 0.5) / h;
    for (let i = 0; i < w; i++) {
      const x = i + 0.5 - w / 2;
      const u = (i + 0.5) / w;
      const d = box(x, y, w / 2, h / 2, round);
      const on = 1 - step(-0.7, 0.7, d);
      const gloss = 0.46 * bell((u - 0.3 + v * 0.1) * 4.2) + 0.22 * bell((u - 0.8 + v * 0.08) * 6.5);
      const grain = streak(i / (22 * dpr) + hash(7, j) * 9, j) * 0.62 + streak(i / (7 * dpr), j + 999) * 0.38;
      let lum = 1.1 - 0.26 * v + gloss + grain * 0.13;
      // kenara çekilmiş ince oyuk ve alt dudağındaki ışık
      lum *= 1 - (lined ? 0.55 : 0) * bell(box(x, y, w / 2 - inset, h / 2 - inset, round * 0.6) / fine);
      const lip = (lined ? 0.16 : 0) * bell(box(x, y - dpr, w / 2 - inset, h / 2 - inset, round * 0.6) / fine);
      // pah: üst kenar ışığı tutar, alt kenar gölgede
      const top = step(h / 2 - rim, h / 2 - rim * 0.2, -y) - step(h / 2 - rim, h / 2 - rim * 0.2, y);
      lum *= 1 + step(-rim, -rim * 0.27, d) * top * 0.75;
      let rgb = [0.8 * lum + 0.1 * gloss + lip, 0.605 * lum + 0.09 * gloss + lip * 0.8, 0.305 * lum + 0.06 * gloss + lip * 0.48];
      if (screws) {
        const sx = Math.abs(x) - w / 2 + pin;
        const rs = Math.hypot(sx, y);
        const disc = 1 - step(head - 0.6, head + 0.6, rs);
        const dip = 1 - 0.6 * (1 - disc) * bell(Math.max(Math.hypot(sx, y - unit * 0.014) - head, 0) / (unit * 0.026));
        const cut = 0.57 * (x < 0 ? sx : -sx) + 0.82 * y;
        const tone = (1 - (y / head) * 0.45) * (1 - 0.8 * (1 - step(unit * 0.007, unit * 0.007 + 1, Math.abs(cut))));
        rgb = [0.82, 0.63, 0.33].map((k, n) => rgb[n] * dip * (1 - disc) + k * tone * disc);
      }
      // parlayan yer sarıya kaymadan, kendi renginde açılır; plaka kararınca da pirinç kalır
      const most = Math.max(...rgb);
      if (most > 1) rgb = rgb.map((k) => k / most + (most - 1) * 0.34);
      const o = (j * w + i) * 4;
      out[o] = rgb[0] * 255;
      out[o + 1] = rgb[1] * 255;
      out[o + 2] = rgb[2] * 255;
      out[o + 3] = on * 255;
    }
  }
  g.putImageData(image, 0, 0);
}
