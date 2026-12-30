import { say, type Lang, type Station } from '@/lib/content';

/** Işığın bir durağı: kurum, tarih ve kısa maddeler. */
export default function StationNote({ station, lang }: { station: Station; lang: Lang }) {
  return (
    <div className="station">
      <h2>{say(station.place, lang)}</h2>
      <p>
        <span>{say(station.label, lang)}</span>
        <time>{say(station.period, lang)}</time>
      </p>
      <ul>
        {station.notes.map((n, i) => (
          <li key={i}>{say(n, lang)}</li>
        ))}
      </ul>
    </div>
  );
}
