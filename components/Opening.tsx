'use client';

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Film } from '@/lib/film/film';
import { HEIGHT } from '@/lib/film/clock';
import { clock, ROOM_END, sectionAt, shareAt, STILLS, TARGETS, TOTAL } from '@/lib/film/timeline';
import { Clicks, Spring } from '@/lib/film/math';
import { prefetch, type Tier } from '@/lib/film/assets';
import { BANDS } from '@/lib/film/bands';
import { CERTIFICATES, PLAQUE, say, SKILLS, STATIONS, STORY, UI, UNDER, type Lang, type Section } from '@/lib/content';
import CertificateNote from './CertificateNote';
import ContactLinks from './ContactLinks';
import ScrollHint from './ScrollHint';
import ProjectNote from './ProjectNote';
import SkillNote from './SkillNote';
import StationNote from './StationNote';
import StillOpening from './StillOpening';

/** Çözünürlük tavanı: büyük ekranda da kare başına en fazla bu kadar piksel boyanır. */
const MAX_PIXELS = 5_200_000;
/** Film tam çözünürlükte çizilir. Yalnız gerçekten yetişemeyen ekran kartında, yavaşlık sürdükçe bu basamaklara iner. */
const STEPS = [1, 0.85, 0.72, 0.6, 0.52];
/** Bir kare en çok bu kadar sürsün (ms). Ölçü, SPELL süresince gelen karelerin ortancasıdır; PROOF ölçüm üst üste yavaşsa inilir. */
const SLOW = 28;
const SPELL = 900;
const PROOF = 2;
/** İndikten bu kadar sonra (ms) tam çözünürlük yeniden denenir; yetişemezse bekleme her seferinde üç katına çıkar. */
const RETRY = 2500;
/** Gizli yazının saydamlığı: göze görünmez ama katmanı hazır kalır, ilk belirişte kare düşmez. */
const REST = 0.001;
/** Görünen yazı tam opak yapılmaz: tarayıcı opak katman için ayrı bir çizim yolu hazırlarken takılır. Fark göze görünmez. */
const FULL = 0.998;
/** İlk karelerde yazılar bu saydamlıkla (göze görünmez) bir kez gerçekten çizilir: tarayıcının hazırlığı okunacakları ana kalmaz. */
const PRIME = 0.004;
const PRIMING = 24;
/** İlk kareden sonra üstteki düğmelerin belirdiği an (ms): önce resim açılır. */
const ARRIVE = 1300;

/** Yazıların listedeki yeri: duraklar, projeler, yetenekler, sertifikalar. */
const SKILL_AT = STATIONS.length + BANDS.length;
const CERT_AT = SKILL_AT + SKILLS.length;

/** Menüden geçiş (ms): kararma, açılma; görsel inmemişse karanlıkta en çok beklenen süre. */
const DIM = 240;
const RISE = 300;
const PATIENCE = 6000;

/** Üstteki menünün filme söyledikleri. */
export interface Stage {
  /** Menü açıldı: dört hedefin görselleri öne alınır. */
  prepare: () => void;
  go: (to: Section) => void;
}

/** Klavyeyle iletişime gelen kişi, bağlantının göründüğü yere, sayfanın sonuna götürülür. */
const toEnd = () => {
  const end = document.documentElement.scrollHeight - innerHeight;
  if (scrollY < end - innerHeight * 0.4) scrollTo(0, end);
};

/** Klavyeyle bir projeye gelen kişi, tuvalin bütünüyle okunduğu yere götürülür. */
const toCanvas = (e: { currentTarget: HTMLElement }) => {
  if (Number(e.currentTarget.closest<HTMLElement>('li')?.style.opacity) > 0.6) return;
  const h = document.querySelector('canvas')?.clientHeight || innerHeight;
  scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * shareAt(ROOM_END, h));
};

interface Props {
  lang: Lang;
  /** Üstteki düğmeler; film, resim açılınca onları belirginleştirir. */
  bar: RefObject<HTMLElement | null>;
  stage: RefObject<Stage | null>;
  /** Bulunulan bölüm değişti. */
  onSection: (s: Section | null) => void;
}

export default function Opening({ lang, bar, stage, onSection }: Props) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLUListElement>(null);
  const contact = useRef<HTMLElement>(null);
  const open = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  /** Yazılar değişince yerlerini yeniden ölçtürür. */
  const relabel = useRef<(lang: Lang) => void>(undefined);
  const spoken = useRef(lang);
  const [mode, setMode] = useState<'film' | 'stills'>('film');
  const [life, setLife] = useState(0);
  const [reduced, setReduced] = useState<boolean | null>(null);

  useEffect(() => {
    const q = matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => setReduced(q.matches);
    read();
    q.addEventListener('change', read);
    return () => q.removeEventListener('change', read);
  }, []);

  useLayoutEffect(() => {
    spoken.current = lang;
    relabel.current?.(lang);
  }, [lang]);

  useEffect(() => {
    if (mode === 'stills') bar.current?.setAttribute('data-on', '');
  }, [mode, bar]);

  useEffect(() => {
    const el = canvas.current;
    const sec = section.current;
    if (!el || !sec || reduced === null || mode !== 'film') return;

    const tierFor = (): Tier => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w / h < 0.8) return 's';
      return Math.max(w, (h * 16) / 9) * Math.min(devicePixelRatio, 2) > 1950 ? 'l' : 'm';
    };

    /** Sayfanın kaydığı pay (0..1) ve bunun film saati. */
    const scrolled = (box: DOMRect) => Math.min(1, Math.max(0, -box.top / Math.max(1, box.height - el.clientHeight)));
    const clockOf = (share: number) => clock(share, el.clientHeight || innerHeight);

    let film: Film;
    try {
      const start = clockOf(scrolled(sec.getBoundingClientRect()));
      prefetch(tierFor(), start);
      film = new Film(el, { tier: tierFor(), reduced, start, lang: spoken.current });
    } catch (e) {
      console.warn('WebGL2 filmi açılamadı, durağan resimlere geçiliyor:', e);
      setMode('stills');
      return;
    }

    // Yazılar resmin üstünde gerçek metindir; film yalnız yerlerini söyler.
    const tags = [...(labels.current?.children ?? [])] as HTMLElement[];
    const titles = tags.map((tag) => tag.querySelector('a'));
    const links = [...(contact.current?.children ?? [])] as HTMLElement[];
    let mask = '';
    let primed = 0;
    const place = () => {
      // logolar plakanın arkasındadır: plaka nereyi örtüyorsa orası kesilir
      const nav = contact.current;
      const marks = film.marks();
      const last = marks[marks.length - 1];
      const priming = !reduced && primed < PRIMING;
      if (nav && (last.a > 0 || priming)) {
        const next = film.end.mask;
        if (next !== mask) nav.style.clipPath = mask = next;
        nav.style.setProperty('--lit', (priming ? 1 - primed / PRIMING : (last.s ?? 1)).toFixed(3));
      }
      if (priming) primed++;
      marks.forEach((m, i) => {
        const link = links[i - tags.length];
        const tag = tags[i] ?? link;
        if (!tag) return;
        if (priming && m.a <= 0) {
          // kesirli yer ve ölçek: yazı kayarken kullanılacak yolun aynısı
          tag.style.opacity = `${PRIME}`;
          if (!link) tag.style.translate = `${innerWidth / 2 + primed * 0.37}px ${innerHeight / 2 + 0.41}px`;
          if (!link) tag.style.scale = primed % 2 ? '1.004' : '1';
          return;
        }
        const a = Math.min(FULL, Math.max(m.a, REST)).toFixed(3);
        if (tag.style.opacity !== a) tag.style.opacity = a;
        // sönük yazı tıklanmaz
        const title = titles[i];
        const hit = m.a > 0.6 ? 'auto' : 'none';
        if (title && title.style.pointerEvents !== hit) title.style.pointerEvents = hit;
        if (link) link.style.pointerEvents = m.a > 0.3 ? 'auto' : 'none';
        if (link || m.a <= 0) return;
        tag.style.translate = `${m.x.toFixed(1)}px ${m.y.toFixed(1)}px`;
        const s = (m.s ?? 1).toFixed(4);
        if (tag.style.scale !== s) tag.style.scale = s;
      });
    };

    let step = 0;
    let dirty = true;
    /** Yeniden boyutlanan tuval boşalır; aynı karede yeniden çizilir ki boş kare görünmesin. */
    let paint = () => {};
    /** O anki basamağı uygular; yazıların yeri buna bağlı değildir. */
    const tune = () => {
      // zayıf cihazda havadaki eşyalar da azalır
      film.after.light = step >= 3;
      film.quality(STEPS[step]);
    };
    /** Yazıların ölçüsü: film, kamera yolunu ve gezegenlerin yanındaki yerleri buna göre kurar. */
    const measure = () => {
      film.widths = STATIONS.map((_, i) => (tags[i]?.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0);
      film.after.boxes = SKILLS.map((_, i) => {
        const note = tags[SKILL_AT + i]?.firstElementChild as HTMLElement | null;
        const w = Math.max(0, ...[...(note?.querySelectorAll<HTMLElement>('h2, span') ?? [])].map((e) => e.offsetWidth));
        return [w, note?.offsetHeight ?? 0];
      });
      // adlar çerçevenin enine göre satırlara bölünür, çerçeveler de adların boyuna göre yerleşir
      film.after.notes = [];
      for (let pass = 0; pass < 2; pass++) {
        film.after.spans.forEach((w, i) => tags[CERT_AT + i]?.style.setProperty('--w', `${w.toFixed(1)}px`));
        film.after.notes = CERTIFICATES.map((_, i) => {
          const note = tags[CERT_AT + i]?.firstElementChild as HTMLElement | null;
          return [note?.offsetWidth ?? 0, note?.offsetHeight ?? 0];
        });
      }
    };
    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      film.resize(w, h, Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h))), open.current?.clientHeight || h);
      labels.current?.style.setProperty('--cloth', `${film.cloth.toFixed(1)}px`);
      measure();
      const shelf = film.end.shelf;
      const nav = contact.current;
      if (nav) {
        nav.style.left = `${shelf.x.toFixed(1)}px`;
        nav.style.top = `${(shelf.y - shelf.h / 2).toFixed(1)}px`;
        nav.style.width = `${shelf.w.toFixed(1)}px`;
        nav.style.height = `${shelf.h.toFixed(1)}px`;
      }
      tune();
      dirty = true;
      paint();
    };
    fit();
    relabel.current = (to) => {
      measure();
      film.story.tell(to);
      dirty = true;
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    let gone = false;
    void document.fonts.ready.then(() => gone || fit());

    /** Menüden geçiş: ekran kararır, karanlıkta hedefe atlanır, hedef eksiksiz çizilince açılır. */
    let leap: { to: Section; t: number; at: number; stage: 'dim' | 'wait' | 'rise'; drawn: number } | null = null;
    const shade = (a: number, ms: number) => {
      const s = veil.current?.style;
      if (!s) return;
      s.visibility = 'visible';
      s.transition = `opacity ${ms}ms ease-in-out`;
      s.opacity = `${a}`;
    };
    const leaping = (ms: number) => {
      if (!leap) return;
      const past = ms - leap.at;
      if (leap.stage === 'dim' && past >= DIM) {
        const share = shareAt(leap.t, el.clientHeight);
        scrollTo(0, sec.offsetTop + (sec.offsetHeight - el.clientHeight) * share);
        // sayfa oraya kaysa da kamera kaymaz, orada belirir
        goal = -1;
        t = -1;
        film.cut(leap.t);
        film.end.held = true;
        leap = { ...leap, stage: 'wait', at: ms, drawn: 0 };
      } else if (leap.stage === 'wait') {
        dirty = true;
        if ((leap.drawn++ > 2 && film.sharp(leap.t)) || past > PATIENCE) {
          shade(0, RISE);
          film.ahead = [];
          leap = { ...leap, stage: 'rise', at: ms };
          // klavye ve ekran okuyucu da oradan sürer; menü bu arada yeniden açıldıysa odak onda kalır, yoksa kapanırdı
          const place = { deneyim: tags[0], projeler: tags[STATIONS.length], yetenekler: tags[SKILL_AT], iletisim: contact.current }[leap.to];
          if (!bar.current?.querySelector('[aria-expanded="true"]')) place?.focus({ preventScroll: true });
        }
      } else if (leap.stage === 'rise') {
        // plaka, ekran yarı açılınca düşer
        if (past > RISE / 2) film.end.held = false;
        if (past > RISE) {
          if (veil.current) veil.current.style.visibility = 'hidden';
          leap = null;
        }
      }
    };
    stage.current = {
      prepare: () => (film.ahead = Object.values(TARGETS)),
      go: (to) => {
        // hareketi azalt açıkken film duruşlar arasında solar; hedefi gösteren ilk duruşa gidilir
        const t = reduced ? (STILLS.find((s) => s >= TARGETS[to] - 0.001) ?? TOTAL) : TARGETS[to];
        film.ahead = [t];
        leap = { to, t, at: performance.now(), stage: 'dim', drawn: 0 };
        shade(1, DIM - 20);
      },
    };

    // Kaydırma tarayıcınındır; biz yalnızca okur ve kamerayı ona yumuşakça yetiştiririz.
    let raf = 0;
    /** İlk karenin çizildiği an. */
    let since = 0;
    let t = -1;
    let drawn = -1;
    let version = -1;
    let last = 0;
    const cam = new Spring();
    let goal = -1;
    let moved = 0;
    /** Kaydırma kesik adımlarla mı geliyor (klavye, 1), kesintisiz mi (dokunmatik, 0)? Tekerleğin tıkları ayrıca birleştirilir. */
    let coarse = 0;
    const clicks = new Clicks();
    const aim = { x: 0, y: 0 };
    const ptr = { x: 0, y: 0 };
    let times: number[] = [];
    /** Üst üste yavaş ölçüm; son basamak değişikliği ve ondan önceki süre; tam çözünürlüğün yeniden deneneceği an ve aradaki bekleme. */
    let slow = 0;
    let before = 0;
    let retry = 0;
    let pause = RETRY;
    /** İnmenin işe yaramadığı görülünce bu ana kadar yeniden inilmez. */
    let hold = 0;

    const draw = (ms: number) => {
      dirty = false;
      drawn = t;
      version = film.version;
      film.pointer(ptr.x, ptr.y);
      film.render(t, ms);
      place();
    };
    paint = () => {
      if (drawn >= 0) draw(last);
    };
    const turn = (to: number, ms: number) => {
      step = to;
      slow = 0;
      retry = ms + pause;
      tune();
      dirty = true;
    };

    /**
     * Çözünürlüğü cihaza uydurur. Geçici yavaşlık (başka bir program, uyanan ekran kartı) filmi bulanık bırakmaz:
     * inilen basamakta kalınmaz, tam çözünürlük hep yeniden denenir.
     */
    const adapt = (raw: number, ms: number) => {
      // sekme arkadayken ya da sayfa dururken geçen süre ölçü değildir
      if (raw > 400) return void (times = []);
      times.push(raw);
      if (times.length < 8 || times.reduce((a, b) => a + b) < SPELL) return;
      const mid = times.sort((a, b) => a - b)[times.length >> 1];
      times = [];
      if (mid > SLOW) {
        // kart boşta olduğu hâlde yavaşsa nedeni çözünürlük değildir
        const load = film.expected(t);
        if (++slow < PROOF || (load > 0 && load < 8)) return;
        // inmek işe yaramadıysa boşuna bulanık kalınmaz
        if (step && mid > before * 0.9) {
          pause = Math.min(pause * 3, 60_000);
          hold = ms + pause;
          return turn(0, ms);
        }
        if (ms < hold) return;
        before = mid;
        if (step < STEPS.length - 1) turn(Math.min(STEPS.length - 1, Math.max(step + 1, STEPS.findIndex((s) => (mid * s * s) / STEPS[step] ** 2 < SLOW * 0.85))), ms);
        return;
      }
      slow = 0;
      if (!step) {
        // bir süre rahat çizildiyse sonraki deneme yine erken olur
        if (ms > retry + 20_000) pause = RETRY;
        return;
      }
      if (ms < retry || film.expected(t) > SLOW) return;
      pause = Math.min(pause * 3, 60_000);
      turn(0, ms);
    };

    let here: Section | null = null;
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      leaping(ms);
      const raw = ms - last;
      const dt = Math.min(100, raw || 16);
      const box = sec.getBoundingClientRect();
      if (box.bottom < 0) return void (last = ms);
      const to = scrolled(box);
      const far = Math.max(1, box.height - el.clientHeight);
      const went = goal < 0 ? 0 : to - goal;
      const by = Math.abs(went) * far;
      goal = to;
      const wheel = clicks.turning(performance.now());
      if (wheel) clicks.add(went, by);
      // iki yanı durgun iri bir sıçrama, tuşun ya da tanınmayan bir tekerleğin adımıdır
      if (!wheel && by > 45 && moved < by * 0.3) coarse = 1;
      else coarse *= Math.exp(-dt / 500);
      moved = by;
      // uzağa atlanınca (bağlantı, klavye, yenileme) aradaki film gösterilmez
      if (t < 0 || reduced || by > 3 * el.clientHeight) {
        clicks.clear();
        cam.jump(to);
      } else cam.step(to - clicks.step(dt), dt, film.lag(t, coarse) + clicks.drag);
      if (!clicks.busy && Math.abs(to - cam.at) * far < 0.25) cam.jump(to);
      t = clockOf(Math.min(1, Math.max(0, cam.at)));

      if (!film.ready(t)) return void (last = ms);
      const now = sectionAt(t);
      if (now !== here) onSection((here = now));

      const e = 1 - Math.exp(-dt / 260);
      const px = ptr.x;
      const py = ptr.y;
      ptr.x += (aim.x - ptr.x) * e;
      ptr.y += (aim.y - ptr.y) * e;
      const swayed = Math.abs(ptr.x - px) + Math.abs(ptr.y - py) > 0.0004;
      last = ms;

      if (!dirty && !swayed && t === drawn && version === film.version && !film.alive(t)) {
        times = [];
        return;
      }
      since ||= ms;
      try {
        draw(ms);
      } catch (e) {
        console.warn('Gölgelendirici derlenemedi, durağan resimlere geçiliyor:', e);
        setMode('stills');
        return;
      }
      if (ms - since > ARRIVE) bar.current?.setAttribute('data-on', '');
      if (!reduced) adapt(raw, ms);
    };
    raf = requestAnimationFrame(loop);

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || reduced) return;
      aim.x = (e.clientX / innerWidth) * 2 - 1;
      aim.y = (e.clientY / innerHeight) * 2 - 1;
    };
    // Eşyaları iten el: fare ya da parmak. Dinleyiciler edilgendir, kaydırmaya karışmaz.
    const reach = (x: number, y: number, on: boolean) => {
      if (reduced) return;
      const r = el.getBoundingClientRect();
      film.after.poke(x - r.left, y - r.top, on);
    };
    const hover = (e: PointerEvent) => e.pointerType === 'mouse' && reach(e.clientX, e.clientY, true);
    const leave = () => film.after.poke(0, 0, false);
    const touch = (e: TouchEvent) => e.touches[0] && reach(e.touches[0].clientX, e.touches[0].clientY, true);
    const wheel = (e: WheelEvent) => clicks.hear(e, performance.now());
    const lost = (e: Event) => e.preventDefault();
    const back = () => setLife((n) => n + 1);
    addEventListener('wheel', wheel, { passive: true });
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointermove', hover, { passive: true });
    document.addEventListener('pointerleave', leave);
    addEventListener('touchstart', touch, { passive: true });
    addEventListener('touchmove', touch, { passive: true });
    addEventListener('touchend', leave, { passive: true });
    addEventListener('touchcancel', leave, { passive: true });
    el.addEventListener('webglcontextlost', lost);
    el.addEventListener('webglcontextrestored', back);
    return () => {
      gone = true;
      relabel.current = undefined;
      stage.current = null;
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener('wheel', wheel);
      removeEventListener('pointermove', move);
      removeEventListener('pointermove', hover);
      document.removeEventListener('pointerleave', leave);
      removeEventListener('touchstart', touch);
      removeEventListener('touchmove', touch);
      removeEventListener('touchend', leave);
      removeEventListener('touchcancel', leave);
      el.removeEventListener('webglcontextlost', lost);
      el.removeEventListener('webglcontextrestored', back);
      film.destroy();
    };
  }, [reduced, life, mode, bar, stage, onSection]);

  if (mode === 'stills') return <StillOpening lang={lang} stage={stage} onSection={onSection} />;

  return (
    <section ref={section} className="relative" style={{ height: HEIGHT }}>
      <div className="sticky top-0 h-lvh w-full overflow-hidden">
        <div ref={open} aria-hidden className="invisible absolute h-svh" />
        <div className="sr-only">
          <h1>{PLAQUE.name}</h1>
          <p>{say(PLAQUE.role, lang)}</p>
        </div>
        <canvas
          ref={canvas}
          role="img"
          aria-label={say(UI.film, lang)}
          className="block h-full w-full"
        />
        {/* tuvaldeki hikâye yazıları: ekranda altın tozundan çizilir, burada okunur */}
        <div className="sr-only">
          {Object.entries(STORY).map(([id, line]) => (
            <p key={id}>
              {say(line, lang)}
              {id === 'bulut' && ` ${say(UNDER.bulut, lang)}`}
            </p>
          ))}
        </div>
        <ul ref={labels} className="words pointer-events-none absolute inset-0 select-none">
          {STATIONS.map((s) => (
            <li key={say(s.place, 'tr')} tabIndex={-1} className="absolute left-0 top-0 translate-x-[50vw] translate-y-[50lvh] opacity-[0.001] outline-none will-change-[translate,opacity]">
              <StationNote station={s} lang={lang} />
            </li>
          ))}
          {BANDS.map((b) => (
            <li key={b.id} tabIndex={-1} className="absolute left-0 top-0 translate-x-[50vw] translate-y-[50lvh] opacity-[0.001] outline-none will-change-[translate,opacity]">
              <ProjectNote project={b.project} lang={lang} ink={b.ink} onFocus={toCanvas} />
            </li>
          ))}
          {SKILLS.map((s) => (
            <li key={say(s.field, 'tr')} tabIndex={-1} className="absolute left-0 top-0 translate-x-[50vw] translate-y-[50lvh] opacity-[0.001] outline-none will-change-[translate,opacity]">
              <SkillNote skill={s} lang={lang} />
            </li>
          ))}
          {CERTIFICATES.map((c) => (
            <li key={c.id} className="absolute left-0 top-0 translate-x-[50vw] translate-y-[50lvh] opacity-[0.001] outline-none will-change-[translate,opacity]">
              <CertificateNote certificate={c} lang={lang} />
            </li>
          ))}
        </ul>
        <ContactLinks ref={contact} lang={lang} onFocus={toEnd} hidden />
        <ScrollHint />
        <div ref={veil} aria-hidden className="veil pointer-events-none invisible absolute inset-0 bg-[#050404] opacity-0" />
      </div>
    </section>
  );
}
