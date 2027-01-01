/**
 * Sitenin adresi; yalnız burada değişir. Alan adı alınınca tırnakların içine yazılır: 'https://alanadi.com'
 * Boşken Vercel'in verdiği adres, o da yoksa yerel adres kullanılır.
 */
const ADDRESS = '';

const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE = (ADDRESS || (vercel ? `https://${vercel}` : 'http://localhost:4310')).replace(/\/$/, '');
