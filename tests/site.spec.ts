import { expect, test as base, type CDPSession, type Page } from '@playwright/test';
import { LANGS, META, PLAQUE, PROJECTS, say, SECTIONS, SKILLS, STATIONS, UI, type Lang, type Section } from '../lib/content';
import { pathOf } from '../lib/lang';

// Sahne süresi ya da sayfa boyu burada hiç geçmez: testler menünün gösterdiği bölüme ve ekrandaki yazıya bakar.

/** Bağlantılar bilerek elle yazılıdır: content.ts'te yanlışlıkla değişen adres burada yakalanır. */
const LINKS = [
  'https://github.com/mertugur44/venue-review-platform',
  'https://kriptotufan.com',
  'https://github.com/mertugur44/insurance-operations-reporting-system',
  'https://github.com/mertugur44/financial-news-nlp-classification',
  'https://github.com/mertugur44/dietcok-aspnet-core-calorie-tracker',
];
const CONTACTS = [/^https:\/\/www\.linkedin\.com\/in\/mertugur4416\/?$/, /^https:\/\/github\.com\/mertugur44\/?$/, /^mailto:[^@\s]+@[^@\s]+$/];

/** Her testte sayfa hatası, konsol hatası ve inmeyen dosya aranır. */
const test = base.extend<{ clean: void }>({
  clean: [
    async ({ page }, use) => {
      const bad: string[] = [];
      page.on('pageerror', (e) => bad.push(`sayfa: ${e.message}`));
      page.on('console', (m) => m.type() === 'error' && bad.push(`konsol: ${m.text()}`));
      page.on('response', (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
      await use();
      expect(bad).toEqual([]);
    },
    { auto: true },
  ],
});

const menu = (page: Page, lang: Lang) => page.getByRole('button', { name: say(UI.menu, lang), exact: true });
const rows = (page: Page) => page.locator('#bolumler button');

async function enter(page: Page, lang: Lang) {
  await page.goto(pathOf(lang));
  // düğmeler ilk kare çizilince açılır
  await expect(page.locator('.bar[data-on]')).toBeAttached();
}

async function go(page: Page, lang: Lang, to: Section) {
  const row = rows(page).nth(SECTIONS.findIndex((s) => s.id === to));
  await menu(page, lang).click();
  await expect(row).toBeVisible();
  await row.click();
  await expect(row).toHaveAttribute('aria-current', 'true');
}

/** Ekranda gerçekten görünen yazı: saydam değil ve ekranın içinde. */
const shown = (page: Page, text: string) =>
  expect
    .poll(
      () =>
        page.evaluate((want) => {
          const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            const el = n.parentElement!;
            const box = el.closest('h1, h2, p, a, li');
            if (!box?.textContent?.includes(want) || el.closest('.sr-only')) continue;
            let a = 1;
            for (let e: Element | null = el; e; e = e.parentElement) a *= +getComputedStyle(e).opacity;
            const r = box.getBoundingClientRect();
            if (a > 0.5 && r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth) return true;
          }
          return false;
        }, text),
      { message: `"${text}" ekranda görünmeli` },
    )
    .toBe(true);

/** Kapanıştaki üç logo da görünür. */
const lit = (page: Page) =>
  expect.poll(() => page.locator('nav.contact a').evaluateAll((all) => all.filter((a) => +getComputedStyle(a).opacity > 0.9).length)).toBe(CONTACTS.length);

/** Bölüm değiştikçe adını yazar; aradan hızlı geçilen bölüm de kaçmaz. */
const follow = (page: Page) =>
  page.evaluate(() => {
    const seen: number[] = [];
    (window as unknown as { seen: number[] }).seen = seen;
    const list = document.getElementById('bolumler')!;
    new MutationObserver(() => {
      const at = [...list.querySelectorAll('button')].findIndex((b) => b.hasAttribute('aria-current'));
      if (at >= 0 && at !== seen.at(-1)) seen.push(at);
    }).observe(list, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  });
const followed = (page: Page) => page.evaluate(() => (window as unknown as { seen: number[] }).seen.splice(0));

/** Parmağı ekranda bir yükseklikten öbürüne sürer. */
async function swipe(cdp: CDPSession, x: number, from: number, to: number) {
  const STEPS = 6;
  const at = (i: number) => [{ x, y: from + ((to - from) * i) / STEPS }];
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', i?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: i === undefined ? [] : at(i) });
  // yanıtları sırayla beklemek her adımda bir kare harcar
  await Promise.all([send('touchStart', 0), ...Array.from({ length: STEPS }, (_, i) => send('touchMove', i + 1)), send('touchEnd')]);
}

/** Sayfayı ziyaretçi gibi, birer ekranlık adımlarla bir uçtan öbürüne kaydırır: masaüstünde tekerlek, telefonda parmak. */
async function ride(page: Page, dir: 1 | -1, touch: boolean) {
  const { width, height } = page.viewportSize()!;
  const cdp = await page.context().newCDPSession(page);
  const left = () => page.evaluate((d) => (d > 0 ? document.documentElement.scrollHeight - innerHeight - scrollY : scrollY), dir);
  await page.mouse.move(width / 2, height / 2);
  for (let i = 0; i < 200 && (await left()) > 1; i++) {
    if (touch) await swipe(cdp, width / 2, height * (0.5 + 0.45 * dir), height * (0.5 - 0.45 * dir));
    else await page.mouse.wheel(0, dir * height);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  }
  expect(await left()).toBeLessThanOrEqual(1);
}

/** Ekran kartı olmayan eski bir tarayıcı gibi davranır. */
const withoutWebGL = (page: Page) =>
  page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, id: string, ...rest: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string, ...rest: unknown[]) {
      return id.startsWith('webgl') ? null : get.call(this, id, ...rest);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });

for (const lang of LANGS) {
  test.describe(lang.toUpperCase(), () => {
    test('açılır: başlık, dil, film', async ({ page }) => {
      await enter(page, lang);
      await expect(page).toHaveTitle(say(META.title, lang));
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('h1')).toHaveText(PLAQUE.name);
      await expect(page.getByRole('img', { name: say(UI.film, lang) })).toBeVisible();
      // yatay taşma yok
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });

    test('film sona kadar ileri, başa kadar geri kayar', async ({ page, hasTouch }) => {
      await enter(page, lang);
      await follow(page);
      const order = SECTIONS.map((_, i) => i);
      const last = rows(page).last();

      await ride(page, 1, hasTouch);
      await expect(last).toHaveAttribute('aria-current', 'true');
      expect(await followed(page)).toEqual(order);

      await ride(page, -1, hasTouch);
      await expect(page.locator('#bolumler [aria-current]')).toHaveCount(0);
      expect(await followed(page)).toEqual(order.toReversed().slice(1));
    });

    test('menü her bölüme götürür', async ({ page }) => {
      await enter(page, lang);
      await go(page, lang, 'projeler');
      await shown(page, say(PROJECTS[0].name, lang));
      await go(page, lang, 'yetenekler');
      await shown(page, say(SKILLS[0].field, lang));
      await go(page, lang, 'iletisim');
      await lit(page);
      await go(page, lang, 'deneyim');
      await shown(page, say(STATIONS[0].place, lang));
    });

    test('proje ve iletişim bağlantıları doğru', async ({ page }) => {
      await enter(page, lang);
      const projects = page.locator('.project h2 a');
      expect(await projects.evaluateAll((all) => all.map((a) => a.getAttribute('href')))).toEqual(LINKS);
      const contacts = page.locator('nav.contact a');
      await expect(contacts).toHaveCount(CONTACTS.length);
      for (const [i, want] of CONTACTS.entries()) await expect(contacts.nth(i)).toHaveAttribute('href', want);
      for (const a of [...(await projects.all()), ...(await contacts.all()).slice(0, 2)]) {
        await expect(a).toHaveAttribute('target', '_blank');
        await expect(a).toHaveAttribute('rel', /noopener/);
      }
      // kapanışta logoların üstünde başka bir şey yok, tıklama onlara gider
      await go(page, lang, 'iletisim');
      for (const a of await contacts.all()) await a.click({ trial: true });
    });

    test('hareketi azalt açıkken çalışır', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await enter(page, lang);
      await go(page, lang, 'projeler');
      await shown(page, say(PROJECTS[0].name, lang));
      await go(page, lang, 'iletisim');
      await lit(page);
    });

    test('WebGL yokken durağan sayfa çalışır', async ({ page }) => {
      await withoutWebGL(page);
      await enter(page, lang);
      await expect(page.locator('canvas')).toHaveCount(0);
      await shown(page, PLAQUE.name);
      await go(page, lang, 'projeler');
      await shown(page, say(PROJECTS[0].name, lang));
      await go(page, lang, 'iletisim');
      for (const a of await page.locator('nav.contact a').all()) await a.click({ trial: true });
    });
  });
}

test('dil düğmesi sahneyi bozmadan dili değiştirir ve seçim hatırlanır', async ({ page }) => {
  await enter(page, 'tr');
  await go(page, 'tr', 'deneyim');
  const at = await page.evaluate(() => scrollY);
  await page.getByRole('button', { name: say(UI.languages, 'en') }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page).toHaveTitle(say(META.title, 'en'));
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(menu(page, 'en')).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(at);

  await page.goto('/');
  await expect(page).toHaveURL(/\/en$/);
  await page.getByRole('button', { name: say(UI.languages, 'tr') }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
});
