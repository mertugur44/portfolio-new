import { useEffect, useRef } from 'react';
import { paintBrass } from '@/lib/film/brass';

/** Vidanın seçilir büyüklükte çıktığı en küçük plaka boyu (CSS pikseli). */
const SCREWED = 36;
/** Daha dar levhada kenar çizgisi yazıya değerdi. */
const LINED = 80;

/** İçinde durduğu düğmenin ya da levhanın pirinç yüzü; boyu değişince piksel piksel yeniden boyanır. */
export default function Brass({ screws = false, sheet = false }: { screws?: boolean; sheet?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    let done = '';
    const paint = () => {
      const dpr = Math.min(devicePixelRatio || 1, 3);
      const w = Math.round(c.offsetWidth * dpr);
      const h = Math.round(c.offsetHeight * dpr);
      const tall = c.closest('.bar')?.querySelector<HTMLElement>('.plate')?.offsetHeight ?? c.offsetHeight;
      const key = `${w} ${h} ${tall}`;
      if (!w || !h || key === done) return;
      done = key;
      paintBrass(c, w, h, tall * dpr, dpr, screws && tall >= SCREWED, !sheet || c.offsetWidth >= LINED);
    };
    paint();
    const ro = new ResizeObserver(paint);
    ro.observe(c);
    return () => ro.disconnect();
  }, [screws, sheet]);
  return <canvas ref={ref} aria-hidden className="brass" />;
}
