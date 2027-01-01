# Mert Uğur, portfolyo

[Türkçe](#türkçe) | [English](#english)

| | |
| --- | --- |
| ![Giriş: müze duvarında Dünya tablosu](docs/giris.jpg) | ![Newton elma ağacının altında](docs/newton.jpg) |
| ![Işık prizmada renklerine ayrılıyor](docs/prizma.jpg) | ![Tuvaldeki projeler](docs/projeler.jpg) |
| ![Gezegenlerin yanında yetenekler](docs/yetenekler.jpg) | ![Kapanış: örtülü tablo ve iletişim bağlantıları](docs/kapanis.jpg) |

## Türkçe

Kaydırdıkça ilerleyen bir film gibi kurulmuş kişisel portfolyo sitesi. Müze duvarındaki bir tablodan başlar; Newton'un elması, prizmadan geçen ışık, tuvaldeki projeler, gezegenlerin arasındaki yetenekler ve sertifikalardan geçip yeniden aynı duvarda biter. Türkçe ve İngilizcedir.

- **Arayüz:** Next.js, React, TypeScript, Tailwind CSS
- **Film:** doğrudan WebGL2 ve GLSL gölgelendiriciler, üç boyut kütüphanesi yok
- **Kontrol:** Playwright, oxlint, GitHub Actions
- WebGL2 olmayan tarayıcıda durağan resimli bir sayfa açılır; sistemde "hareketi azalt" seçiliyse sahneler yumuşakça birbirine solar.

### Çalıştırma

Node.js 24 ya da üstüyle:

```bash
npm install
npm run dev
```

Testler derlenmiş siteyi ve bilgisayarda kurulu Chrome'u kullanır:

```bash
npm run typecheck
npm run lint
npm run build
npm test
```

Yazılar `lib/content.ts`, site adresi `lib/site.ts` dosyasındadır. Filmin kodu `lib/film`, sahne zamanları `lib/film/timeline.ts` içindedir.

Yazı tipleri: IM Fell English ve EB Garamond, SIL Open Font License ile (`app/fonts`).

## English

A personal portfolio built like a film that moves as you scroll. It starts with a painting on a museum wall, passes through Newton's apple, light split by a prism, projects on a canvas, skills among the planets and certificates, then ends back at the same wall. Available in Turkish and English.

- **Interface:** Next.js, React, TypeScript, Tailwind CSS
- **Film:** plain WebGL2 and GLSL shaders, no 3D library
- **Checks:** Playwright, oxlint, GitHub Actions
- Browsers without WebGL2 get a page of still images; with "reduce motion" turned on, scenes fade into one another instead of moving.

### Running it

With Node.js 24 or later:

```bash
npm install
npm run dev
```

The tests use the built site and the Chrome installed on your computer:

```bash
npm run typecheck
npm run lint
npm run build
npm test
```

Texts live in `lib/content.ts`, the site address in `lib/site.ts`. The film's code is in `lib/film`, its scene timings in `lib/film/timeline.ts`.

Fonts: IM Fell English and EB Garamond, under the SIL Open Font License (`app/fonts`).
