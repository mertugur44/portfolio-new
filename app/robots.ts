import type { MetadataRoute } from 'next';
import { LIVE, SITE } from '@/lib/site';

/** Paylaşılan bağlantının önizlemesini hazırlayanlar; arama motoru değildirler, deneme yayınında da girebilirler. */
const PREVIEWS = ['LinkedInBot', 'Twitterbot', 'facebookexternalhit', 'WhatsApp', 'Slackbot', 'Discordbot', 'TelegramBot'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: LIVE ? { userAgent: '*', allow: '/' } : [{ userAgent: PREVIEWS, allow: '/' }, { userAgent: '*', disallow: '/' }],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
