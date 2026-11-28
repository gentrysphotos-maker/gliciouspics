const fs = require('fs');
const path = require('path');

const rootDir = path.join(__dirname, '..');
const templatesDir = path.join(rootDir, 'templates');
const pagesDir = path.join(rootDir, 'pages');
const printsDir = path.join(rootDir, 'prints');

const headerTemplate = fs.readFileSync(path.join(templatesDir, 'header.html'), 'utf8');
const footerTemplate = fs.readFileSync(path.join(templatesDir, 'footer.html'), 'utf8');

function compileLayout(filePath, dirName) {
  const isRoot = dirName === '';
  const isPrints = dirName === 'prints';
  const filename = path.basename(filePath);
  const useRootRelative = isPrints || filename === '404.html';
  let content = fs.readFileSync(filePath, 'utf8');
  content = content.replace(/\r\n/g, '\n');

  // Relative or root-relative prefix logic
  const pagesPrefix = useRootRelative ? '/pages/' : isRoot ? 'pages/' : '';
  const indexLink = useRootRelative ? '/' : isRoot ? 'index.html' : '../index.html';
  const aboutLink = useRootRelative ? '/#about' : isRoot ? '#about' : '../index.html#about';
  const contactLink = useRootRelative ? '/#contact' : isRoot ? '#contact' : '../index.html#contact';
  const shopFooterLink = useRootRelative ? '/#galleries' : isRoot ? '#galleries' : '../index.html#galleries';

  // Active status
  let homeActive = '';
  let shopActive = '';
  let showcaseActive = '';
  let cartActive = '';

  if (filename === 'index.html') {
    homeActive = 'active';
  } else if (filename === 'cart.html') {
    cartActive = 'active';
  } else if (filename === 'showcase.html') {
    showcaseActive = 'active';
  } else if (
    isPrints ||
    [
      'underwater.html',
      'landscapes.html',
      'flora-fauna.html',
      'nightscapes.html',
      'aerial.html',
      'travel.html',
      'panoramas.html',
      'product.html'
    ].includes(filename)
  ) {
    shopActive = 'active';
  }

  // Build header
  let headerHtml = headerTemplate
    .replace(/INDEX_LINK/g, indexLink)
    .replace(/ABOUT_LINK/g, aboutLink)
    .replace(/CONTACT_LINK/g, contactLink)
    .replace(/PAGES_PREFIX/g, pagesPrefix)
    .replace('HOME_ACTIVE', homeActive)
    .replace('SHOP_ACTIVE', shopActive)
    .replace('SHOWCASE_ACTIVE', showcaseActive)
    .replace('CART_ACTIVE', cartActive);

  // Build footer
  let footerHtml = footerTemplate
    .replace(/INDEX_LINK/g, indexLink)
    .replace(/ABOUT_LINK/g, aboutLink)
    .replace(/CONTACT_LINK/g, contactLink)
    .replace(/SHOP_FOOTER_LINK/g, shopFooterLink)
    .replace(/PAGES_PREFIX/g, pagesPrefix);

  // 1. Replace header
  // Matches <header class="site-header" id="site-header"> until </header> (including newline)
  const headerRegex = /<header class="site-header"[^>]*>([\s\S]*?)<\/header>/gi;
  if (headerRegex.test(content)) {
    content = content.replace(headerRegex, headerHtml);
  } else {
    // If not found, insert at body open
    const bodyOpenRegex = /(<body[^>]*>)/i;
    content = content.replace(bodyOpenRegex, `$1\n  ${headerHtml}`);
  }

  // 2. Replace footer
  const footerRegex = /<footer class="site-footer"([^>]*)>([\s\S]*?)<\/footer>/gi;
  if (footerRegex.test(content)) {
    content = content.replace(footerRegex, footerHtml);
  } else {
    // If not found, insert before body close
    content = content.replace('</body>', `\n  ${footerHtml}\n</body>`);
  }

  // 3. Microsoft Clarity — inject once in <head> on every page
  const claritySrc = useRootRelative ? '/js/clarity.js' : isRoot ? 'js/clarity.js' : '../js/clarity.js';
  content = content.replace(/\s*<!-- Microsoft Clarity -->\s*<script src="[^"]*js\/clarity\.js"><\/script>/g, '');
  content = content.replace(/\s*<script src="[^"]*js\/clarity\.js"><\/script>/g, '');
  if (/<\/head>/i.test(content)) {
    content = content.replace(
      /<\/head>/i,
      `  <!-- Microsoft Clarity -->\n  <script src="${claritySrc}"></script>\n</head>`
    );
  }

  // 4. Accessibility: Add skip to content link if not already present
  // Clean any old skip-to-content links first to avoid duplicates
  content = content.replace(/<a href="#main-content" class="skip-to-content">[\s\S]*?<\/a>\s*/gi, '');
  
  const skipLink = `  <a href="#main-content" class="skip-to-content">Skip to content</a>`;
  const bodyOpenMatch = content.match(/(<body[^>]*>)/i);
  if (bodyOpenMatch) {
    const bodyOpenTag = bodyOpenMatch[1];
    content = content.replace(bodyOpenTag, `${bodyOpenTag}\n${skipLink}`);
  }

  // 5. Accessibility: Ensure <main> has id="main-content" without accumulating whitespace
  content = content.replace(/<main\s+([^>]*?)id="main-content"([^>]*?)>/gi, (_, before, after) => {
    const rest = `${before} ${after}`.replace(/\s+/g, ' ').trim();
    return rest ? `<main ${rest}>` : '<main>';
  });
  content = content.replace(/<main\s+id="main-content"\s*>/gi, '<main>');

  content = content.replace(/<main(\s+[^>]*?)?>/gi, (match, attrs) => {
    if (attrs) {
      const cleaned = attrs.replace(/\s+/g, ' ').trim();
      return cleaned ? `<main id="main-content" ${cleaned}>` : '<main id="main-content">';
    }
    return `<main id="main-content">`;
  });

  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`Updated layout for ${dirName ? dirName + '/' : ''}${filename}`);
}

// 1. Process root pages
const rootPages = ['index.html', '404.html'];
rootPages.forEach(file => {
  const filePath = path.join(rootDir, file);
  if (fs.existsSync(filePath)) {
    compileLayout(filePath, '');
  }
});

// 2. Process all pages in pages/ (except excluded files)
const excludedPages = ['production-readiness-review.html'];
const pageFiles = fs.readdirSync(pagesDir).filter(file => file.endsWith('.html') && !excludedPages.includes(file));

pageFiles.forEach(file => {
  const filePath = path.join(pagesDir, file);
  compileLayout(filePath, 'pages');
});

// 3. Process all generated product pages in prints/
if (fs.existsSync(printsDir)) {
  const printFiles = fs.readdirSync(printsDir).filter(file => file.endsWith('.html'));
  printFiles.forEach(file => {
    const filePath = path.join(printsDir, file);
    compileLayout(filePath, 'prints');
  });
}

console.log('Successfully completed building layouts for all pages!');
