'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PLAQUE, PROJECTS, say, SKILLS, STATIONS, type Lang } from '@/lib/content';
import ContactLinks from './ContactLinks';
import ProjectNote from './ProjectNote';
import SkillNote from './SkillNote';
import StationNote from './StationNote';

const stills = (lang: Lang): { id: string; file: string; /** Resmin saydam yerinden görünen. */ back?: string; /** Müze kapalı: loş ve örtülü. */ shut?: true; note?: ReactNode }[] => [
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
  { id: 'newton', file: 'newton' },
  ...STATIONS.map((s) => ({ id: say(s.place, 'tr'), file: 'workshop', note: <StationNote station={s} lang={lang} /> })),
  {
    id: 'tuval',
    file: 'room',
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
  {
    id: 'uzay',
    file: 'sky',
    note: (
      <ul className="still-projects">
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
    id: 'kapanis',
    file: 'earth',
    shut: true,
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
export default function StillOpening({ lang }: { lang: Lang }) {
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

  return (
    <section ref={section} className="relative" style={{ height: `${count * 100}lvh` }}>
      <div className="sticky top-0 h-lvh overflow-hidden">
        {STILLS.map(({ id, file, back, shut, note }, i) => (
          <div key={id} className="absolute inset-0 transition-opacity duration-700" inert={i !== at} style={{ opacity: i <= at ? 1 : 0 }}>
            {back && <img src={`/film/${back}-m.webp`} alt="" className="absolute inset-0 h-full w-full object-cover object-top" />}
            <img src={`/film/${file}-m.webp`} alt="" className={`relative h-full w-full object-cover`} />
            {shut && (
              <div className="still-wall">
                <div className="still-frame">
                  <img src="/film/earth-m.webp" alt="" className="still-earth" />
                  <img src="/film/frame-m.webp" alt="" className="still-gold" />
                  <img src="/film/sheet-m.webp" alt="" className="still-sheet" />
                </div>
              </div>
            )}
            {note && <div className="still-note words">{note}</div>}
          </div>
        ))}
      </div>
    </section>
  );
}
