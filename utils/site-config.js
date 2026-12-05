/**
 * Single source of truth for the site's canonical base URL.
 *
 * - CANONICAL_SITE_URL is used by static build scripts (prints, galleries,
 *   sitemap, robots.txt, and tests) so all generated canonical links, Open Graph
 *   URLs, JSON-LD URLs, and sitemap entries consistently use https://www.gliciouspics.com.
 * - SITE_URL is used at runtime by server.js, order emails, and preflight
 *   checks, allowing an environment override via SITE_URL when needed.
 */

const CANONICAL_SITE_URL = 'https://www.gliciouspics.com';
const CANONICAL_HOST = new URL(CANONICAL_SITE_URL).hostname;
const NON_WWW_HOST = CANONICAL_HOST.replace(/^www\./i, '');
const SITE_URL = (process.env.SITE_URL || CANONICAL_SITE_URL).replace(/\/+$/, '');

module.exports = {
  CANONICAL_SITE_URL,
  CANONICAL_HOST,
  NON_WWW_HOST,
  SITE_URL
};
