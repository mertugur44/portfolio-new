// Filmi kaydırarak belirli anlarda ekran görüntüsü alır.
// node scripts/shoot.mjs <adres> <çıkış> <1440x900|2560x1230|390x844> <t,t,t | a:b:adım> [--reduced]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { clockPoints, screens } from '../lib/film/clock.ts';
import { track } from '../lib/film/math.ts';

const [url, out, size, list] = process.argv.slice(2);
const reduced = process.argv.includes('--reduced');
const [w, h] = size.split('x').map(Number);
// film saatini kaydırma payına çevirir
const clock = track(clockPoints(h));
const SCREENS = screens(h);
const shareAt = (t) => {
  let a = 0;
  let b = SCREENS;
  for (let i = 0; i < 40; i++) if (clock((a + b) / 2) < t) a = (a + b) / 2; else b = (a + b) / 2;
  return b / SCREENS;
};
const phone = w < 600;
const ts = list.includes(':')
  ? (() => {
      const [a, b, s] = list.split(':').map(Number);
      return Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => +(a + i * s).toFixed(3));
    })()
  : list.split(',').map(Number);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({
  viewport: { width: w, height: h },
  deviceScaleFactor: phone ? 2 : 1,
  isMobile: phone,
  hasTouch: phone,
  reducedMotion: reduced ? 'reduce' : 'no-preference',
});
const page = await ctx.newPage();
const bad = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && bad.push(m.text()));
page.on('pageerror', (e) => bad.push(String(e)));
page.on('response', (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(1900);
if (!(await page.$('canvas'))) bad.push('FILM AÇILMADI, yedek mod');
for (const t of ts) {
  await page.evaluate((share) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    scrollTo(0, max * share);
  }, shareAt(t));
  await page.waitForTimeout(reduced ? 1700 : 850);
  await page.screenshot({ path: `${out}/${t.toFixed(2).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 88 });
}
console.log(size, ts.length, 'kare', bad.length ? bad : 'hatasız');
await browser.close();
