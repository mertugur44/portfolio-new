import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { LANGS, META, say, type Lang } from '@/lib/content';
import { EARLY } from '@/lib/film/assets';
import { pathOf, RECALL } from '@/lib/lang';
import { LIVE, SITE } from '@/lib/site';
import { FONTS } from './fonts';
import '@/app/globals.css';

const LOCALE: Record<Lang, string> = { tr: 'tr_TR', en: 'en_US' };

export const metadataIn = (lang: Lang): Metadata => {
  const title = say(META.title, lang);
  const description = say(META.description, lang);
  // görseller scripts/paylasim.mjs ile hazırlanır
  const images = [{ url: `/paylasim-${lang}.jpg`, width: 1200, height: 630, alt: say(META.image, lang) }];
  return {
    metadataBase: new URL(SITE),
    title,
    description,
    robots: LIVE ? undefined : { index: false, follow: false },
    alternates: { canonical: pathOf(lang), languages: { ...Object.fromEntries(LANGS.map((l) => [l, pathOf(l)])), 'x-default': '/' } },
    openGraph: { type: 'website', url: pathOf(lang), siteName: 'Mert Uğur', title, description, images, locale: LOCALE[lang], alternateLocale: LANGS.filter((l) => l !== lang).map((l) => LOCALE[l]) },
    twitter: { card: 'summary_large_image', title, description, images },
  };
};

export const viewport: Viewport = {
  themeColor: '#050404',
  viewportFit: 'cover',
};

/** İki adresin (/ ve /en) ortak iskeleti; html lang daha sunucudan doğru gelsin diye her dilin kendi kök düzeni vardır. */
export default function Root({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <html lang={lang} className={FONTS}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: lang === 'tr' ? `${RECALL}else ${EARLY}` : EARLY }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
