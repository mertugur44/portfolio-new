import { useEffect, useRef, useState, type KeyboardEvent as KeyPress } from 'react';
import { say, SECTIONS, UI, type Lang, type Section } from '@/lib/content';

/** Bu kadar kaydırılınca açık menü kapanır (piksel). */
const NUDGE = 8;

interface Props {
  lang: Lang;
  /** Bulunulan bölüm. */
  here: Section | null;
  onOpen: () => void;
  onGo: (to: Section) => void;
}

/** Sağ üstteki düğme; basınca altında dört bölümün adı açılır. */
export default function Menu({ lang, here, onOpen, onGo }: Props) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const from = scrollY;
    const close = () => setOpen(false);
    const outside = (e: Event) => box.current?.contains(e.target as Node) || close();
    const scrolled = () => Math.abs(scrollY - from) > NUDGE && close();
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      close();
      button.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', key);
    addEventListener('scroll', scrolled, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', key);
      removeEventListener('scroll', scrolled);
    };
  }, [open]);

  const show = () => {
    if (!open) onOpen();
    setOpen(!open);
  };
  /** Ok tuşları düğmeden listeye, listede satırdan satıra geçirir. */
  const step = (e: KeyPress) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    if (!open) show();
    const rows = [...(box.current?.querySelectorAll<HTMLButtonElement>('li button') ?? [])];
    const at = rows.indexOf(document.activeElement as HTMLButtonElement);
    const to = rows[at < 0 ? (by > 0 ? 0 : rows.length - 1) : (at + by + rows.length) % rows.length];
    // kapalı liste odaklanamaz; açılması bir kare sürer
    requestAnimationFrame(() => to.focus());
  };

  return (
    <nav ref={box} aria-label={say(UI.menu, lang)} className="menu" onKeyDown={step}>
      <button ref={button} type="button" className="tab" aria-expanded={open} aria-controls="bolumler" onClick={show}>
        <svg aria-hidden viewBox="0 0 14 12" className="lines">
          <path d="M1 1.5h12M1 6h12M1 10.5h12" />
        </svg>
        <span className="words">{say(UI.menu, lang)}</span>
        <svg aria-hidden viewBox="0 0 10 6" className="arrow">
          <path d="m1 1 4 4 4-4" />
        </svg>
      </button>
      <div className="drop" inert={!open} data-open={open || undefined}>
        <ul id="bolumler">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                aria-current={s.id === here ? 'true' : undefined}
                onClick={() => {
                  setOpen(false);
                  onGo(s.id);
                }}
              >
                <span className="words">{say(s.name, lang)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
