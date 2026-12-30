import type { Ref } from 'react';
import { CONTACT, type Contact } from '@/lib/content';

/** Üçü de 16 birimlik aynı kutuyu doldurur. */
const SHAPES: Record<Contact['id'], string> = {
  linkedin:
    'M0 1.15C0 .51.53 0 1.18 0h13.65C15.47 0 16 .51 16 1.15v13.7c0 .64-.53 1.15-1.17 1.15H1.18C.53 16 0 15.49 0 14.85zm4.94 12.24V6.17h-2.4v7.22zm-1.2-8.21c.84 0 1.36-.55 1.36-1.25-.02-.71-.52-1.25-1.34-1.25S2.4 3.23 2.4 3.93c0 .7.52 1.25 1.33 1.25zm4.91 8.21V9.36c0-.22.02-.43.08-.59.17-.43.57-.88 1.23-.88.87 0 1.22.66 1.22 1.63v3.87h2.4V9.25c0-2.22-1.18-3.25-2.76-3.25-1.28 0-1.85.7-2.17 1.19V6.17h-2.4c.03.68 0 7.22 0 7.22z',
  github:
    'M8 0c4.42 0 8 3.58 8 8a8.01 8.01 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27s-1.36.09-2 .27c-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A8 8 0 0 1 0 8c0-4.42 3.58-8 8-8Z',
  // levhadan oyulmuş zarf: kapağının iki çizgisi pirinç kalır
  mail: 'M1.18 0h13.65C15.47 0 16 .51 16 1.15v13.7c0 .64-.53 1.15-1.17 1.15H1.18C.53 16 0 15.49 0 14.85V1.15C0 .51.53 0 1.18 0zM2.6 4.35v.5L8 8.7l5.4-3.85v-.5a.55.55 0 0 0-.55-.55H3.15a.55.55 0 0 0-.55.55zm0 1.95v5.35c0 .3.25.55.55.55h9.7c.3 0 .55-.25.55-.55V6.3L8 10.15z',
};

/** Kapanıştaki üç bağlantı: isim plakasıyla aynı pirinçten kesilmiş logolar. */
export default function ContactLinks({ ref, onFocus, hidden }: { ref?: Ref<HTMLElement>; onFocus?: () => void; hidden?: boolean }) {
  return (
    <nav ref={ref} aria-label="İletişim" className={hidden ? 'contact pointer-events-none' : 'contact'}>
      {CONTACT.map((c) => (
        <a
          key={c.id}
          href={c.href}
          aria-label={c.name}
          onFocus={onFocus}
          className={hidden ? 'opacity-[0.001] will-change-[opacity]' : undefined}
          {...(c.href.startsWith('http') && { target: '_blank', rel: 'noopener noreferrer' })}
        >
          <svg viewBox="-1 -1 18 19" aria-hidden>
            <defs>
              <linearGradient id={`pirinc-${c.id}`} x1="0" y1="0" x2="0.25" y2="1">
                <stop offset="0" stopColor="#d9b266" />
                <stop offset="0.42" stopColor="#b98c45" />
                <stop offset="0.6" stopColor="#c79a50" />
                <stop offset="1" stopColor="#7d5a29" />
              </linearGradient>
              <filter id={`eski-${c.id}`} x="-10%" y="-10%" width="120%" height="125%" colorInterpolationFilters="sRGB">
                <feTurbulence type="fractalNoise" baseFrequency="0.16 0.3" numOctaves="3" seed="7" />
                <feColorMatrix values="0 0 0 0 .15  0 0 0 0 .1  0 0 0 0 .05  1.9 0 0 0 -0.86" />
                <feComposite in2="SourceGraphic" operator="in" result="patina" />
                <feOffset in="SourceAlpha" dy="0.26" result="alt" />
                <feComposite in="SourceAlpha" in2="alt" operator="out" result="ust" />
                <feFlood floodColor="#ffe2a4" floodOpacity="0.75" />
                <feComposite in2="ust" operator="in" result="parilti" />
                <feDropShadow in="SourceAlpha" dx="0" dy="0.7" stdDeviation="0.5" floodColor="#000" floodOpacity="0.8" result="golge" />
                <feMerge>
                  <feMergeNode in="golge" />
                  <feMergeNode in="SourceGraphic" />
                  <feMergeNode in="patina" />
                  <feMergeNode in="parilti" />
                </feMerge>
              </filter>
            </defs>
            <path d={SHAPES[c.id]} fill={`url(#pirinc-${c.id})`} fillRule="evenodd" filter={`url(#eski-${c.id})`} />
          </svg>
          <span aria-hidden>{c.hint}</span>
        </a>
      ))}
    </nav>
  );
}
