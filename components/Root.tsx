import type { Metadata, Viewport } from 'next';
import local from 'next/font/local';
import type { ReactNode } from 'react';
import { META, say, type Lang } from '@/lib/content';
import { EARLY } from '@/lib/film/assets';
import { RECALL } from '@/lib/lang';
import '@/app/globals.css';

/** Başlıklar ve hikâye yazıları: IM Fell English. Üç font da Türkçe harfli birer alt kümedir, lisansları yanlarındadır. İlk kare beklemesin diye önceden istenmez. */
const fell = local({ src: '../app/fonts/fell.woff2', variable: '--font-fell', preload: false, display: 'swap' });
/** Diğer bütün yazılar: EB Garamond, orta kalınlıkta. Küçük harfleri alçaktır; size-adjust onu verilen ölçüde göze doğru boyda gösterir. */
const garamond = local({ src: '../app/fonts/garamond.woff2', variable: '--font-garamond', display: 'swap', adjustFontFallback: false, declarations: [{ prop: 'size-adjust', value: '120%' }] });
/** Yalnız duvardaki isim etiketinin harfleri: Libre Caslon Text (plaque.ts). */
const plaque = local({ src: '../app/fonts/plaque.woff2', variable: '--font-plaque', display: 'swap', adjustFontFallback: false });

export const metadataIn = (lang: Lang): Metadata => ({ title: say(META.title, lang), description: say(META.description, lang) });

export const viewport: Viewport = {
  themeColor: '#050404',
  viewportFit: 'cover',
};

/** İki adresin (/ ve /en) ortak iskeleti; html lang daha sunucudan doğru gelsin diye her dilin kendi kök düzeni vardır. */
export default function Root({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <html lang={lang} className={`${fell.variable} ${garamond.variable} ${plaque.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: lang === 'tr' ? `${RECALL}else ${EARLY}` : EARLY }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
