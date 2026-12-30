'use client';

import { useEffect, useRef, useState } from 'react';
import { Film } from '@/lib/film/film';
import { HEIGHT } from '@/lib/film/clock';
import { clock, ROOM_END, shareAt } from '@/lib/film/timeline';
import { prefetch, type Tier } from '@/lib/film/assets';
import { BANDS } from '@/lib/film/bands';
import { PLAQUE, SKILLS, STATIONS } from '@/lib/content';
import ContactLinks from './ContactLinks';
import ProjectNote from './ProjectNote';
import SkillNote from './SkillNote';
import StationNote from './StationNote';
import StillOpening from './StillOpening';

/** Çözünürlük tavanı: büyük ekranda da kare başına en fazla bu kadar piksel boyanır. */
const MAX_PIXELS = 3_300_000;
const STEPS = [1, 0.82, 0.66, 0.52];
/** Bölümlerin başladığı anlar. Ağır bir sahnede düşen çözünürlük yalnız o bölümde kalır; ötekiler tam çözünürlükle başlar. */
const PARTS = [5, 15.1, 19.9, 23.7];
/** Gizli yazının saydamlığı: göze görünmez ama katmanı hazır kalır, ilk belirişte kare düşmez. */
const REST = 0.001;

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

export default function Opening() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLUListElement>(null);
  const contact = useRef<HTMLElement>(null);
  const open = useRef<HTMLDivElement>(null);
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

    /** Sayfanın kaydığı yerin film saati. */
    const wanted = (box: DOMRect) => clock(Math.min(1, Math.max(0, -box.top / Math.max(1, box.height - el.clientHeight))), el.clientHeight || innerHeight);

    let film: Film;
    try {
      const start = wanted(sec.getBoundingClientRect());
      prefetch(tierFor(), start);
      film = new Film(el, { tier: tierFor(), reduced, start });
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
    const place = () => {
      // logolar plakanın arkasındadır: plaka nereyi örtüyorsa orası kesilir
      const nav = contact.current;
      const marks = film.marks();
      const last = marks[marks.length - 1];
      if (nav && last.a > 0) {
        const next = film.end.mask;
        if (next !== mask) nav.style.clipPath = mask = next;
        nav.style.setProperty('--lit', (last.s ?? 1).toFixed(3));
      }
      marks.forEach((m, i) => {
        const link = links[i - tags.length];
        const tag = tags[i] ?? link;
        if (!tag) return;
        const a = Math.max(m.a, REST).toFixed(3);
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

    const steps = PARTS.map(() => 0).concat(0);
    let part = 0;
    let step = 0;
    let dirty = true;
    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const s = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h))) * STEPS[step];
      // zayıf cihazda havadaki eşyalar da azalır
      film.after.light = step >= 2;
      film.resize(w, h, s, open.current?.clientHeight || h);
      labels.current?.style.setProperty('--cloth', `${film.cloth.toFixed(1)}px`);
      film.widths = STATIONS.map((_, i) => (tags[i]?.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0);
      const shelf = film.end.shelf;
      const nav = contact.current;
      if (nav) {
        nav.style.left = `${shelf.x.toFixed(1)}px`;
        nav.style.top = `${(shelf.y - shelf.h / 2).toFixed(1)}px`;
        nav.style.width = `${shelf.w.toFixed(1)}px`;
        nav.style.height = `${shelf.h.toFixed(1)}px`;
      }
      const first = tags.length - SKILLS.length;
      film.after.boxes = SKILLS.map((_, i) => {
        const note = tags[first + i]?.firstElementChild as HTMLElement | null;
        // satır kırılınca kutu yazıdan geniş kalır; yazının gerçek eni ölçülür
        const w = Math.max(0, ...[...(note?.querySelectorAll<HTMLElement>('h2, span') ?? [])].map((e) => e.offsetLeft + e.offsetWidth));
        return [w, note?.offsetHeight ?? 0];
      });
      dirty = true;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    let gone = false;
    void document.fonts.ready.then(() => gone || fit());

    // Kaydırma tarayıcınındır; biz yalnızca okur ve kamerayı ona yumuşakça yetiştiririz.
    let raf = 0;
    let t = -1;
    let drawn = -1;
    let version = -1;
    let last = 0;
    const aim = { x: 0, y: 0 };
    const ptr = { x: 0, y: 0 };
    let slow = 0;
    let seen = 0;
    /** Son basamaktan önceki kare süresi ve bölümde çözünürlüğün artık değiştirilmediği. */
    let before = 0;
    const settled = new Set<number>();
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      const raw = ms - last;
      const dt = Math.min(100, raw || 16);
      last = ms;
      const box = sec.getBoundingClientRect();
      if (box.bottom < 0) return;
      const want = wanted(box);
      // uzağa atlanınca (bağlantı, klavye, yenileme) aradaki film gösterilmez
      if (t < 0 || reduced || Math.abs(want - t) > 4) t = want;
      else t += (want - t) * (1 - Math.exp(-dt / film.ease(t)));
      if (Math.abs(want - t) < 0.0004) t = want;

      const e = 1 - Math.exp(-dt / 260);
      const px = ptr.x;
      const py = ptr.y;
      ptr.x += (aim.x - ptr.x) * e;
      ptr.y += (aim.y - ptr.y) * e;
      const swayed = Math.abs(ptr.x - px) + Math.abs(ptr.y - py) > 0.0004;

      if (!dirty && !swayed && t === drawn && version === film.version && !film.alive(t)) return;
      dirty = false;
      drawn = t;
      version = film.version;
      film.pointer(ptr.x, ptr.y);
      film.render(t, ms);
      place();

      const now = PARTS.filter((p) => t >= p).length;
      if (now !== part) {
        part = now;
        seen = slow = before = 0;
        if (steps[part] !== step) {
          step = steps[part];
          fit();
        }
        return;
      }
      // Cihaz sürekli yetişemiyorsa çözünürlüğü bir basamak indir. Tek bir takılma sayılmaz; indirmek işe
      // yaramıyorsa (ekran zaten az kare gösteriyorsa) geri alınır, görüntü boşuna bulanık kalmaz.
      if (raw < 400 && ++seen > 20 && !settled.has(part)) {
        const ms = Math.min(raw, 45);
        slow = slow ? slow * 0.95 + ms * 0.05 : ms;
        if (seen === 90 && before && slow > before * 0.9) {
          step--;
          settled.add(part);
        } else if (seen > 90 && slow > 21 && step < STEPS.length - 1) {
          before = slow;
          step++;
        } else return;
        steps[part] = step;
        seen = slow = 0;
        fit();
      }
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
    const lost = (e: Event) => e.preventDefault();
    const back = () => setLife((n) => n + 1);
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
      cancelAnimationFrame(raf);
      ro.disconnect();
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
  }, [reduced, life, mode]);

  if (mode === 'stills') return <StillOpening />;

  return (
    <section ref={section} className="relative" style={{ height: HEIGHT }}>
      <div className="sticky top-0 h-lvh w-full overflow-hidden">
        <div ref={open} aria-hidden className="invisible absolute h-svh" />
        <div className="sr-only">
          <h1>{PLAQUE.name}</h1>
          <p>{PLAQUE.role}</p>
        </div>
        <canvas
          ref={canvas}
          role="img"
          aria-label="Loş bir müze duvarında, altında isim plakası olan altın çerçeveli Dünya tablosu asılıdır; aynı duvarda, solunda, sağında ve üstünde Newton'un ışık, yerçekimi ve evrensel çekim buluşlarını anlatan, ekranın kenarlarından kesilen üç tablo daha vardır; önde, bel hizasında kırmızı bir kordon durur. Kordonun üstünden geçilip tablonun içine girilir; İngiltere'de ağacın altında okuyan Newton'un başına elma düşer. Elmanın parlak noktası karanlık bir atölyenin kepengindeki deliğe dönüşür; oradan giren beyaz ışık açılarak odada ilerler, prizmada altı renge ayrılır. Renkler karanlıktaki tuvale sırayla vurur ve odayı aydınlatır. Sonra kamera tuvalin içine dalar: renkler patlar ve kendimizi uzayda buluruz. Kamera hep geriye giderek altı gezegeni tek tek dolaşır: her birinin yanında bir yetenek alanı yazar, sıradaki yanımızdan geçip öne yerleşir. Sonunda altısı bir arada görünür. Sonra bu gökyüzüne, açık kubbeli bir gözlem odasından bakıldığı anlaşılır. Yerçekimi kalkar: önce kâğıtlar ve tüy, sonra kitaplar, şişe, kum saati ve fener, en son tabure, dolap ve halkalı küre havalanır. Oda loşlaşır, yıldız ışığı masada tek başına kalan elmada toplanır; o hiç kıpırdamaz. Kamera onun içine girer. Kabuktan geri çekilince elma Newton'un başından dalına döner, her şey hızla geri sarar: bulutlar, Dünya, çerçeve, duvar. Girişteki duvara dönülür: müze kapanmış, ışıklar sönmüş, üç komşu tablo baştan aşağı örtülmüş, ortadakinin sol yarısına örtü atılmış, kordon çözülmüştür. İsim plakasının bir vidası düşer, plaka tek vidadan dik sarkar; arkasında saklı duran üç parlak pirinç logo ortaya çıkar."
          className="block h-full w-full"
        />
        <ul ref={labels} className="pointer-events-none absolute inset-0 select-none">
          {STATIONS.map((s) => (
            <li key={s.place} className="absolute left-0 top-0 translate-x-[50vw] translate-y-[50lvh] opacity-[0.001] will-change-[translate,opacity]">
              <StationNote station={s} />
            </li>
          ))}
          {BANDS.map((b) => (
            <li key={b.id} className="absolute left-0 top-0 translate-x-[50vw] translate-y-[50lvh] opacity-[0.001] will-change-[translate,opacity]">
              <ProjectNote project={b.project} ink={b.ink} onFocus={toCanvas} />
            </li>
          ))}
          {SKILLS.map((s) => (
            <li key={s.field} className="absolute left-0 top-0 translate-x-[50vw] translate-y-[50lvh] opacity-[0.001] will-change-[translate,opacity]">
              <SkillNote skill={s} />
            </li>
          ))}
        </ul>
        <ContactLinks ref={contact} onFocus={toEnd} hidden />
      </div>
    </section>
  );
}
