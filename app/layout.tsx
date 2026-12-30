import type { Metadata, Viewport } from 'next';
import { Libre_Caslon_Text } from 'next/font/google';
import type { ReactNode } from 'react';
import { EARLY } from '@/lib/film/assets';
import './globals.css';

const caslon = Libre_Caslon_Text({ weight: '400', subsets: ['latin', 'latin-ext'], variable: '--font-caslon' });

export const metadata: Metadata = {
  title: 'Mert Uğur',
  description: 'Mert Uğur, yazılım mühendisi. Kişisel portfolyo.',
};

export const viewport: Viewport = {
  themeColor: '#050404',
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr" className={caslon.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: EARLY }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
