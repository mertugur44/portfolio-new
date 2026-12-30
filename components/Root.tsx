import type { Metadata, Viewport } from 'next';
import { Libre_Caslon_Text } from 'next/font/google';
import type { ReactNode } from 'react';
import { META, say, type Lang } from '@/lib/content';
import { EARLY } from '@/lib/film/assets';
import { RECALL } from '@/lib/lang';
import '@/app/globals.css';

const caslon = Libre_Caslon_Text({ weight: '400', subsets: ['latin', 'latin-ext'], variable: '--font-caslon' });

export const metadataIn = (lang: Lang): Metadata => ({ title: say(META.title, lang), description: say(META.description, lang) });

export const viewport: Viewport = {
  themeColor: '#050404',
  viewportFit: 'cover',
};

/** İki adresin (/ ve /en) ortak iskeleti; html lang daha sunucudan doğru gelsin diye her dilin kendi kök düzeni vardır. */
export default function Root({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <html lang={lang} className={caslon.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: lang === 'tr' ? `${RECALL}else ${EARLY}` : EARLY }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
