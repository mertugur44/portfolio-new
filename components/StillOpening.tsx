'use client';

import { useEffect, useRef, useState } from 'react';

const STILLS = ['earth', 'newton', 'workshop', 'room'];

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
    <section ref={section} className="relative h-[400lvh]">
      <div className="sticky top-0 h-lvh overflow-hidden">
        {STILLS.map((s, i) => (
          <img
            key={s}
            src={`/film/${s}-m.webp`}
            alt=""
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
            style={{ opacity: i <= at ? 1 : 0 }}
          />
        ))}
      </div>
    </section>
  );
}
