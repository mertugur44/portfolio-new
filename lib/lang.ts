import type { Lang } from './content';

/** Seçilen dilin tarayıcıda saklandığı ad. */
const KEY = 'dil';

export const pathOf = (lang: Lang) => (lang === 'en' ? '/en' : '/');

export function remember(lang: Lang) {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // saklama kapalıysa seçim yalnız bu ziyarette geçerlidir
  }
}

/** Türkçe sayfanın başındaki betik: daha önce İngilizce seçilmişse sayfa çizilmeden /en açılır. Sonuna else eklenir. */
export const RECALL = `var d;try{d=localStorage.getItem('${KEY}')}catch(e){}if(d==='en')location.replace('/en'+location.search+location.hash);`;
