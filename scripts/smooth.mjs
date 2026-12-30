// İlk ziyareti (önbellek boş) tarayıcıda oynatır, her kareyi ölçer ve takılan yerleri nedeniyle yazar.
// Tarayıcı arka planda çalışır, pencere açmaz.
// node scripts/smooth.mjs <adres> <2560x1230> <tekerlek|dokunmatik|hizli> [--hemen] [--cpu=4] [--gpu=12] [--yavasag] [--dok=dosya.json]
//   --hemen: görseller inmeden kaydırmaya başlar. --cpu: işlemciyi yavaşlatır. --gpu: her çizimi N kez yaptırır, zayıf ekran kartı gibi. --yazilim: ekran kartı hiç yokmuş gibi, işlemciyle çizer.
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { clockPoints, screens } from '../lib/film/clock.ts';
import { track } from '../lib/film/math.ts';

const [url, size, mode] = process.argv.slice(2);
const flag = (n) => process.argv.find((a) => a.startsWith(`--${n}`))?.split('=')[1] ?? (process.argv.includes(`--${n}`) ? '1' : undefined);
const [width, height] = size.split('x').map(Number);
const phone = width < 600;
const clock = track(clockPoints(height));
const SCREENS = screens(height);

const browser = await chromium.launch({ channel: 'chrome', args: flag('yazilim') ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone });
const page = await ctx.newPage();
const bad = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && bad.push(m.text()));
page.on('pageerror', (e) => bad.push(String(e)));
const cdp = await ctx.newCDPSession(page);
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
if (flag('yavasag')) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: (20e6 / 8), uploadThroughput: 1e6 });
if (flag('cpu')) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +flag('cpu') });
await page.addInitScript((gpu) => {
  const now = () => performance.now();
  const P = (window.__probe = { frames: [], cur: { js: 0, n: 0, what: {}, w: 0 }, long: [] });
  const G = WebGL2RenderingContext.prototype;
  for (const k of ['texImage2D', 'texSubImage2D', 'texStorage2D', 'generateMipmap', 'linkProgram', 'getProgramParameter', 'compileShader', 'useProgram', 'drawArrays', 'getUniformLocation', 'bufferSubData', 'bufferData']) {
    const f = G[k];
    if (!f) continue;
    const again = k === 'drawArrays' && gpu > 1 ? gpu - 1 : 0;
    G[k] = function (...a) {
      const s = now();
      // fazladan çizimler ekrana karışmaz, yalnız kartı yorar
      if (again) this.blendFunc(this.ZERO, this.ONE);
      for (let i = 0; i < again; i++) f.apply(this, a);
      if (again) this.blendFunc(this.ONE, this.ONE_MINUS_SRC_ALPHA);
      const r = f.apply(this, a);
      const d = now() - s;
      if (d > 0.3) P.cur.what[k] = +((P.cur.what[k] ?? 0) + d).toFixed(1);
      if (k === 'texImage2D' || k === 'texSubImage2D') P.cur.n++;
      return r;
    };
  }
  // karenin ilk görüş alanı, sahnenin çizildiği çözünürlüktür
  const view = G.viewport;
  G.viewport = function (x, y, w, h) { P.cur.w ||= w; return view.call(this, x, y, w, h); };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => raf((t) => { const s = now(); f(t); P.cur.js += now() - s; });
  let last = 0;
  const loop = (t) => {
    if (last) P.frames.push([+(t - last).toFixed(2), scrollY, +P.cur.js.toFixed(1), P.cur.n, P.cur.what, P.cur.w, +t.toFixed(1)]);
    P.cur = { js: 0, n: 0, what: {}, w: 0 };
    last = t;
    raf(loop);
  };
  raf(loop);
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => P.long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ entryTypes: ['longtask'] }); } catch {}
}, +(flag('gpu') ?? 1));
await page.goto(url, { waitUntil: flag('hemen') ? 'commit' : 'networkidle' });
await page.waitForSelector('canvas');
await page.waitForFunction(() => document.querySelector('canvas').width > 300 || !document.querySelector('canvas'));
await page.waitForTimeout(flag('hemen') ? 250 : 1500);
const from = await page.evaluate(() => window.__probe.frames.length);
const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
// kaydırma: her adımın piksel boyu ve arası (ms)
const HOW = { tekerlek: [100, 70], dokunmatik: [Math.round(height * 0.02), 14], hizli: [600, 16] }[mode];
const wheel = (x) => cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: width / 2, y: height / 2, deltaX: 0, deltaY: x });
let turnAt = 0;
if (!phone) await page.mouse.move(width / 2, height / 2);
for (const dir of [1, -1]) {
  const n = Math.ceil((max * 1.02) / HOW[0]);
  let next = performance.now();
  for (let i = 0; i < n; i++) {
    void wheel(dir * HOW[0]).catch(() => undefined);
    next += HOW[1];
    const wait = next - performance.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  }
  await page.waitForTimeout(700);
  if (dir > 0) turnAt = await page.evaluate(() => window.__probe.frames.length);
  if (flag('ileri')) break;
}
const r = await page.evaluate(() => ({ ...window.__probe, end: scrollY, gpu: (() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL); })() }));
await browser.close();
const fr = r.frames.slice(from);
const t = (y) => +clock((y / max) * SCREENS).toFixed(2);
const s = fr.map((f) => f[0]).sort((a, b) => a - b);
const q = (p) => +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(1);
const limit = Math.max(20, q(0.5) * 2.2);
console.log(size, mode, process.argv.slice(5).filter((a) => !a.includes('dok')).join(' '), JSON.stringify({ kare: s.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), enUzun: q(1), ustu20: s.filter((x) => x > 20).length, ustu33: s.filter((x) => x > 33).length, enlar: [...new Set(fr.map((f) => f[5]).filter(Boolean))], js99: +fr.map((f) => f[2]).sort((a, b) => a - b)[Math.floor(fr.length * 0.99)].toFixed(1), sonda: r.end }));
fr.map((f, i) => [f, i]).filter(([f]) => f[0] > limit).sort((a, b) => b[0][0] - a[0][0]).slice(0, +(flag('kac') ?? 10)).forEach(([f, i]) => {
  const p = fr[i - 1] ?? f;
  console.log(`   ${f[0]} ms  t=${t(f[1])} ${i + from < turnAt || !turnAt ? 'ileri' : 'geri'}  js ${p[2]}/${f[2]}  yükleme ${p[3]}/${f[3]}  ${JSON.stringify(p[4])} ${JSON.stringify(f[4])}`);
});
const first = r.frames.slice(0, from).filter((f) => f[0] > 33).map((f) => `${f[0]}@${f[6]}`);
console.log('   açılış', first.join(' '), '| uzun görev', r.long.map((x) => x.join(':')).join(' '), bad.length ? bad : '');
if (flag('dok')) writeFileSync(flag('dok'), JSON.stringify({ height, max, from, turnAt: turnAt - from, frames: fr }));
