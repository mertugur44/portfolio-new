/** Işık yolundaki duraklar ve tuvaldeki adlar. Hepsi eski portfolyonun data.ts dosyasından alınıp kısaltıldı. */
export interface Station {
  place: string;
  label: string;
  period: string;
  notes: string[];
}

export const STATIONS: Station[] = [
  {
    place: 'HAWK',
    label: '1. Staj',
    period: 'Ağustos – Eylül 2025',
    notes: ['E-ticaret uygulaması geliştirdim ve test ettim', 'Ürün, stok ve sipariş yönetimi', 'PHP, JavaScript ve MySQL'],
  },
  {
    place: 'VAKKO',
    label: '2. Staj',
    period: 'Temmuz – Ağustos 2026',
    notes: ['3 markanın web ve mobil kanallarında 50+ test', 'Sipariş, ürün ve ödeme kayıtlarının doğrulanması', 'SAP Commerce Backoffice'],
  },
  {
    place: 'İstanbul Beykent Üniversitesi',
    label: 'Mezuniyet',
    period: 'Eylül 2022 – Eylül 2026',
    notes: ['Yazılım Mühendisliği, 3.61 ortalama', 'FinTech ve yapay zekâ üzerine makale', 'Çağrı Temel Özel Ödülü'],
  },
];

/** Girişteki pirinç plaka. */
export const PLAQUE = { name: 'Mert Uğur', role: 'Yazılım Mühendisi' };

/** Komşu tabloların altındaki küçük plakalar (sol, sağ, üst): Newton'un üç buluşu. */
export const FINDS = [
  { name: 'Işığın Renkleri', role: '1666' },
  { name: 'Yerçekimi', role: '1666' },
  { name: 'Evrensel Çekim', role: '1687' },
];

export interface Project {
  name: string;
  about: string;
  tech: string[];
  /** Başlığın açtığı adres; yoksa başlık düz yazıdır. */
  href?: string;
}

/** Işıkların vuruş sırasıyla. Dosyada beş proje var; altıncı ışık oradaki "Sıradaki Durak"ı taşır. */
export const PROJECTS: Project[] = [
  {
    name: 'Tadimetre',
    about: 'Yorumlardan mekân öneren, yapay zekâ asistanlı canlı platform.',
    href: 'https://github.com/mertugur44/venue-review-platform',
    tech: ['Python/FastAPI', 'React', 'PostgreSQL'],
  },
  {
    name: 'Finansal Analiz & AI Platformu',
    about: 'Piyasa takibi ve yapay zekâ asistanı sunan bitirme projesi.',
    href: 'https://kriptotufan.com',
    tech: ['Java/Spring Boot', 'React', 'SQL Server'],
  },
  {
    name: 'MU Sigorta',
    about: 'Poliçe, ödeme ve hasarı tek yerden yöneten sigorta sistemi.',
    href: 'https://github.com/mertugur44/insurance-operations-reporting-system',
    tech: ['Java/Spring Boot', 'Oracle', 'Spring AI'],
  },
  {
    name: 'Finansal Haber Sınıflandırma',
    about: '4.845 haberi sınıflandıran, makaleye dönüşen NLP projesi.',
    href: 'https://github.com/mertugur44/financial-news-nlp-classification',
    tech: ['Python', 'TensorFlow', 'Scikit-learn'],
  },
  {
    name: 'DietCok',
    about: "Sorgu süresini 10,6 ms'den 0,1 ms'ye indirdiğim kalori takip uygulaması.",
    href: 'https://github.com/mertugur44/dietcok-aspnet-core-calorie-tracker',
    tech: ['C#', 'ASP.NET Core', 'SQL Server'],
  },
  {
    name: 'Sıradaki Durak',
    about: 'İyi bir ekip ve çözülecek güzel problemler arıyorum.',
    tech: ['Open to Work'],
  },
];

/** Gezegenlerin yanındaki yetenekler (sıra renklerin sırasıdır). */
export interface Skill {
  field: string;
  items: string[];
}

export const SKILLS: Skill[] = [
  { field: 'Backend', items: ['Java', 'Spring Boot', 'Python', 'FastAPI', 'C#', 'ASP.NET Core'] },
  { field: 'Veritabanı', items: ['SQL Server', 'PostgreSQL', 'Oracle PL/SQL', 'MySQL'] },
  { field: 'Yapay Zekâ', items: ['RAG', 'AI Agents', 'LLM Fine-Tuning', 'TensorFlow'] },
  { field: 'Frontend', items: ['React', 'Next.js', 'TypeScript', 'Tailwind CSS'] },
  { field: 'Test', items: ['Playwright', 'Pytest', 'JUnit'] },
  { field: 'DevOps', items: ['Docker', 'GitHub Actions'] },
];

export interface Contact {
  id: 'linkedin' | 'github' | 'mail';
  /** Ekran okuyucunun söylediği ad. */
  name: string;
  /** Üstüne gelince görünen küçük yazı. */
  hint: string;
  href: string;
}

/** Müze kapanınca plakanın altında kalan üç logo. */
export const CONTACT: Contact[] = [
  { id: 'linkedin', name: 'LinkedIn', hint: 'LinkedIn', href: 'https://www.linkedin.com/in/mertugur4416' },
  { id: 'github', name: 'GitHub', hint: 'GitHub', href: 'https://github.com/mertugur44' },
  { id: 'mail', name: 'E-posta: ugurmert323@gmail.com', hint: 'ugurmert323@gmail.com', href: 'mailto:ugurmert323@gmail.com' },
];
