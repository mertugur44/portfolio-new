/**
 * Sitedeki bütün metinler, iki dilde yan yana. Düz yazı iki dilde aynıdır; ayrı olanlar { tr, en } diye yazılır.
 * Bilgiler eski portfolyonun data.ts dosyasından ve sahibinin yazdıklarından gelir.
 */
export const LANGS = ['tr', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export type Text = string | Record<Lang, string>;
/** Metnin o dildeki hali. */
export const say = (text: Text, lang: Lang) => (typeof text === 'string' ? text : text[lang]);

/** Sekmenin adı, arama sonuçlarındaki açıklama. */
export const META: { title: Text; description: Text } = {
  title: 'Mert Uğur',
  description: {
    tr: 'Mert Uğur, yazılım mühendisi. Kişisel portfolyo.',
    en: 'Mert Uğur, software engineer. Personal portfolio.',
  },
};

/** Işık yolundaki duraklar. */
export interface Station {
  place: Text;
  label: Text;
  period: Text;
  notes: Text[];
}

const INTERNSHIP = { tr: 'Staj', en: 'Internship' };

export const STATIONS: Station[] = [
  {
    place: 'HAWK',
    label: INTERNSHIP,
    period: { tr: 'Ağustos – Eylül 2025', en: 'August – September 2025' },
    notes: [
      { tr: 'E-ticaret uygulaması geliştirdim ve test ettim', en: 'Built and tested an e-commerce application' },
      { tr: 'Ürün, stok ve sipariş yönetimi', en: 'Product, stock and order management' },
      { tr: 'PHP, JavaScript ve MySQL', en: 'PHP, JavaScript and MySQL' },
    ],
  },
  {
    place: 'VAKKO',
    label: INTERNSHIP,
    period: { tr: 'Temmuz – Ağustos 2026', en: 'July – August 2026' },
    notes: [
      { tr: '3 markanın web ve mobil kanallarında 50+ test', en: '50+ tests across web and mobile channels of 3 brands' },
      { tr: 'Sipariş, ürün ve ödeme kayıtlarının doğrulanması', en: 'Validation of order, product and payment records' },
      'SAP Commerce Backoffice',
    ],
  },
  {
    place: { tr: 'İstanbul Beykent Üniversitesi', en: 'Istanbul Beykent University' },
    label: { tr: 'Mezuniyet', en: 'Graduation' },
    period: { tr: 'Eylül 2022 – Eylül 2026', en: 'September 2022 – September 2026' },
    notes: [
      { tr: 'Yazılım Mühendisliği, 3.61 ortalama', en: 'Software Engineering, GPA 3.61' },
      { tr: 'FinTech ve yapay zekâ üzerine makale', en: 'Paper on FinTech and artificial intelligence' },
      { tr: 'Çağrı Temel Özel Ödülü', en: 'Çağrı Temel Special Award' },
    ],
  },
];

/** Girişteki ve kapanıştaki pirinç plaka. */
export const PLAQUE: { name: string; role: Text } = { name: 'Mert Uğur', role: { tr: 'Yazılım Mühendisi', en: 'Software Engineer' } };

export interface Project {
  name: Text;
  about: Text;
  tech: Text[];
  /** Başlığın açtığı adres; yoksa başlık düz yazıdır. */
  href?: string;
}

/** Işıkların vuruş sırasıyla. Beş proje var; altıncı ışık "Sıradaki Durak"ı taşır. */
export const PROJECTS: Project[] = [
  {
    name: 'Tadimetre',
    about: {
      tr: 'Yorumlardan mekân öneren, yapay zekâ asistanlı canlı platform.',
      en: 'Live platform with an AI assistant that recommends venues from reviews.',
    },
    href: 'https://github.com/mertugur44/venue-review-platform',
    tech: ['Python/FastAPI', 'React', 'PostgreSQL'],
  },
  {
    name: { tr: 'Finansal Analiz & AI Platformu', en: 'Financial Analysis & AI Platform' },
    about: {
      tr: 'Piyasa takibi ve yapay zekâ asistanı sunan bitirme projesi.',
      en: 'Graduation project with market tracking and an AI assistant.',
    },
    href: 'https://kriptotufan.com',
    tech: ['Java/Spring Boot', 'React', 'SQL Server'],
  },
  {
    name: 'MU Sigorta',
    about: {
      tr: 'Poliçe, ödeme ve hasarı tek yerden yöneten sigorta sistemi.',
      en: 'Insurance system managing policies, payments and claims in one place.',
    },
    href: 'https://github.com/mertugur44/insurance-operations-reporting-system',
    tech: ['Java/Spring Boot', 'Oracle', 'Spring AI'],
  },
  {
    name: { tr: 'Finansal Haber Sınıflandırma', en: 'Financial News Classification' },
    about: {
      tr: '4.845 haberi sınıflandıran, makaleye dönüşen NLP projesi.',
      en: 'NLP project classifying 4,845 news items, turned into a paper.',
    },
    href: 'https://github.com/mertugur44/financial-news-nlp-classification',
    tech: ['Python', 'TensorFlow', 'Scikit-learn'],
  },
  {
    name: 'DietCok',
    about: {
      tr: "Sorgu süresini 10,6 ms'den 0,1 ms'ye indirdiğim kalori takip uygulaması.",
      en: 'Calorie tracking app; I cut query time from 10.6 ms to 0.1 ms.',
    },
    href: 'https://github.com/mertugur44/dietcok-aspnet-core-calorie-tracker',
    tech: ['C#', 'ASP.NET Core', 'SQL Server'],
  },
  {
    name: { tr: 'Sıradaki Durak', en: 'Next Stop' },
    about: {
      tr: 'İyi bir ekip ve çözülecek güzel problemler arıyorum.',
      en: 'Looking for a good team and interesting problems to solve.',
    },
    tech: [{ tr: 'Open to Work', en: 'Open to work' }],
  },
];

/** Gezegenlerin yanındaki yetenekler (sıra renklerin sırasıdır). */
export interface Skill {
  field: Text;
  items: string[];
}

export const SKILLS: Skill[] = [
  { field: 'Backend', items: ['Java', 'Spring Boot', 'Python', 'FastAPI', 'ASP.NET Core', 'Node.js', 'REST API', 'SOAP'] },
  { field: { tr: 'Veritabanı', en: 'Databases' }, items: ['SQL', 'PL/SQL', 'SQL Server', 'PostgreSQL', 'Oracle', 'MySQL', 'MongoDB'] },
  {
    field: { tr: 'Yapay Zekâ', en: 'AI' },
    items: ['LLM', 'RAG', 'AI Agents', 'LLM Fine-Tuning', 'Machine Learning', 'Deep Learning', 'NLP', 'Scikit-learn', 'TensorFlow'],
  },
  { field: 'Frontend', items: ['JavaScript', 'TypeScript', 'React'] },
  { field: { tr: 'Veri Analizi', en: 'Data Analysis' }, items: ['Pandas', 'Power BI', 'Excel', 'Google Analytics (GA4)'] },
  {
    field: { tr: 'Test ve Araçlar', en: 'Testing & Tools' },
    items: ['Git', 'GitHub Actions (CI/CD)', 'Docker', 'Postman', 'Jira', 'SAP Commerce Backoffice'],
  },
];

export interface Contact {
  id: 'linkedin' | 'github' | 'mail';
  /** Ekran okuyucunun söylediği ad. */
  name: Text;
  /** Üstüne gelince görünen küçük yazı. */
  hint: string;
  href: string;
}

/** Müze kapanınca plakanın altında kalan üç logo. */
export const CONTACT: Contact[] = [
  { id: 'linkedin', name: 'LinkedIn', hint: 'LinkedIn', href: 'https://www.linkedin.com/in/mertugur4416' },
  { id: 'github', name: 'GitHub', hint: 'GitHub', href: 'https://github.com/mertugur44' },
  {
    id: 'mail',
    name: { tr: 'E-posta: ugurmert323@gmail.com', en: 'Email: ugurmert323@gmail.com' },
    hint: 'ugurmert323@gmail.com',
    href: 'mailto:ugurmert323@gmail.com',
  },
];

/** Menüdeki dört bölüm. */
export const SECTIONS = [
  { id: 'deneyim', name: { tr: 'Deneyim', en: 'Experience' } },
  { id: 'projeler', name: { tr: 'Projeler', en: 'Projects' } },
  { id: 'yetenekler', name: { tr: 'Yetenekler', en: 'Skills' } },
  { id: 'iletisim', name: { tr: 'İletişim', en: 'Contact' } },
] as const satisfies readonly { id: string; name: Text }[];
export type Section = (typeof SECTIONS)[number]['id'];

/** Düğmeler ve yalnız ekran okuyucunun duyduğu metinler. */
export const UI = {
  menu: { tr: 'Menü', en: 'Menu' },
  /** Dil düğmelerinin adı kendi dilindedir. */
  language: { tr: 'Dil', en: 'Language' },
  languages: { tr: 'Türkçe', en: 'English' },
  newTab: { tr: '(yeni sekmede açılır)', en: '(opens in a new tab)' },
  film: {
    tr: "Kirli beyaz bir müze duvarında, altında isim plakası olan altın çerçeveli Dünya tablosunun içine girilir; İngiltere'de ağacın altında okuyan Newton'un başına elma düşer. Elmanın parlak noktası karanlık bir atölyenin kepengindeki deliğe dönüşür; oradan giren beyaz ışık açılarak odada ilerler, prizmada altı renge ayrılır. Renkler karanlıktaki tuvale sırayla vurur ve odayı aydınlatır. Sonra kamera tuvalin içine dalar: renkler patlar ve kendimizi uzayda buluruz. Kamera hep geriye giderek altı gezegeni tek tek dolaşır: her birinin yanında bir yetenek alanı yazar, sıradaki yanımızdan geçip öne yerleşir. Sonunda altısı bir arada görünür. Sonra bu gökyüzüne, açık kubbeli bir gözlem odasından bakıldığı anlaşılır. Yerçekimi kalkar: önce kâğıtlar ve tüy, sonra kitaplar, şişe, kum saati ve fener, en son tabure, dolap ve halkalı küre havalanır. Oda loşlaşır, yıldız ışığı masada tek başına kalan elmada toplanır; o hiç kıpırdamaz. Kamera onun içine girer. Kabuktan geri çekilince elma Newton'un başından dalına döner, her şey hızla geri sarar: bulutlar, Dünya, çerçeve, duvar. Girişteki duvara dönülür: müze kapanmış, ışıklar sönmüş, tablonun sol yarısına örtü atılmıştır. İsim plakasının bir vidası düşer, plaka tek vidadan dik sarkar; arkasında saklı duran üç parlak pirinç logo ortaya çıkar.",
    en: "On an off-white museum wall, we enter a gold-framed painting of the Earth with a name plaque beneath it; in England, an apple falls on the head of Newton, who is reading under a tree. The bright spot on the apple becomes a hole in the shutter of a dark workshop; the white light coming through it widens across the room and splits into six colours in a prism. The colours strike a canvas in the dark one after another and light up the room. Then the camera dives into the canvas: the colours burst and we find ourselves in space. Always moving backwards, the camera visits six planets one by one, each with a field of skills written beside it, until all six are seen together. Then it turns out that we are looking at this sky from an observatory with an open dome. Gravity lets go: first the papers and the quill, then the books, the bottle, the hourglass and the lantern, and finally the stool, the cabinet and the armillary sphere float up. The room dims and starlight gathers on the apple left alone on the desk; it never moves. The camera goes inside it. As we pull back from its skin, the apple returns from Newton's head to its branch and everything rewinds: clouds, Earth, frame, wall. We are back at the first wall: the museum has closed, the lights are off and a sheet covers the left half of the painting. One screw of the name plaque falls out and the plaque hangs upright from the other, revealing three bright brass logos hidden behind it.",
  },
} satisfies Record<string, Text>;
