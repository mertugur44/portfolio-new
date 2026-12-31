'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { CERTIFICATES, PLAQUE, PROJECTS, say, SKILLS, STATIONS, STORY, UNDER, type Lang, type Tale, type Section } from '@/lib/content';
import { CERTS } from '@/lib/film/certificates';
import type { Stage } from './Opening';
import CertificateNote from './CertificateNote';
import ContactLinks from './ContactLinks';
import ScrollHint from './ScrollHint';
import ProjectNote from './ProjectNote';
import SkillNote from './SkillNote';
import StationNote from './StationNote';

/** Sertifikanın ortak resimdeki kutusu, CSS olarak. */
const cut = (i: number): CSSProperties => {
  const { rect: [x, y, w, h], aspect } = CERTS[i];
  return { aspectRatio: aspect, backgroundSize: `${100 / w}% ${100 / h}%`, backgroundPosition: `${(100 * x) / (1 - w)}% ${(100 * y) / (1 - h)}%` };
};

/** Sahnenin hikâye yazısı. */
const tale = (id: Tale, lang: Lang) => <p className="still-tale">{say(STORY[id], lang)}</p>;

const stills = (lang: Lang): { id: string; file: string; /** Resmin saydam yerinden görünen. */ back?: string; /** Müze kapalı: loş ve örtülü. */ shut?: true; /** Öndekiler okunsun diye loş. */ dim?: true; /** Menüdeki bölümü. */ part?: Section; note?: ReactNode }[] => [
  {
    id: 'dunya',
    file: 'earth',
    note: (
      <div className="still-name">
        <h1>{PLAQUE.name}</h1>
        <p>{say(PLAQUE.role, lang)}</p>
      </div>
    ),
  },
  {
    id: 'bulut',
    file: 'wall',
    note: (
      <div>
        {tale('bulut', lang)}
        <p className="still-under">{say(UNDER.bulut, lang)}</p>
      </div>
    ),
  },
  { id: 'newton', file: 'newton', note: tale('merak', lang) },
  { id: 'elma', file: 'newton', note: tale('an', lang) },
  { id: 'isik', file: 'workshop', note: tale('isik', lang) },
  ...STATIONS.map((s) => ({ id: say(s.place, 'tr'), file: 'workshop', part: 'deneyim' as const, note: <StationNote station={s} lang={lang} /> })),
  { id: 'renk', file: 'workshop', note: tale('renk', lang) },
  {
    id: 'tuval',
    file: 'room',
    part: 'projeler',
    note: (
      <ul className="still-projects">
        {PROJECTS.map((w) => (
          <li key={say(w.name, 'tr')}>
            <ProjectNote project={w} lang={lang} />
          </li>
        ))}
      </ul>
    ),
  },
  { id: 'gok', file: 'sky', note: tale('uzay', lang) },
  {
    id: 'uzay',
    file: 'sky',
    part: 'yetenekler',
    note: (
      <ul className="still-projects still-skills">
        {SKILLS.map((s) => (
          <li key={say(s.field, 'tr')}>
            <SkillNote skill={s} lang={lang} />
          </li>
        ))}
      </ul>
    ),
  },
  { id: 'gozlem-odasi', file: 'observatory', back: 'sky' },
  {
    id: 'sertifikalar',
    file: 'observatory',
    back: 'sky',
    part: 'yetenekler',
    dim: true,
    note: (
      <ul className="still-certificates">
        {CERTIFICATES.map((c, i) => (
          <li key={c.id}>
            <div aria-hidden className="still-certificate" style={cut(i)} />
            <CertificateNote certificate={c} lang={lang} />
          </li>
        ))}
      </ul>
    ),
  },
  { id: 'son-elma', file: 'observatory', back: 'sky', note: tale('elma', lang) },
  {
    id: 'kapanis',
    file: 'earth',
    shut: true,
    part: 'iletisim',
    note: (
      <div className="still-name">
        <p className="still-again">{PLAQUE.name}</p>
        <p>{say(PLAQUE.role, lang)}</p>
        <ContactLinks lang={lang} />
      </div>
    ),
  },
];

/** WebGL2 olmayan tarayıcılar için: aynı resimler, kaydırdıkça birbirine solar. */
export default function StillOpening({ lang, stage, onSection }: { lang: Lang; stage: RefObject<Stage | null>; onSection: (s: Section | null) => void }) {
  const STILLS = stills(lang);
  const count = STILLS.length;
  const section = useRef<HTMLElement>(null);
  const [at, setAt] = useState(0);

  useEffect(() => {
    const read = () => {
      const el = section.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const p = Math.min(0.999, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
      setAt(Math.floor(p * count));
    };
    read();
    addEventListener('scroll', read, { passive: true });
    return () => removeEventListener('scroll', read);
  }, [count]);

  const parts = STILLS.map((s) => s.part ?? null);
  const part = parts[at];
  useEffect(() => onSection(part), [part, onSection]);
  useEffect(() => {
    stage.current = {
      prepare: () => undefined,
      go: (to) => {
        const el = section.current;
        if (el) scrollTo(0, ((parts.indexOf(to) + 0.5) / count) * (el.offsetHeight - innerHeight));
      },
    };
    return () => void (stage.current = null);
  });

  return (
    <section ref={section} className="relative" style={{ height: `${count * 100}lvh` }}>
      <div className="sticky top-0 h-lvh overflow-hidden">
        {STILLS.map(({ id, file, back, shut, dim, note }, i) => (
          <div key={id} className="absolute inset-0 transition-opacity duration-700" inert={i !== at} style={{ opacity: i <= at ? 1 : 0 }}>
            {back && <img src={`/film/${back}-m.webp`} alt="" className="absolute inset-0 h-full w-full object-cover object-top" />}
            <img src={`/film/${file === 'wall' ? file : `${file}-m`}.webp`} alt="" className={`relative h-full w-full object-cover`} />
            {dim && <div className="absolute inset-0 bg-black/55" />}
            {shut && (
              <div className="still-wall">
                <div className="still-frame">
                  <img src="/film/earth-m.webp" alt="" className="still-earth" />
                  <img src="/film/frame-m.webp" alt="" className="still-gold" />
                  <img src="/film/sheet-m.webp" alt="" className="still-sheet" />
                </div>
              </div>
            )}
            {/* önceki sahnenin yazısı sönmeden yenisi belirmez: iki yazı üst üste gelmez */}
            {note && (
              <div style={{ opacity: i === at ? 1 : 0, transition: `opacity ${i === at ? '0.4s 0.25s' : '0.25s'}` }}>
                <div className="still-note words">{note}</div>
              </div>
            )}
          </div>
        ))}
        <ScrollHint />
      </div>
    </section>
  );
}
