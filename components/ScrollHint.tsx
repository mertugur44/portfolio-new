'use client';

import { useEffect, useState } from 'react';

/** Sayfanın kaydırılacağını belli eden küçük ok; yalnız en başta görünür, ilk kaydırmada kaybolur ve geri gelmez. */
export default function ScrollHint() {
  const [state, setState] = useState<'wait' | 'on' | 'gone'>('wait');

  useEffect(() => {
    if (scrollY > 2) return;
    const id = setTimeout(() => setState((s) => (s === 'wait' ? 'on' : s)), 1500);
    const leave = () => {
      if (scrollY <= 2) return;
      setState('gone');
      removeEventListener('scroll', leave);
    };
    addEventListener('scroll', leave, { passive: true });
    return () => {
      clearTimeout(id);
      removeEventListener('scroll', leave);
    };
  }, []);

  return (
    <div aria-hidden className="hint pointer-events-none absolute inset-x-0 top-0 h-svh" data-state={state}>
      <svg viewBox="0 0 16 9">
        <path d="M1 1.2 8 7.6 15 1.2" />
      </svg>
    </div>
  );
}
