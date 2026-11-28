/* G.licious Pics — Customer Wall Showcase & Lightbox JavaScript */

(function () {
  'use strict';

  let showcaseItems = [];
  let currentFilteredList = [];
  let activeFilter = 'all';
  let currentModalReviewIndex = 0;
  let currentModalPhotoIndex = 0;

  // DOM Elements
  const gridEl = document.getElementById('showcase-grid');
  const filterBtns = document.querySelectorAll('#showcase-filters .filter-btn');
  const modalEl = document.getElementById('showcase-modal');
  const modalCloseBtn = document.getElementById('showcase-modal-close');
  const modalImg = document.getElementById('modal-img');
  const modalPhotoCounter = document.getElementById('modal-photo-counter');
  const modalPrevBtn = document.getElementById('showcase-modal-prev');
  const modalNextBtn = document.getElementById('showcase-modal-next');
  const modalThumbsEl = document.getElementById('modal-thumbs');
  const modalReviewFull = document.getElementById('modal-review-full');
  const modalCustomerName = document.getElementById('modal-customer-name');
  const modalCustomerLoc = document.getElementById('modal-customer-loc');
  const modalPrintTitle = document.getElementById('modal-print-title');
  const modalMedium = document.getElementById('modal-medium');
  const modalSize = document.getElementById('modal-size');
  const modalRoomType = document.getElementById('modal-room-type');
  const modalShopBtn = document.getElementById('modal-shop-btn');

  // Submit modal elements
  const submitModalEl = document.getElementById('submit-modal');
  const openSubmitModalBtn = document.getElementById('open-submit-modal-btn');
  const openSubmitModalBtn2 = document.getElementById('open-submit-modal-btn-2');
  const closeSubmitModalBtn = document.getElementById('submit-modal-close');
  const copyEmailBtn = document.getElementById('btn-copy-email');

  async function initShowcase() {
    setupSubmitModal();

    if (gridEl) {
      await loadData();
      setupFilters();
      setupModalEvents();
      renderGrid();
    }
  }

  async function loadData() {
    try {
      const isPagesDir = window.location.pathname.includes('/pages/');
      const jsonPath = isPagesDir ? '../showcase.json' : 'showcase.json';
      const res = await fetch(jsonPath);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      showcaseItems = await res.json();
    } catch (err) {
      console.warn('Could not load showcase.json via fetch, using embedded fallback.', err);
      showcaseItems = getEmbeddedFallback();
    }
    currentFilteredList = [...showcaseItems];
  }

  function setupFilters() {
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        filterBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeFilter = btn.getAttribute('data-filter') || 'all';
        applyFilter();
      });
    });
  }

  function applyFilter() {
    if (activeFilter === 'all') {
      currentFilteredList = [...showcaseItems];
    } else if (activeFilter === 'metal') {
      currentFilteredList = showcaseItems.filter(
        (i) => i.medium && i.medium.toLowerCase().includes('metal')
      );
    } else if (activeFilter === 'paper' || activeFilter === 'lustre') {
      currentFilteredList = showcaseItems.filter(
        (i) => i.medium && (i.medium.toLowerCase().includes('paper') || i.medium.toLowerCase().includes('lustre'))
      );
    } else {
      currentFilteredList = showcaseItems.filter((i) => i.roomType === activeFilter);
    }
    renderGrid();
  }

  function getItemImages(item) {
    if (item.images && Array.isArray(item.images) && item.images.length > 0) {
      return item.images;
    }
    if (item.image) {
      return [item.image];
    }
    return [];
  }

  function resolveLink(link) {
    if (!link) return '#';
    const path = window.location.pathname;
    const inSubdir = path.includes('/pages/') || path.includes('/prints/');
    if (link.includes('.html')) {
      if (path.includes('/pages/')) {
        return link.replace(/^pages\//, '');
      }
      if (path.includes('/prints/')) {
        return '../pages/' + link.replace(/^pages\//, '');
      }
      return link.startsWith('pages/') ? link : `pages/${link}`;
    }
    // Product slug
    return inSubdir
      ? `../prints/${encodeURIComponent(link)}.html`
      : `prints/${encodeURIComponent(link)}.html`;
  }

  function renderGrid() {
    if (!gridEl) return;

    if (currentFilteredList.length === 0) {
      gridEl.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 4rem 1rem; color: var(--muted);">
          <p style="font-size: 1.1rem; margin-bottom: 0.5rem; font-family: var(--font-display);">No customer wall photos found in this category.</p>
          <p style="font-size: 0.85rem;">Try selecting "All Rooms" or submitting your space below!</p>
        </div>
      `;
      return;
    }

    gridEl.innerHTML = currentFilteredList
      .map((item, idx) => {
        const images = getItemImages(item);
        const coverImg = images[0] || '';
        const multiCount = images.length;
        const shopUrl = resolveLink(item.productId);
        const shopLabel = item.productId.includes('landscapes')
          ? 'Browse Landscapes →'
          : item.productId.includes('.html')
          ? `Browse ${item.printTitle} →`
          : 'Shop This Print →';

        return `
          <article class="showcase-card" data-index="${idx}">
            <div class="showcase-card-img-wrap" data-index="${idx}" tabindex="0" role="button" aria-label="View larger photos and full review for ${escapeHtml(item.printTitle)} in ${escapeHtml(item.roomLabel)}">
              <img src="${escapeHtml(coverImg)}" alt="${escapeHtml(item.printTitle)} displayed in collector's ${escapeHtml(item.roomLabel)}" loading="lazy" />
              <span class="showcase-card-badge">${escapeHtml(item.roomLabel)}</span>
              ${
                multiCount > 1
                  ? `<span class="showcase-multi-badge">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H8V4h12v12z"/></svg>
                      ${multiCount} Photos
                    </span>`
                  : ''
              }
              <div class="showcase-card-zoom-hint" aria-hidden="true">
                <span>🔍 View Gallery</span>
              </div>
            </div>

            <div class="showcase-card-body">
              <div class="showcase-stars" aria-label="${item.rating || 5} out of 5 stars">★★★★★</div>
              <blockquote class="showcase-quote">"${escapeHtml(item.quote)}"</blockquote>

              <div class="showcase-meta">
                <div class="showcase-collector">
                  <span>${escapeHtml(item.customerName || 'Verified Collector')}</span>
                  ${
                    item.verified
                      ? `<span class="showcase-verified">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
                          Verified Collector
                        </span>`
                      : ''
                  }
                </div>
                <div class="showcase-location">${escapeHtml(item.location || '')}</div>
                <div class="showcase-print-tag">
                  Featured: <strong>${escapeHtml(item.printTitle)}</strong> · ${escapeHtml(item.size)} ${escapeHtml(item.medium)}
                </div>
              </div>

              <div class="showcase-card-actions">
                <a href="${shopUrl}" class="showcase-buy-link">${shopLabel}</a>
                <button type="button" class="showcase-expand-btn" data-index="${idx}">Read Full Story</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    // Attach click listeners to cards
    gridEl.querySelectorAll('.showcase-card-img-wrap, .showcase-expand-btn').forEach((trigger) => {
      trigger.addEventListener('click', (e) => {
        const cardIndex = parseInt(trigger.getAttribute('data-index'), 10);
        if (!isNaN(cardIndex)) {
          openModal(cardIndex, 0);
        }
      });
      trigger.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const cardIndex = parseInt(trigger.getAttribute('data-index'), 10);
          if (!isNaN(cardIndex)) {
            openModal(cardIndex, 0);
          }
        }
      });
    });
  }

  function setupModalEvents() {
    if (modalCloseBtn) {
      modalCloseBtn.addEventListener('click', closeModal);
    }

    if (modalEl) {
      modalEl.addEventListener('click', (e) => {
        if (e.target === modalEl) {
          closeModal();
        }
      });
    }

    if (modalPrevBtn) {
      modalPrevBtn.addEventListener('click', () => navigatePhotos(-1));
    }

    if (modalNextBtn) {
      modalNextBtn.addEventListener('click', () => navigatePhotos(1));
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (submitModalEl && submitModalEl.classList.contains('active')) {
          submitModalEl.classList.remove('active');
          document.body.style.overflow = '';
          return;
        }
        if (modalEl && modalEl.classList.contains('active')) {
          closeModal();
          return;
        }
      }
      if (modalEl && modalEl.classList.contains('active')) {
        if (e.key === 'ArrowLeft') {
          navigatePhotos(-1);
        } else if (e.key === 'ArrowRight') {
          navigatePhotos(1);
        }
      }
    });
  }

  function openModal(reviewIndex, photoIndex = 0) {
    if (!currentFilteredList[reviewIndex]) return;
    currentModalReviewIndex = reviewIndex;
    currentModalPhotoIndex = photoIndex;
    const item = currentFilteredList[reviewIndex];
    const images = getItemImages(item);

    // Set text details
    if (modalReviewFull) modalReviewFull.textContent = item.fullReview || item.quote;
    if (modalCustomerName) modalCustomerName.textContent = item.customerName || 'Verified Collector';
    if (modalCustomerLoc) modalCustomerLoc.textContent = item.location;
    if (modalPrintTitle) modalPrintTitle.textContent = item.printTitle;
    if (modalMedium) modalMedium.textContent = item.medium;
    if (modalSize) modalSize.textContent = item.size;
    if (modalRoomType) modalRoomType.textContent = item.roomLabel;

    if (modalShopBtn) {
      modalShopBtn.href = resolveLink(item.productId);
      modalShopBtn.textContent = item.productId.includes('landscapes')
        ? 'Browse Landscapes →'
        : item.productId.includes('.html')
        ? `Browse ${item.printTitle} →`
        : `Shop "${item.printTitle}" Print →`;
    }

    // Render photo and gallery thumbnails
    updateModalPhoto(currentModalPhotoIndex, images, item);

    if (modalEl) {
      modalEl.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
  }

  function updateModalPhoto(photoIdx, images, item) {
    if (images.length === 0) return;
    currentModalPhotoIndex = (photoIdx + images.length) % images.length;
    const activeSrc = images[currentModalPhotoIndex];

    if (modalImg) {
      modalImg.style.opacity = '0.4';
      modalImg.src = activeSrc;
      modalImg.alt = `${item.printTitle} photo ${currentModalPhotoIndex + 1} of ${images.length} in ${item.roomLabel}`;
      setTimeout(() => {
        modalImg.style.opacity = '1';
      }, 50);
    }

    // Photo counter
    if (modalPhotoCounter) {
      if (images.length > 1) {
        modalPhotoCounter.style.display = 'block';
        modalPhotoCounter.textContent = `${currentModalPhotoIndex + 1} / ${images.length}`;
      } else {
        modalPhotoCounter.style.display = 'none';
      }
    }

    // Nav buttons
    if (modalPrevBtn && modalNextBtn) {
      if (images.length > 1 || currentFilteredList.length > 1) {
        modalPrevBtn.style.display = 'flex';
        modalNextBtn.style.display = 'flex';
      } else {
        modalPrevBtn.style.display = 'none';
        modalNextBtn.style.display = 'none';
      }
    }

    // Render thumbnail strip
    if (modalThumbsEl) {
      if (images.length > 1) {
        modalThumbsEl.style.display = 'flex';
        modalThumbsEl.innerHTML = images
          .map(
            (src, idx) => `
            <button class="showcase-modal-thumb ${idx === currentModalPhotoIndex ? 'active' : ''}" data-photo-idx="${idx}" type="button" aria-label="View photo ${idx + 1}">
              <img src="${escapeHtml(src)}" alt="Thumbnail ${idx + 1}" />
            </button>
          `
          )
          .join('');

        modalThumbsEl.querySelectorAll('.showcase-modal-thumb').forEach((thumbBtn) => {
          thumbBtn.addEventListener('click', () => {
            const pIdx = parseInt(thumbBtn.getAttribute('data-photo-idx'), 10);
            if (!isNaN(pIdx)) {
              updateModalPhoto(pIdx, images, item);
            }
          });
        });
      } else {
        modalThumbsEl.style.display = 'none';
        modalThumbsEl.innerHTML = '';
      }
    }
  }

  function closeModal() {
    if (!modalEl) return;
    modalEl.classList.remove('active');
    document.body.style.overflow = '';
  }

  function navigatePhotos(direction) {
    if (currentFilteredList.length === 0) return;
    const currentItem = currentFilteredList[currentModalReviewIndex];
    const images = getItemImages(currentItem);

    if (images.length > 1) {
      let nextPhotoIdx = currentModalPhotoIndex + direction;
      if (nextPhotoIdx >= 0 && nextPhotoIdx < images.length) {
        updateModalPhoto(nextPhotoIdx, images, currentItem);
        return;
      }
    }

    // If reached end of photos in current review, cycle to next/prev review
    let nextReviewIdx = currentModalReviewIndex + direction;
    if (nextReviewIdx < 0) {
      nextReviewIdx = currentFilteredList.length - 1;
    } else if (nextReviewIdx >= currentFilteredList.length) {
      nextReviewIdx = 0;
    }
    openModal(nextReviewIdx, 0);
  }

  function setupSubmitModal() {
    function openModal() {
      if (submitModalEl) {
        submitModalEl.classList.add('active');
        document.body.style.overflow = 'hidden';
      }
    }

    function closeModal() {
      if (submitModalEl) {
        submitModalEl.classList.remove('active');
        document.body.style.overflow = '';
      }
    }

    if (openSubmitModalBtn) {
      openSubmitModalBtn.addEventListener('click', openModal);
    }

    if (openSubmitModalBtn2) {
      openSubmitModalBtn2.addEventListener('click', openModal);
    }

    if (closeSubmitModalBtn) {
      closeSubmitModalBtn.addEventListener('click', closeModal);
    }

    if (submitModalEl) {
      submitModalEl.addEventListener('click', (e) => {
        if (e.target === submitModalEl) {
          closeModal();
        }
      });
    }

    if (copyEmailBtn) {
      copyEmailBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText('gentrysphotos@gmail.com');
          copyEmailBtn.textContent = 'Copied! ✓';
          copyEmailBtn.style.background = 'var(--accent)';
          copyEmailBtn.style.color = 'var(--black)';
          setTimeout(() => {
            copyEmailBtn.textContent = 'Copy Email';
            copyEmailBtn.style.background = '';
            copyEmailBtn.style.color = '';
          }, 2500);
        } catch (err) {
          console.error('Failed to copy email to clipboard', err);
        }
      });
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function getEmbeddedFallback() {
    return [
      {
        id: 'san-diego-bedroom-memories',
        productId: 'landscapes.html',
        printTitle: 'Memories of My Dad',
        category: 'landscapes',
        medium: 'Chromaluxe Metal',
        size: '24x36',
        roomType: 'bedroom',
        roomLabel: 'Bedroom',
        customerName: 'Debbie A.',
        location: 'San Diego, CA',
        rating: 5,
        quote: 'Many of your photos brought tears to my eyes as they reminded me of my dad. I knew immediately I had to get several prints to hang in my master so everytime I walk in, it reminds me of my dad.',
        fullReview: 'I was so excited when I came across your page on instagram. As I scrolled through your galary, my heart melted. Many of your photos brought tears to my eyes as they reminded me of my dad, who is no longer with us. I knew immediately I had to get several prints to hang in my master so everytime I walk in, it reminds me of my dad.  They were so nice I got a 12x36 panorama after. Thank you for sharing your passion and I will be checking your site regularly.',
        images: [
          'https://res.cloudinary.com/dbqfibadw/image/upload/v1789163231/IMG_1027.jpg',
          'https://res.cloudinary.com/dbqfibadw/image/upload/v1789163229/IMG_1025.jpg',
          'https://res.cloudinary.com/dbqfibadw/image/upload/v1789163235/IMG_1033.jpg'
        ],
        date: 'September 2026',
        verified: true
      }
    ];
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initShowcase);
  } else {
    initShowcase();
  }
})();
