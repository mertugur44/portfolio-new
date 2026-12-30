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

/** Işıkların vuruş sırasıyla. Dosyada beş proje var; altıncı ışık oradaki "Sıradaki Durak"ı taşır. */
export const PROJECTS = [
  'Tadimetre',
  'Finansal Analiz & AI Platformu',
  'MU Sigorta',
  'Finansal Haber Sınıflandırma',
  'DietCok',
  'Sıradaki Durak',
];
