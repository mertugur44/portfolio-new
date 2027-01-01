// Paylaşım görselleri: çerçeveli Dünya tablosu, altında ad ve unvan. Çıktı: public/paylasim-tr.jpg, paylasim-en.jpg (1200x630).
// node scripts/paylasim.mjs
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { META, PLAQUE, say } from '../lib/content.ts';

const root = new URL('..', import.meta.url);
const data = async (path, type) => `url(data:${type};base64,${(await readFile(new URL(path, root))).toString('base64')})`;
const [wall, frame, earth, fell, garamond] = await Promise.all([
  data('public/film/plaster-l.webp', 'image/webp'),
  data('public/film/frame-l.webp', 'image/webp'),
  data('public/film/earth-l.webp', 'image/webp'),
  data('app/fonts/fell.woff2', 'font/woff2'),
  data('app/fonts/garamond.woff2', 'font/woff2'),
]);

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const lang of ['tr', 'en']) {
  await page.setContent(`<!doctype html><html lang="${lang}"><title>${say(META.title, lang)}</title><style>
    @font-face { font-family: Fell; src: ${fell} }
    @font-face { font-family: Garamond; src: ${garamond} }
    body { margin: 0; width: 1200px; height: 630px; position: relative; overflow: hidden; background: ${wall} center / cover }
    /* ışık tablonun üstüne düşer, duvarın kenarları loştur */
    body::after { content: ''; position: absolute; inset: 0; background: radial-gradient(ellipse 62% 78% at 50% 42%, transparent 45%, rgb(30 20 10 / .42)) }
    .tablo { position: absolute; left: 50%; top: 34px; width: 768px; height: 428px; translate: -50%; filter: drop-shadow(0 5px 5px rgb(25 15 5 / .5)) drop-shadow(0 20px 22px rgb(25 15 5 / .45)) }
    .tablo i { position: absolute; display: block }
    .dunya { inset: 6% 3.4%; background: ${earth} center / cover }
    .cerceve { inset: 0; background: ${frame} center / 100% 100% }
    .ad { position: absolute; z-index: 1; inset: 482px 0 auto; text-align: center; color: #2a1d12 }
    h1 { margin: 0; font: 400 66px/1 Fell } p { margin: 9px 0 0; font: 500 33px/1 Garamond }
  </style><div class="tablo"><i class="dunya"></i><i class="cerceve"></i></div><div class="ad"><h1>${PLAQUE.name}</h1><p>${say(PLAQUE.role, lang)}</p></div></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: new URL(`public/paylasim-${lang}.jpg`, root).pathname.replace(/^\/(\w:)/, '$1'), type: 'jpeg', quality: 88 });
}
await browser.close();
