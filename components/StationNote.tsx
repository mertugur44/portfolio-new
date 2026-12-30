import type { Station } from '@/lib/content';

/** Işığın bir durağı: kurum, tarih ve kısa maddeler. */
export default function StationNote({ station, below }: { station: Station; below?: boolean }) {
  return (
    <div className={below ? 'station below' : 'station'}>
      <h2>{station.place}</h2>
      <p>
        <span>{station.label}</span>
        <time>{station.period}</time>
      </p>
      <ul>
        {station.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </div>
  );
}
