import { say, UI, type Lang } from '@/lib/content';

/** Sol üstteki düğme: basınca geçilecek dil. picked: seçilen dil; lang: yazıların o anki dili (arada yazı söner). */
export default function LangSwitch({ lang, picked, onPick }: { lang: Lang; picked: Lang; onPick: (lang: Lang) => void }) {
  const other = (l: Lang): Lang => (l === 'tr' ? 'en' : 'tr');
  const to = other(lang);
  return (
    <button type="button" className="tab lang" lang={to} aria-label={`${to.toUpperCase()}, ${say(UI.languages, to)}`} onClick={() => onPick(other(picked))}>
      <span className="words">{to.toUpperCase()}</span>
    </button>
  );
}
