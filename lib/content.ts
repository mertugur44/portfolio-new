/**
 * Sitedeki bütün metinler, iki dilde yan yana. Düz yazı iki dilde aynıdır; ayrı olanlar { tr, en } diye yazılır.
 * Bilgiler eski portfolyonun data.ts dosyasından ve sahibinin yazdıklarından gelir.
 */
export const LANGS = ['tr', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export type Text = string | Record<Lang, string>;
/** Metnin o dildeki hali. */
export const say = (text: Text, lang: Lang) => (typeof text === 'string' ? text : text[lang]);

/** Sekmenin adı, arama sonuçlarındaki ve paylaşımdaki açıklama, paylaşım görselinin anlatımı. */
export const META: { title: Text; description: Text; image: Text } = {
  title: { tr: 'Mert Uğur, Yazılım Mühendisi', en: 'Mert Uğur, Software Engineer' },
  description: {
    tr: 'Yazılım mühendisi Mert Uğur’un kaydırdıkça ilerleyen portfolyosu: deneyim, projeler, yetenekler, sertifikalar ve iletişim.',
    en: 'The scroll-driven portfolio of software engineer Mert Uğur: experience, projects, skills, certificates and contact.',
  },
  image: {
    tr: 'Müze duvarında altın çerçeveli bir Dünya tablosu; altında Mert Uğur, Yazılım Mühendisi yazıyor.',
    en: 'A gold-framed painting of the Earth on a museum wall; beneath it, Mert Uğur, Software Engineer.',
  },
};

/** Olmayan bir adres açılınca görünen sayfa. */
export const LOST = {
  title: { tr: 'Sayfa bulunamadı | Mert Uğur', en: 'Page not found | Mert Uğur' },
  line: { tr: 'Bu tablo burada değil', en: 'This painting isn’t here' },
  back: { tr: 'Girişe dön', en: 'Back to the entrance' },
} satisfies Record<string, Text>;

/** Sahnelerin üstünde altın tozundan toplanan kısa hikâye yazıları, filmdeki sırasıyla (yerleri lib/film/story.ts'te). */
export const STORY = {
  bulut: { tr: 'Dünyama hoş geldiniz', en: 'Welcome to my world' },
  merak: { tr: 'Önce merak vardı', en: 'First, there was curiosity' },
  // bölünmez boşluk: dikey ekranda "o an geldi" bir arada kalır
  an: { tr: 'Derken o\u00a0an\u00a0geldi', en: 'Then came the moment' },
  isik: { tr: 'Her şey böyle başladı', en: 'This is how it all began' },
  renk: { tr: 'Fikirler renklendi', en: 'Ideas took on colour' },
  uzay: { tr: 'Ayaklar yerden kesildi', en: 'Feet off the ground' },
  elma: { tr: 'Peki ya hiç yaşanmasaydı?', en: 'But what if it had never happened?' },
} satisfies Record<string, Text>;
export type Tale = keyof typeof STORY;
/** Karşılama yazısının altındaki küçük satır; onunla gelir, onunla dağılır. */
export const UNDER = { bulut: { tr: 'Ben Mert Uğur', en: "I'm Mert Uğur" } } satisfies Partial<Record<Tale, Text>>;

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

/** Sitenin sahibi: ekran okuyucuda ve WebGL olmayan sayfada; duvardaki etiket boştur. */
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

/** Gözlem odasında havalanan sertifikalar (sıra lib/film/certificates.ts ile aynıdır). */
export interface Certificate {
  id: string;
  /** Belgede yazdığı gibi. */
  title: string;
  org: string;
  /** Ekran okuyucunun söylediği. */
  spoken: Text;
}

export const CERTIFICATES: Certificate[] = [
  { id: 'ibm', title: 'Artificial Intelligence Fundamentals', org: 'IBM SkillsBuild', spoken: { tr: 'Sertifika: Yapay Zekâ Temelleri. Veren kurum: IBM SkillsBuild.', en: 'Certificate: Artificial Intelligence Fundamentals. Issued by IBM SkillsBuild.' } },
  { id: 'sap', title: 'Executing Basic ERP Processes with SAP S/4HANA', org: 'SAP Learning', spoken: { tr: 'Sertifika: SAP S/4HANA ile Temel ERP Süreçlerinin Yürütülmesi. Veren kurum: SAP Learning.', en: 'Certificate: Executing Basic ERP Processes with SAP S/4HANA. Issued by SAP Learning.' } },
  { id: 'oracle', title: 'Databases for Developers: Next Level', org: 'Oracle Dev Gym', spoken: { tr: 'Sertifika: Geliştiriciler için Veritabanları, İleri Düzey. Veren kurum: Oracle Dev Gym.', en: 'Certificate: Databases for Developers: Next Level. Issued by Oracle Dev Gym.' } },
  { id: 'cisco', title: 'Introduction to Data Science', org: 'Cisco Networking Academy', spoken: { tr: 'Sertifika: Veri Bilimine Giriş. Veren kurum: Cisco Networking Academy.', en: 'Certificate: Introduction to Data Science. Issued by Cisco Networking Academy.' } },
  { id: 'hp', title: 'AI for Business Professionals', org: 'HP LIFE', spoken: { tr: 'Sertifika: İş Dünyası Profesyonelleri için Yapay Zekâ. Veren kurum: HP LIFE.', en: 'Certificate: AI for Business Professionals. Issued by HP LIFE.' } },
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
  /** Dil düğmesinin adı, geçilecek dildedir. */
  languages: { tr: 'Türkçe', en: 'English' },
  newTab: { tr: '(yeni sekmede açılır)', en: '(opens in a new tab)' },
  film: {
    tr: "Kirli beyaz bir müze duvarında, altında küçük, boş bir pirinç etiket olan altın çerçeveli Dünya tablosunun içine girilir; İngiltere'de ağacın altında okuyan Newton'un başına elma düşer. Elmanın parlak noktası karanlık bir atölyenin kepengindeki deliğe dönüşür; oradan giren beyaz ışık açılarak odada ilerler, prizmada altı renge ayrılır. Renkler karanlıktaki tuvale sırayla vurur ve odayı aydınlatır. Sonra kamera tuvalin içine dalar: renkler patlar ve kendimizi uzayda buluruz. Kamera hep geriye giderek altı gezegeni tek tek dolaşır: her birinin yanında bir yetenek alanı yazar, sıradaki yanımızdan geçip öne yerleşir. Sonunda altısı bir arada görünür. Sonra bu gökyüzüne, açık kubbeli bir gözlem odasından bakıldığı anlaşılır. Yerçekimi kalkar: önce kâğıtlar ve tüy, sonra kitaplar, şişe, kum saati ve fener, en son tabure ve halkalı küre havalanır. Onlarla birlikte aşağıdan beş çerçeveli sertifika yükselir, karşımızda durup okunur, sonra havadaki bütün eşyalarla birlikte yükselip açık kubbeden göğe çıkar. Oda loşlaşır, yıldız ışığı masada hiç kıpırdamadan duran elmada toplanır. Kamera ona yaklaşır, kırmızı kabuk ekranı kaplar. Geri çekilince elma yeniden Newton'un başındadır; oradan dalına yükselir, Newton ağacın altında kitabını okur, sonra her şey geri sarar: bulutlar, Dünya, çerçeve, duvar. Girişteki duvara dönülür: müze kapanmış, ışıklar sönmüş, tablonun sol yarısına örtü atılmıştır. Etiketin bir vidası düşer, etiket tek vidadan dik sarkar; arkasında saklı duran üç parlak pirinç logo ortaya çıkar.",
    en: "On an off-white museum wall, we enter a gold-framed painting of the Earth with a small blank brass label beneath it; in England, an apple falls on the head of Newton, who is reading under a tree. The bright spot on the apple becomes a hole in the shutter of a dark workshop; the white light coming through it widens across the room and splits into six colours in a prism. The colours strike a canvas in the dark one after another and light up the room. Then the camera dives into the canvas: the colours burst and we find ourselves in space. Always moving backwards, the camera visits six planets one by one, each with a field of skills written beside it, until all six are seen together. Then it turns out that we are looking at this sky from an observatory with an open dome. Gravity lets go: first the papers and the quill, then the books, the bottle, the hourglass and the lantern, and finally the stool and the armillary sphere float up. Five framed certificates rise with them from below, pause in front of us to be read, then rise on through the open dome into the sky, and everything else floats up and out with them. The room dims and starlight gathers on the apple, which has not moved from the desk. The camera closes in until its red skin fills the screen. As we pull back, the apple is on Newton's head again; it rises to its branch, Newton goes on reading under the tree, and everything rewinds: clouds, Earth, frame, wall. We are back at the first wall: the museum has closed, the lights are off and a sheet covers the left half of the painting. One screw of the label falls out and the label hangs upright from the other, revealing three bright brass logos hidden behind it.",
  },
} satisfies Record<string, Text>;
