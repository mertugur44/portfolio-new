'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CONTACT, PLAQUE, PROJECTS, SKILLS, STATIONS } from '@/lib/content';
import ProjectNote from './ProjectNote';
import SkillNote from './SkillNote';
import StationNote from './StationNote';

const STILLS: { id: string; file: string; note?: ReactNode }[] = [
  {
    id: 'dunya',
    file: 'earth',
    note: (
      <div className="still-name">
        <h1>{PLAQUE.name}</h1>
        <p>{PLAQUE.role}</p>
      </div>
    ),
  },
  { id: 'newton', file: 'newton' },
  ...STATIONS.map((s) => ({ id: s.place, file: 'workshop', note: <StationNote station={s} /> })),
  {
    id: 'tuval',
    file: 'room',
    note: (
      <ul className="still-projects">
        {PROJECTS.map((w) => (
          <li key={w.name}>
            <ProjectNote project={w} />
          </li>
        ))}
      </ul>
    ),
  },
  {
    id: 'gozlemevi',
    file: 'observatory',
    note: (
      <ul className="still-projects">
        {SKILLS.map((s) => (
          <li key={s.field}>
            <SkillNote skill={s} />
          </li>
        ))}
      </ul>
    ),
  },
  {
    id: 'kapanis',
    file: 'earth',
    note: (
      <div className="still-name">
        <p className="still-again">{PLAQUE.name}</p>
        <p>{PLAQUE.role}</p>
        <nav aria-label="İletişim" className="contact">
          {CONTACT.map((c) => (
            <a key={c.href} href={c.href} {...(c.href.startsWith('http') && { target: '_blank', rel: 'noopener noreferrer' })}>
              <span>{c.label}</span>
            </a>
          ))}
        </nav>
      </div>
    ),
  },
];

/** WebGL2 olmayan tarayıcılar için: aynı resimler, kaydırdıkça birbirine solar. */
export default function StillOpening() {
  const section = useRef<HTMLElement>(null);
  const [at, setAt] = useState(0);

  useEffect(() => {
    const read = () => {
      const el = section.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const p = Math.min(0.999, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
      setAt(Math.floor(p * STILLS.length));
    };
    read();
    addEventListener('scroll', read, { passive: true });
    return () => removeEventListener('scroll', read);
  }, []);

  return (
    <section ref={section} className="relative" style={{ height: `${STILLS.length * 100}lvh` }}>
      <div className="sticky top-0 h-lvh overflow-hidden">
        {STILLS.map(({ id, file, note }, i) => (
          <div key={id} className="absolute inset-0 transition-opacity duration-700" inert={i !== at} style={{ opacity: i <= at ? 1 : 0 }}>
            <img src={`/film/${file}-m.webp`} alt="" className="h-full w-full object-cover" />
            {note && <div className="still-note">{note}</div>}
          </div>
        ))}
      </div>
    </section>
  );
}
