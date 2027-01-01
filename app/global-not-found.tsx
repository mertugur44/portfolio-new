import type { Metadata, Viewport } from 'next';
import { LOST, say } from '@/lib/content';
import { FONTS } from '@/components/fonts';
import { pathOf } from '@/lib/lang';
import './globals.css';

export const metadata: Metadata = { title: say(LOST.title, 'tr') };
export const viewport: Viewport = { themeColor: '#050404' };

/** Olmayan adres: aynı müze duvarı, ışığı kısık, çerçevenin içi boş. Adresten dil anlaşılmadığı için yazı iki dildedir. */
export default function Lost() {
  return (
    <html lang="tr" className={FONTS}>
      <body>
        <main className="lost">
          <div className="lost-frame" aria-hidden />
          <div className="lost-words">
            <section>
              <h1>{say(LOST.line, 'tr')}</h1>
              <a href={pathOf('tr')}>{say(LOST.back, 'tr')}</a>
            </section>
            <section lang="en">
              <h2>{say(LOST.line, 'en')}</h2>
              <a href={pathOf('en')}>{say(LOST.back, 'en')}</a>
            </section>
          </div>
        </main>
      </body>
    </html>
  );
}
