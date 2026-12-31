import { say, type Certificate, type Lang } from '@/lib/content';

/** Çerçevenin altındaki ad: belgenin adı ve kurumu. Ekran okuyucu bunun yerine sayfanın dilindeki halini söyler. */
export default function CertificateNote({ certificate: { title, org, spoken }, lang }: { certificate: Certificate; lang: Lang }) {
  return (
    <div className="certificate">
      <p aria-hidden>{title}</p>
      <p aria-hidden>{org}</p>
      <p className="sr-only">{say(spoken, lang)}</p>
    </div>
  );
}
