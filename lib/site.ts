/**
 * Sitenin adresi; yalnız burada değişir. Alan adı alınınca tırnakların içine yazılır: 'https://alanadi.com'
 * Boşken site deneme yayınındadır: Vercel'in verdiği adres (o da yoksa yerel adres) kullanılır ve arama motorlarına kapalıdır.
 */
const ADDRESS: string = '';

/** Alan adı yazıldı mı? Yazılınca site arama motorlarına kendiliğinden açılır. */
export const LIVE = !!ADDRESS;

const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE = (ADDRESS || (vercel ? `https://${vercel}` : 'http://localhost:4310')).replace(/\/$/, '');
