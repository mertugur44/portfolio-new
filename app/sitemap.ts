import type { MetadataRoute } from 'next';
import { LANGS } from '@/lib/content';
import { pathOf } from '@/lib/lang';
import { SITE } from '@/lib/site';

const urlOf = (lang: (typeof LANGS)[number]) => SITE + pathOf(lang);

export default function sitemap(): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(LANGS.map((l) => [l, urlOf(l)]));
  return LANGS.map((l) => ({ url: urlOf(l), alternates: { languages } }));
}
