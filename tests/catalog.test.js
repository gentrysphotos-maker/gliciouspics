/**
 * Catalog integrity tests.
 *
 * Validates that products.json, the gallery HTML pages, and sitemap.xml
 * all describe the same set of products. These are pure file-reads — no
 * network, no secrets — so they're safe to run in CI on every commit.
 *
 * Run: npm test (or: node --test tests/catalog.test.js)
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const { CANONICAL_SITE_URL } = require('../utils/site-config');
const products = JSON.parse(fs.readFileSync(path.join(ROOT, 'products.json'), 'utf8'));

// Maps standard `category` field -> gallery HTML filename in pages/.
// Top-level buckets (panoramas, aerial) use their own gallery files.
const GALLERY_PAGE_BY_CATEGORY = {
  underwater: 'underwater.html',
  landscapes: 'landscapes.html',
  'flora-fauna': 'flora-fauna.html',
  nightscapes: 'nightscapes.html',
  travel: 'travel.html',
  aerial: 'aerial.html',
  panoramas: 'panoramas.html',
};

function allProducts() {
  return [
    ...(products.standard || []),
    ...(products.panoramas || []),
    ...(products.aerial || []),
  ];
}

function productsByCategory(category) {
  if (category === 'panoramas') return products.panoramas || [];
  if (category === 'aerial') return products.aerial || [];
  return (products.standard || []).filter((p) => p.category === category);
}

test('products.json: every product has the required fields', () => {
  for (const product of allProducts()) {
    assert.ok(product.id, `product missing id: ${JSON.stringify(product).slice(0, 80)}`);
    assert.ok(product.title, `product ${product.id} missing title`);
    assert.ok(product.category, `product ${product.id} missing category`);
    assert.ok(product.images, `product ${product.id} missing images`);
    assert.ok(product.images.hero, `product ${product.id} missing images.hero`);
    assert.ok(
      product.images.printImageUrl,
      `product ${product.id} missing images.printImageUrl (Prodigi cannot fulfill)`
    );
    assert.equal(
      typeof product.startingPrice,
      'number',
      `product ${product.id} startingPrice must be a number`
    );
    assert.ok(
      product.startingPrice > 0,
      `product ${product.id} startingPrice must be > 0`
    );
    assert.ok(product.pricing, `product ${product.id} missing pricing`);
    assert.ok(
      Object.keys(product.pricing).length > 0,
      `product ${product.id} has empty pricing`
    );
    for (const seoField of ['seoTitle', 'seoDescription', 'imageAlt']) {
      assert.equal(
        typeof product[seoField],
        'string',
        `product ${product.id} ${seoField} must be a string placeholder`
      );
    }
  }
});

test('products.json: pricing entries are positive numbers', () => {
  for (const product of allProducts()) {
    for (const [material, sizes] of Object.entries(product.pricing)) {
      for (const [size, price] of Object.entries(sizes)) {
        assert.equal(
          typeof price,
          'number',
          `${product.id} ${material}/${size}: price must be a number, got ${typeof price}`
        );
        assert.ok(
          Number.isFinite(price) && price > 0,
          `${product.id} ${material}/${size}: price must be > 0, got ${price}`
        );
      }
    }
  }
});

test('products.json: startingPrice matches the cheapest configured price', () => {
  for (const product of allProducts()) {
    const allPrices = Object.values(product.pricing)
      .flatMap((sizes) => Object.values(sizes))
      .filter((n) => typeof n === 'number');
    if (allPrices.length === 0) continue;
    const min = Math.min(...allPrices);
    assert.ok(
      product.startingPrice <= min + 0.001,
      `${product.id}: startingPrice (${product.startingPrice}) is higher than the cheapest price (${min})`
    );
  }
});

test('products.json: no duplicate product IDs', () => {
  const seen = new Map();
  for (const product of allProducts()) {
    if (seen.has(product.id)) {
      assert.fail(
        `Duplicate product id "${product.id}" (also in ${seen.get(product.id)})`
      );
    }
    seen.set(product.id, product.category);
  }
});

test('gallery HTML pages exist for every category in products.json', () => {
  const categoriesInUse = new Set(allProducts().map((p) => p.category));
  for (const category of categoriesInUse) {
    const file = GALLERY_PAGE_BY_CATEGORY[category];
    assert.ok(
      file,
      `No gallery page mapping for category "${category}". Add it to GALLERY_PAGE_BY_CATEGORY.`
    );
    const fullPath = path.join(ROOT, 'pages', file);
    assert.ok(fs.existsSync(fullPath), `Missing gallery page: pages/${file}`);
  }
});

test('every product is linked from its gallery HTML page', () => {
  const missing = [];
  for (const [category, fileName] of Object.entries(GALLERY_PAGE_BY_CATEGORY)) {
    const categoryProducts = productsByCategory(category);
    if (categoryProducts.length === 0) continue;
    const html = fs.readFileSync(path.join(ROOT, 'pages', fileName), 'utf8');
    for (const product of categoryProducts) {
      const link = `/prints/${product.id}.html`;
      if (!html.includes(link)) {
        missing.push(`${fileName} is missing link to ${product.id}`);
      }
    }
  }
  assert.deepEqual(
    missing,
    [],
    `Gallery/products.json drift:\n  - ${missing.join('\n  - ')}`
  );
});

test('every product has a static print page with raw-HTML SEO tags and JSON-LD', () => {
  const { getSeoTitle, getDescriptiveAlt } = require('../scripts/build-prints');
  const escapeHtml = (v) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const issues = [];
  for (const product of allProducts()) {
    const filePath = path.join(ROOT, 'prints', `${product.id}.html`);
    if (!fs.existsSync(filePath)) {
      issues.push(`missing prints/${product.id}.html`);
      continue;
    }
    const html = fs.readFileSync(filePath, 'utf8');
    const escapedTitle = escapeHtml(product.title);
    const expectedSeoTitle = escapeHtml(getSeoTitle(product));
    const expectedAlt = escapeHtml(getDescriptiveAlt(product));
    if (!html.includes(`<title>${expectedSeoTitle}</title>`)) {
      issues.push(`${product.id}: missing expected <title>`);
    }
    if ((expectedSeoTitle.match(/G\.licious Pics/g) || []).length > 1) {
      issues.push(`${product.id}: duplicate brand name in <title>`);
    }
    if (!html.includes(`<link rel="canonical" href="${CANONICAL_SITE_URL}/prints/${product.id}.html"`)) {
      issues.push(`${product.id}: missing canonical URL`);
    }
    if (!html.includes(`<meta property="og:url" content="${CANONICAL_SITE_URL}/prints/${product.id}.html"`)) {
      issues.push(`${product.id}: missing www og:url`);
    }
    if (!html.includes(`<meta name="twitter:url" content="${CANONICAL_SITE_URL}/prints/${product.id}.html"`)) {
      issues.push(`${product.id}: missing www twitter:url`);
    }
    if (!html.includes(`"url": "${CANONICAL_SITE_URL}/prints/${product.id}.html"`)) {
      issues.push(`${product.id}: missing www JSON-LD offer url`);
    }
    if (!html.includes('name="description"')) {
      issues.push(`${product.id}: missing meta description`);
    }
    if (!html.includes('property="og:image"') || !html.includes('name="twitter:image"')) {
      issues.push(`${product.id}: missing OG/Twitter image tags`);
    }
    if (!html.includes(`<h1 class="product-title" id="product-title">${escapedTitle}</h1>`)) {
      issues.push(`${product.id}: missing <h1> with print name`);
    }
    if (!html.includes(`alt="${expectedAlt}"`)) {
      issues.push(`${product.id}: missing descriptive alt text`);
    }
    if (!html.includes('"@type": "Product"') || !html.includes('"priceCurrency": "USD"') || !html.includes('"availability": "https://schema.org/InStock"')) {
      issues.push(`${product.id}: missing complete Product JSON-LD`);
    }
    if (
      !html.includes('href="/css/style.css"') ||
      !html.includes('href="/favicon.svg"') ||
      !html.includes('src="/js/cart.js"') ||
      !html.includes('src="/js/product.js"') ||
      !html.includes('href="/pages/cart.html"')
    ) {
      issues.push(`${product.id}: missing root-relative asset or cart links`);
    }
    if (html.includes('href="../') || html.includes('src="../')) {
      issues.push(`${product.id}: contains relative ../ asset or page link`);
    }
  }
  assert.deepEqual(issues, [], `Static print page issues:\n  - ${issues.join('\n  - ')}`);
});

test('sitemap.xml contains an entry for every product', () => {
  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const missing = [];
  for (const product of allProducts()) {
    const url = `${CANONICAL_SITE_URL}/prints/${product.id}.html`;
    if (!sitemap.includes(url)) {
      missing.push(product.id);
    }
  }
  assert.deepEqual(
    missing,
    [],
    `sitemap.xml is missing ${missing.length} product URL(s):\n  - ${missing.join('\n  - ')}`
  );
});

test('sitemap.xml contains all gallery + static pages', () => {
  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const required = [
    '/pages/underwater.html',
    '/pages/landscapes.html',
    '/pages/flora-fauna.html',
    '/pages/nightscapes.html',
    '/pages/aerial.html',
    '/pages/travel.html',
    '/pages/panoramas.html',
    '/pages/faq.html',
    '/pages/privacy.html',
    '/pages/terms.html',
    '/pages/returns.html',
  ];
  for (const urlSuffix of required) {
    assert.ok(
      sitemap.includes(urlSuffix),
      `sitemap.xml missing entry for ${urlSuffix}`
    );
  }
});

test('build-prints uses custom seoTitle, seoDescription, and imageAlt when set, keeping short name in h1 and JSON-LD name', () => {
  const { extractProductSections, renderPrintPage } = require('../scripts/build-prints');
  const templateHtml = fs.readFileSync(path.join(ROOT, 'pages', 'product.html'), 'utf8');
  const sections = extractProductSections(templateHtml);

  const sample = {
    id: 'test-honu-print',
    title: 'Hidden Honu',
    category: 'underwater',
    format: 'standard',
    description: 'Short body description of a Hawaiian green sea turtle.',
    seoTitle: 'Hawaiian Green Sea Turtle Fine Art Print | Ocean Wall Art | G.licious Pics',
    seoDescription: 'Museum-quality underwater wall art print of a Hawaiian green sea turtle resting on coral.',
    imageAlt: 'Hawaiian green sea turtle resting beneath a coral ledge in clear Oahu ocean water',
    startingPrice: 50,
    images: {
      hero: 'https://res.cloudinary.com/dbqfibadw/image/upload/v1/gliciouspics/underwater/test.jpg',
      thumbnails: []
    },
    pricing: { 'Lustre Paper': { '12x18': 50 } }
  };

  const html = renderPrintPage(sample, sections);
  assert.ok(html.includes(`<title>${sample.seoTitle}</title>`));
  assert.ok(html.includes(`<meta property="og:title" content="${sample.seoTitle}" />`));
  assert.ok(html.includes(`<meta name="twitter:title" content="${sample.seoTitle}" />`));
  assert.ok(html.includes(`<meta name="description" content="${sample.seoDescription}" />`));
  assert.ok(html.includes(`<meta property="og:description" content="${sample.seoDescription}" />`));
  assert.ok(html.includes(`<meta name="twitter:description" content="${sample.seoDescription}" />`));
  assert.ok(html.includes(`alt="${sample.imageAlt}"`));
  assert.ok(html.includes(`<h1 class="product-title" id="product-title">${sample.title}</h1>`));
  assert.ok(html.includes(`"name": "${sample.title}"`));
  assert.ok(html.includes(`"description": "${sample.seoDescription}"`));
});

test('build-prints falls back to default title, description, and alt when SEO fields are empty or missing', () => {
  const { extractProductSections, renderPrintPage } = require('../scripts/build-prints');
  const templateHtml = fs.readFileSync(path.join(ROOT, 'pages', 'product.html'), 'utf8');
  const sections = extractProductSections(templateHtml);

  const sample = {
    id: 'test-honu-print',
    title: 'Hidden Honu',
    category: 'underwater',
    format: 'standard',
    description: 'Short body description of a Hawaiian green sea turtle.',
    seoTitle: '',
    seoDescription: '   ',
    startingPrice: 50,
    images: {
      hero: 'https://res.cloudinary.com/dbqfibadw/image/upload/v1/gliciouspics/underwater/test.jpg',
      thumbnails: []
    },
    pricing: { 'Lustre Paper': { '12x18': 50 } }
  };

  const html = renderPrintPage(sample, sections);
  assert.ok(html.includes('<title>Hidden Honu | Hawaii Wall Art | G.licious Pics</title>'));
  assert.ok(html.includes(`<meta name="description" content="${sample.description}" />`));
  assert.ok(html.includes('alt="Hidden Honu — Underwater fine art photography print by G.licious Pics"'));
  assert.ok(html.includes(`"description": "${sample.description}"`));
});

test('homepage, gallery pages, and robots.txt use canonical www.gliciouspics.com URLs', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes(`<link rel="canonical" href="${CANONICAL_SITE_URL}/" />`));
  assert.ok(indexHtml.includes(`<meta property="og:url" content="${CANONICAL_SITE_URL}/" />`));
  assert.ok(indexHtml.includes(`<meta property="twitter:url" content="${CANONICAL_SITE_URL}/" />`));

  for (const [category, fileName] of Object.entries(GALLERY_PAGE_BY_CATEGORY)) {
    const galleryHtml = fs.readFileSync(path.join(ROOT, 'pages', fileName), 'utf8');
    assert.ok(
      galleryHtml.includes(`<link rel="canonical" href="${CANONICAL_SITE_URL}/pages/${category}.html" />`),
      `${fileName}: missing www canonical URL`
    );
    assert.ok(
      galleryHtml.includes(`<meta property="og:url" content="${CANONICAL_SITE_URL}/pages/${category}.html" />`),
      `${fileName}: missing www og:url`
    );
    assert.ok(
      galleryHtml.includes(`<meta property="twitter:url" content="${CANONICAL_SITE_URL}/pages/${category}.html" />`),
      `${fileName}: missing www twitter:url`
    );
  }

  const robotsTxt = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
  assert.ok(robotsTxt.includes(`Sitemap: ${CANONICAL_SITE_URL}/sitemap.xml`));
});

test('cart.html has noindex, follow and is excluded from sitemap.xml', () => {
  const cartHtml = fs.readFileSync(path.join(ROOT, 'pages', 'cart.html'), 'utf8');
  assert.ok(cartHtml.includes('<meta name="robots" content="noindex, follow" />'));

  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  assert.ok(!sitemap.includes('/pages/cart.html'), 'sitemap.xml should not list cart.html');
});

test('homepage has updated SEO title, description, canonical, and hidden coming-soon banner', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const expectedTitle = 'Hawaii Fine Art Photography Prints &amp; Wall Art | G.licious Pics';
  const expectedDesc =
    'Hawaiʻi fine art photography prints: underwater, landscapes, aerials and nightscapes on lustre paper or metal. Shop wall art by Gentry, G.licious Pics.';

  assert.ok(indexHtml.includes(`<title>${expectedTitle}</title>`));
  assert.ok(indexHtml.includes(`<meta property="og:title" content="${expectedTitle}" />`));
  assert.ok(indexHtml.includes(`<meta property="twitter:title" content="${expectedTitle}" />`));
  assert.ok(indexHtml.includes(`content="${expectedDesc}"`));
  assert.ok(indexHtml.includes(`<meta property="og:description" content="${expectedDesc}" />`));
  assert.ok(indexHtml.includes(`<meta property="twitter:description" content="${expectedDesc}" />`));
  assert.ok(indexHtml.includes(`<link rel="canonical" href="${CANONICAL_SITE_URL}/" />`));
  assert.ok(indexHtml.includes('<!-- CUSTOMER PHOTOS PREVIEW'));
  assert.ok(indexHtml.includes('class="home-showcase-section"'));
});

test('all generated HTML pages point Home and logo links to "/" instead of index.html', () => {
  const htmlFiles = [
    path.join(ROOT, 'index.html'),
    path.join(ROOT, '404.html'),
    ...fs.readdirSync(path.join(ROOT, 'pages'))
      .filter((f) => f.endsWith('.html') && f !== 'production-readiness-review.html')
      .map((f) => path.join(ROOT, 'pages', f)),
    ...fs.readdirSync(path.join(ROOT, 'prints'))
      .filter((f) => f.endsWith('.html'))
      .map((f) => path.join(ROOT, 'prints', f))
  ];

  const bad = [];
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    if (
      html.includes('href="index.html"') ||
      html.includes('href="../index.html"') ||
      html.includes('href="/index.html"')
    ) {
      bad.push(path.relative(ROOT, file));
    }
  }
  assert.deepEqual(bad, [], `Found index.html link in:\n  - ${bad.join('\n  - ')}`);
});
