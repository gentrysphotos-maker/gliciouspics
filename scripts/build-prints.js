#!/usr/bin/env node
/**
 * Generate one static HTML page per print in prints/<product-id>.html
 * directly from products.json so search engines and social crawlers
 * receive full per-print metadata, <h1>, image alt text, and JSON-LD
 * in the raw HTML response.
 *
 * Visual styles and shared markup are extracted from pages/product.html
 * so the existing design stays identical.
 */

const fs = require('fs');
const path = require('path');
const { CANONICAL_SITE_URL: SITE_URL } = require('../utils/site-config');

const ROOT = path.join(__dirname, '..');
const PRODUCTS_PATH = path.join(ROOT, 'products.json');
const PRODUCT_TEMPLATE_PATH = path.join(ROOT, 'pages', 'product.html');
const PRINTS_DIR = path.join(ROOT, 'prints');

const CATEGORY_LABELS = {
  underwater: 'Underwater',
  landscapes: 'Landscapes',
  'flora-fauna': 'Plants & Animals',
  nightscapes: 'Nightscapes',
  aerial: 'Aerial',
  travel: 'Travel',
  panoramas: 'Panoramas'
};

const CATEGORY_ALT_ADJECTIVES = {
  underwater: 'Underwater',
  landscapes: 'Landscape',
  'flora-fauna': 'Flora & Fauna',
  nightscapes: 'Nightscape',
  aerial: 'Aerial',
  travel: 'Travel',
  panoramas: 'Panoramic'
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function addTransform(url, transform) {
  const decodedUrl = decodeURIComponent(url);
  const index = decodedUrl.indexOf('/upload/');
  if (index !== -1) {
    return decodedUrl.slice(0, index + 8) + transform + '/' + decodedUrl.slice(index + 8);
  }
  return decodedUrl;
}

function getAllProducts(data) {
  return [
    ...(data.panoramas || []),
    ...(data.aerial || []),
    ...(data.standard || [])
  ];
}

function getPriceBounds(product) {
  const prices = [];
  if (product.pricing) {
    for (const sizes of Object.values(product.pricing)) {
      for (const price of Object.values(sizes)) {
        if (typeof price === 'number' && Number.isFinite(price)) {
          prices.push(price);
        }
      }
    }
  }
  if (prices.length === 0) {
    const fallback = Number(product.startingPrice || 0);
    return { lowPrice: fallback, highPrice: fallback, offerCount: 1 };
  }
  return {
    lowPrice: Math.min(...prices),
    highPrice: Math.max(...prices),
    offerCount: prices.length
  };
}

function getSeoTitle(product) {
  if (typeof product.seoTitle === 'string' && product.seoTitle.trim()) {
    return product.seoTitle.trim();
  }
  return `${product.title} | Hawaii Wall Art | G.licious Pics`;
}

function getSeoDescription(product) {
  if (typeof product.seoDescription === 'string' && product.seoDescription.trim()) {
    return product.seoDescription.trim();
  }
  if (typeof product.description === 'string' && product.description.trim()) {
    return product.description.trim();
  }
  return `Fine art photography print of ${product.title} by G.licious Pics.`;
}

function getDescriptiveAlt(product) {
  if (typeof product.imageAlt === 'string' && product.imageAlt.trim()) {
    return product.imageAlt.trim();
  }
  const adj = CATEGORY_ALT_ADJECTIVES[product.category] || 'Fine Art';
  return `${product.title} — ${adj} fine art photography print by G.licious Pics`;
}

function buildThumbUrls(product) {
  const seen = new Set();
  const urls = [product.images.hero, ...(product.images.thumbnails || [])];
  return urls.filter((url) => {
    if (!url || seen.has(url)) return false;
    seen.add(url);
    return true;
  });
}

function extractProductSections(templateHtml) {
  const styleMatch = templateHtml.match(/<style>[\s\S]*?<\/style>/i);
  if (!styleMatch) {
    throw new Error('Could not find <style> block in pages/product.html');
  }

  const fieldsMatch = templateHtml.match(
    /<!-- Dropdowns -->[\s\S]*?<\/div><!-- \/product-accordions -->/i
  );
  if (!fieldsMatch) {
    throw new Error('Could not find product fields/accordions block in pages/product.html');
  }

  const suggestionsMatch = templateHtml.match(
    /<!-- YOU MIGHT ALSO LIKE -->[\s\S]*?(?=<\/main>)/i
  );
  if (!suggestionsMatch) {
    throw new Error('Could not find suggestions section in pages/product.html');
  }

  const lightboxMatch = templateHtml.match(
    /<div class="product-lightbox"[\s\S]*?<\/div>\s*(?=<footer)/i
  );
  if (!lightboxMatch) {
    throw new Error('Could not find lightbox block in pages/product.html');
  }

  const fieldsAndAccordionsBlock = fieldsMatch[0].replace(
    /href="\.\.\/index\.html#contact"/g,
    'href="/#contact"'
  );

  return {
    styleBlock: styleMatch[0],
    fieldsAndAccordionsBlock,
    suggestionsBlock: suggestionsMatch[0].trimEnd(),
    lightboxBlock: lightboxMatch[0].trimEnd()
  };
}

function renderPrintPage(product, sections) {
  const pageTitle = getSeoTitle(product);
  const seoDescription = getSeoDescription(product);
  const bodyDescription =
    (product.description && product.description.trim()) || seoDescription;
  const canonicalUrl = `${SITE_URL}/prints/${encodeURIComponent(product.id)}.html`;
  const shareImgUrl = addTransform(
    product.images.hero,
    'f_auto,q_auto,w_1200,h_630,c_fill'
  );
  const schemaImgUrl = addTransform(product.images.hero, 'f_auto,q_auto,w_1200');
  const isPano = product.format === 'panorama';
  const displayTransform = isPano ? 'f_auto,q_auto,w_2400' : 'f_auto,q_auto,w_1600';
  const mainImgUrl = addTransform(product.images.hero, displayTransform);
  const altText = getDescriptiveAlt(product);

  const { lowPrice, highPrice, offerCount } = getPriceBounds(product);
  const startingPriceText = `Starting at $${Number(product.startingPrice).toFixed(2)}`;

  const categorySlug = product.category || 'landscapes';
  const categoryLabel =
    CATEGORY_LABELS[categorySlug] ||
    categorySlug.charAt(0).toUpperCase() + categorySlug.slice(1);

  const formatClass = product.format ? ` format-${escapeHtml(product.format)}` : '';

  const thumbUrls = buildThumbUrls(product);
  const thumbsHtml = thumbUrls
    .map((url, idx) => {
      const thumbSrc = addTransform(url, 'f_auto,q_auto,c_fill,w_300,h_300');
      const activeClass = idx === 0 ? ' active' : '';
      return `          <div class="thumb${activeClass}">
            <img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(`${product.title} — view ${idx + 1}`)}" decoding="async" />
          </div>`;
    })
    .join('\n');

  const jsonLd = {
    '@context': 'https://schema.org/',
    '@type': 'Product',
    name: product.title,
    image: [schemaImgUrl],
    description: seoDescription,
    brand: {
      '@type': 'Brand',
      name: 'G.licious Pics'
    },
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'USD',
      lowPrice: lowPrice.toFixed(2),
      highPrice: highPrice.toFixed(2),
      offerCount: String(offerCount),
      price: lowPrice.toFixed(2),
      availability: 'https://schema.org/InStock',
      url: canonicalUrl
    }
  };
  const jsonLdScript = JSON.stringify(jsonLd, null, 2).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <link rel="preconnect" href="https://res.cloudinary.com" crossorigin />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(seoDescription)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400&family=Josefin+Sans:wght@200;300;400&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/css/style.css" />
  <script src="/js/cart.js"></script>
  ${sections.styleBlock}

  <!-- Open Graph / Facebook -->
  <meta property="og:type" content="product" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:title" content="${escapeHtml(pageTitle)}" />
  <meta property="og:description" content="${escapeHtml(seoDescription)}" />
  <meta property="og:image" content="${escapeHtml(shareImgUrl)}" />

  <!-- Twitter -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:url" content="${escapeHtml(canonicalUrl)}" />
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(seoDescription)}" />
  <meta name="twitter:image" content="${escapeHtml(shareImgUrl)}" />

  <!-- Product Structured Data -->
  <script type="application/ld+json">
${jsonLdScript}
  </script>
</head>
<body>
  <header class="site-header" id="site-header"></header>

  <main id="main-content" class="product-page" data-product-id="${escapeHtml(product.id)}">
    <div class="product-layout${formatClass}">

      <!-- LEFT: Image Column -->
      <div class="product-images">
        <div class="main-image-wrap" id="main-image-wrap">
          <img src="${escapeHtml(mainImgUrl)}" alt="${escapeHtml(altText)}" decoding="async" fetchpriority="high" />
        </div>

        <div class="thumbnails" id="thumbnails">
${thumbsHtml}
        </div>

        <p class="product-description" id="product-description">${escapeHtml(bodyDescription)}</p>
      </div>

      <!-- RIGHT: Product Info Column -->
      <div class="product-info">
        <div class="breadcrumbs" id="breadcrumbs"><a href="/">Home</a><span class="breadcrumbs-separator"> / </span><a href="/#galleries">Shop</a><span class="breadcrumbs-separator"> / </span><a href="/pages/${escapeHtml(categorySlug)}.html">${escapeHtml(categoryLabel)}</a><span class="breadcrumbs-separator"> / </span><span class="breadcrumbs-current">${escapeHtml(product.title)}</span></div>
        <span class="product-eyebrow">Fine Art Print</span>
        <h1 class="product-title" id="product-title">${escapeHtml(product.title)}</h1>

        <!-- Price -->
        <div class="product-price" id="product-price">${escapeHtml(startingPriceText)}</div>

        ${sections.fieldsAndAccordionsBlock}

      </div>

    </div>

    ${sections.suggestionsBlock}
  </main>

  ${sections.lightboxBlock}

  <footer class="site-footer"></footer>

  <script src="/js/main.js"></script>
  <script src="/js/product.js"></script>
</body>
</html>
`;
}

function main() {
  const productsData = JSON.parse(fs.readFileSync(PRODUCTS_PATH, 'utf8'));
  const templateHtml = fs.readFileSync(PRODUCT_TEMPLATE_PATH, 'utf8');
  const sections = extractProductSections(templateHtml);

  fs.mkdirSync(PRINTS_DIR, { recursive: true });

  const allProducts = getAllProducts(productsData);
  const expectedFiles = new Set();

  for (const product of allProducts) {
    const fileName = `${product.id}.html`;
    expectedFiles.add(fileName);
    const outPath = path.join(PRINTS_DIR, fileName);
    const html = renderPrintPage(product, sections);
    fs.writeFileSync(outPath, html, 'utf8');
  }

  // Remove stale generated print pages if any product ID was removed from products.json
  for (const existing of fs.readdirSync(PRINTS_DIR)) {
    if (existing.endsWith('.html') && !expectedFiles.has(existing)) {
      fs.unlinkSync(path.join(PRINTS_DIR, existing));
    }
  }

  console.log(`Generated ${allProducts.length} static print page(s) in prints/`);
}

if (require.main === module) {
  main();
}

module.exports = {
  extractProductSections,
  getDescriptiveAlt,
  getSeoDescription,
  getSeoTitle,
  renderPrintPage
};
