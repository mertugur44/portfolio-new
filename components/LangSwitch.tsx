import { LANGS, say, UI, type Lang } from '@/lib/content';

/** Sol üstteki dil seçimi: seçili olan parlak, öbürü sönük. */
export default function LangSwitch({ lang, onPick }: { lang: Lang; onPick: (lang: Lang) => void }) {
  return (
    <div role="group" aria-label={say(UI.language, lang)} className="plate langs">
      {LANGS.map((l, i) => (
        <span key={l}>
          {i > 0 && <i aria-hidden>/</i>}
          <button type="button" lang={l} aria-label={say(UI.languages, l)} aria-pressed={l === lang} onClick={() => onPick(l)}>
            {l.toUpperCase()}
          </button>
        </span>
      ))}
    </div>
  );
}
