import type { Metadata, Viewport } from 'next';
import { Libre_Caslon_Text } from 'next/font/google';
import local from 'next/font/local';
import type { ReactNode } from 'react';
import { META, say, type Lang } from '@/lib/content';
import { EARLY } from '@/lib/film/assets';
import { RECALL } from '@/lib/lang';
import '@/app/globals.css';

const caslon = Libre_Caslon_Text({ weight: '400', subsets: ['latin', 'latin-ext'], variable: '--font-caslon' });
/** Hikâye yazıları: IM Fell English'in Türkçe harfli alt kümesi (lisansı yanında). İlk kare beklemesin diye önceden istenmez. */
const fell = local({ src: '../app/fonts/fell.woff2', variable: '--font-fell', preload: false, display: 'swap' });

export const metadataIn = (lang: Lang): Metadata => ({ title: say(META.title, lang), description: say(META.description, lang) });

export const viewport: Viewport = {
  themeColor: '#050404',
  viewportFit: 'cover',
};

/** İki adresin (/ ve /en) ortak iskeleti; html lang daha sunucudan doğru gelsin diye her dilin kendi kök düzeni vardır. */
export default function Root({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <html lang={lang} className={`${caslon.variable} ${fell.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: lang === 'tr' ? `${RECALL}else ${EARLY}` : EARLY }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
