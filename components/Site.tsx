'use client';

import { useEffect, useRef, useState } from 'react';
import { META, say, type Lang, type Section } from '@/lib/content';
import { pathOf, remember } from '@/lib/lang';
import LangSwitch from './LangSwitch';
import Menu from './Menu';
import Opening, { type Stage } from './Opening';

/** Yazıların sönme süresi (ms); globals.css'teki .words ile aynıdır. */
const FADE = 200;

/** Sayfanın tamamı: üstte dil ve menü, altta film. Dil değişince sayfa yenilenmez, sahne yerinde kalır. */
export default function Site({ first }: { first: Lang }) {
  /** picked: seçilen dil; lang: yazıların o anki dili. Arada yazılar söner. */
  const [picked, setPicked] = useState(first);
  const [lang, setLang] = useState(first);
  const bar = useRef<HTMLElement>(null);
  const stage = useRef<Stage>(null);
  const [here, setHere] = useState<Section | null>(null);

  useEffect(() => {
    if (picked === lang) return;
    const id = setTimeout(() => setLang(picked), FADE);
    return () => clearTimeout(id);
  }, [picked, lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = say(META.title, lang);
    document.querySelector('meta[name="description"]')?.setAttribute('content', say(META.description, lang));
  }, [lang]);

  // açılır liste ilk karelerde görünmeden çizildi; ilk açılışı takılmasın diye
  useEffect(() => {
    const id = setTimeout(() => bar.current?.removeAttribute('data-warm'), 60);
    return () => clearTimeout(id);
  }, []);

  const pick = (to: Lang) => {
    if (to === picked) return;
    setPicked(to);
    remember(to);
    // adres de dili söyler: yenilenince ya da paylaşılınca aynı dil açılır
    history.replaceState(null, '', pathOf(to) + location.search + location.hash);
  };

  return (
    <div className={picked === lang ? undefined : 'turning'}>
      <header ref={bar} className="bar" data-warm="">
        <LangSwitch lang={lang} picked={picked} onPick={pick} />
        <Menu lang={lang} here={here} onOpen={() => stage.current?.prepare()} onGo={(to) => stage.current?.go(to)} />
      </header>
      <main>
        <Opening lang={lang} bar={bar} stage={stage} onSection={setHere} />
      </main>
    </div>
  );
}
