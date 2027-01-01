import { expect, test } from '@playwright/test';
import { LANGS, LOST, META, say } from '../lib/content';
import { pathOf } from '../lib/lang';
import { LIVE } from '../lib/site';

// Ekran boyuna bağlı olmayan denetimler: bir kez çalışması yeter.
test.skip(({ isMobile }) => isMobile);

for (const lang of LANGS) {
  test(`${lang.toUpperCase()}: arama ve paylaşım bilgileri`, async ({ page, request }) => {
    await page.goto(pathOf(lang), { waitUntil: 'commit' });
    const meta = (name: string) => page.locator(`meta[name="${name}"], meta[property="${name}"]`).getAttribute('content');
    expect(await meta('description')).toBe(say(META.description, lang));
    expect(await meta('og:title')).toBe(say(META.title, lang));
    expect(await meta('twitter:card')).toBe('summary_large_image');
    // alan adı yazılana kadar arama motorlarına kapalı
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(LIVE ? 0 : 1);
    for (const l of LANGS) await expect(page.locator(`link[rel="alternate"][hreflang="${l}"]`)).toHaveCount(1);
    const image = await request.get(new URL((await meta('og:image'))!).pathname);
    expect(image.headers()['content-type']).toBe('image/jpeg');
    expect((await image.body()).length).toBeLessThan(600_000);
  });
}

test('olmayan adres 404 verir ve girişe döndürür', async ({ page }) => {
  const res = await page.goto('/boyle-bir-sayfa-yok');
  expect(res?.status()).toBe(404);
  for (const l of LANGS) await expect(page.getByRole('link', { name: say(LOST.back, l) })).toHaveAttribute('href', pathOf(l));
});

test('robots ve sitemap', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toMatch(/Sitemap: https?:\/\/\S+\/sitemap\.xml/);
  expect(robots).toMatch(LIVE ? /User-Agent: \*\nAllow: \/\n/ : /User-Agent: \*\nDisallow: \/\n/);
  const map = await (await request.get('/sitemap.xml')).text();
  expect(map.match(/<loc>/g)).toHaveLength(LANGS.length);
});
