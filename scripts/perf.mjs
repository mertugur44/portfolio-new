// Gerçek tekerlek olaylarıyla baştan sona (ve geri) kaydırıp kare sürelerini ölçer.
// Tarayıcı arka planda çalışır, pencere açmaz.
// node scripts/perf.mjs <adres> <genişlikxyükseklik> [dpr]
import { chromium } from 'playwright-core';
const [url, size, dpr = '1'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: +dpr })).newPage();
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
const start = await page.evaluate(() => {
  window.__f = [];
  window.__long = [];
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] });
  let last = performance.now();
  const loop = (n) => { window.__f.push([n - last, scrollY]); last = n; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  const c = document.querySelector('canvas');
  return { px: `${c.width}x${c.height}`, gpu: (() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL); })() };
});
await page.mouse.move(width / 2, height / 2);
const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const step = max / 170;
for (const dir of [1, -1]) for (let i = 0; i < 176; i++) { await page.mouse.wheel(0, dir * step); await page.waitForTimeout(45); }
const r = await page.evaluate(() => {
  const all = window.__f.slice(5);
  const f = all.map((x) => x[0]).sort((a, b) => a - b);
  const q = (p) => +f[Math.floor(f.length * p)].toFixed(1);
  const c = document.querySelector('canvas');
  return { kare: f.length, ortFps: +(1000 / (f.reduce((a, b) => a + b, 0) / f.length)).toFixed(1), p50: q(0.5), p95: q(0.95), p99: q(0.99), enUzun: q(0.9999), over33ms: f.filter((x) => x > 33).length,
    nerede: all.filter((x) => x[0] > 33).map((x) => +((x[1] / (document.documentElement.scrollHeight - innerHeight)) * 14.6).toFixed(1)), uzunGorev: window.__long, sonCozunurluk: `${c.width}x${c.height}`, sonKonum: scrollY };
});
console.log(size, JSON.stringify({ ...start, ...r }, null, 0));
await browser.close();
