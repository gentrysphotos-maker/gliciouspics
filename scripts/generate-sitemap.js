const fs = require('fs');
const path = require('path');
const { CANONICAL_SITE_URL: SITE_URL } = require('../utils/site-config');

const rootDir = path.join(__dirname, '..');
const productsPath = path.join(rootDir, 'products.json');
const products = JSON.parse(fs.readFileSync(productsPath, 'utf8'));

const urls = [
  `${SITE_URL}/`,
  `${SITE_URL}/pages/underwater.html`,
  `${SITE_URL}/pages/landscapes.html`,
  `${SITE_URL}/pages/flora-fauna.html`,
  `${SITE_URL}/pages/nightscapes.html`,
  `${SITE_URL}/pages/aerial.html`,
  `${SITE_URL}/pages/travel.html`,
  `${SITE_URL}/pages/panoramas.html`,
  `${SITE_URL}/pages/showcase.html`,
  `${SITE_URL}/pages/faq.html`,
  `${SITE_URL}/pages/cart.html`,
  `${SITE_URL}/pages/privacy.html`,
  `${SITE_URL}/pages/terms.html`,
  `${SITE_URL}/pages/returns.html`
];

// Add panoramas
if (products.panoramas) {
  products.panoramas.forEach(p => {
    urls.push(`${SITE_URL}/prints/${encodeURIComponent(p.id)}.html`);
  });
}

// Add aerials
if (products.aerial) {
  products.aerial.forEach(p => {
    urls.push(`${SITE_URL}/prints/${encodeURIComponent(p.id)}.html`);
  });
}

// Add standards
if (products.standard) {
  products.standard.forEach(p => {
    urls.push(`${SITE_URL}/prints/${encodeURIComponent(p.id)}.html`);
  });
}

// Build XML
let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

urls.forEach(url => {
  // Escape XML characters (like &)
  const escapedUrl = url.replace(/&/g, '&amp;');
  xml += `  <url>\n    <loc>${escapedUrl}</loc>\n  </url>\n`;
});

xml += `</urlset>\n`;

fs.writeFileSync(path.join(rootDir, 'sitemap.xml'), xml, 'utf8');
console.log(`Generated sitemap.xml with ${urls.length} URLs successfully!`);
