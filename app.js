/**
 * Mississippi News App - Frontend JavaScript
 * Handles article carousel and contact form
 */

(function() {
  'use strict';

  // Default fallback image (data URI for a neutral placeholder)
  const FALLBACK_IMAGE = 'data:image/svg+xml,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 225" fill="#f0f0f0">
      <rect width="400" height="225"/>
      <text x="200" y="112" text-anchor="middle" dominant-baseline="middle" 
            font-family="system-ui, sans-serif" font-size="48" fill="#ccc">📰</text>
    </svg>
  `);

  /**
   * Format date for display
   * @param {string} isoDate - ISO date string
   * @returns {string} Formatted date
   */
  function formatDate(isoDate) {
    if (!isoDate) return '';
    try {
      const date = new Date(isoDate);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch {
      return '';
    }
  }

  /**
   * Extract site name from URL
   * @param {string} url - Full URL
   * @returns {string} Site name
   */
  function getSiteName(url) {
    if (!url) return '';
    try {
      const hostname = new URL(url).hostname.replace('www.', '');
      // Convert hostname to readable name
      return hostname
        .replace('.com', '')
        .split(/(?=[A-Z])|[-_]/)
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');
    } catch {
      return '';
    }
  }

  /**
   * Create article card HTML
   * @param {Object} article - Article data
   * @returns {string} HTML string
   */
  function createArticleCard(article) {
    const imageUrl = article.imageUrl || FALLBACK_IMAGE;
    const sourceName = article.sourceSite ? getSiteName(article.sourceSite) : '';
    const dateStr = formatDate(article.isoDate);

    return `
      <article class="article-card">
        <a href="${escapeHtml(article.link)}" target="_blank" rel="noopener noreferrer">
          <div class="article-image">
            <img src="${escapeHtml(imageUrl)}" 
                 alt="" 
                 loading="lazy"
                 onerror="this.src='${FALLBACK_IMAGE}'">
          </div>
          <div class="article-content">
            <h3 class="article-title">${escapeHtml(article.title)}</h3>
            <div class="article-meta">
              <span class="article-source">${escapeHtml(sourceName)}</span>
              <time datetime="${escapeHtml(article.isoDate)}">${escapeHtml(dateStr)}</time>
            </div>
          </div>
        </a>
      </article>
    `;
  }

  /**
   * Escape HTML to prevent XSS
   * @param {string} str - String to escape
   * @returns {string} Escaped string
   */
  function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /**
   * Initialize carousel navigation
   */
  function initCarouselNav() {
    const carousel = document.getElementById('articles-carousel');
    const prevBtn = document.querySelector('.carousel-prev');
    const nextBtn = document.querySelector('.carousel-next');

    if (!carousel || !prevBtn || !nextBtn) return;

    const scrollAmount = 340; // Card width + gap

    function updateNavState() {
      const maxScroll = carousel.scrollWidth - carousel.clientWidth;
      prevBtn.disabled = carousel.scrollLeft <= 0;
      nextBtn.disabled = carousel.scrollLeft >= maxScroll - 10;
    }

    prevBtn.addEventListener('click', () => {
      carousel.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    });

    nextBtn.addEventListener('click', () => {
      carousel.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    });

    carousel.addEventListener('scroll', updateNavState);
    
    // Initial state
    updateNavState();
  }

  /**
   * Load and display articles
   */
  async function loadArticles() {
    const carousel = document.getElementById('articles-carousel');
    if (!carousel) return;

    try {
      const response = await fetch('/api/latest');
      
      if (!response.ok) {
        throw new Error(`HTTP error: ${response.status}`);
      }

      const articles = await response.json();

      if (!Array.isArray(articles) || articles.length === 0) {
        carousel.innerHTML = '<p class="carousel-loading">No articles available at this time.</p>';
        return;
      }

      // Render articles
      carousel.innerHTML = articles.map(createArticleCard).join('');
      
      // Enable navigation
      initCarouselNav();

    } catch (error) {
      console.error('Failed to load articles:', error);
      carousel.innerHTML = `
        <p class="carousel-loading">
          Unable to load articles. Please try again later.
        </p>
      `;
    }
  }

  /**
   * Handle contact form submission
   */
  function initContactForm() {
    const form = document.getElementById('contact-form');
    const statusEl = document.getElementById('form-status');

    if (!form || !statusEl) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const submitBtn = form.querySelector('.form-submit');
      const originalText = submitBtn.textContent;

      // Disable form during submission
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';
      statusEl.textContent = '';
      statusEl.className = 'form-status';

      try {
        const formData = new FormData(form);
        const data = {
          name: formData.get('name'),
          email: formData.get('email'),
          message: formData.get('message')
        };

        const response = await fetch('/api/contact', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(data)
        });

        const result = await response.json();

        if (response.ok && result.success) {
          statusEl.textContent = 'Thank you! Your message has been sent.';
          statusEl.className = 'form-status success';
          form.reset();
        } else {
          throw new Error(result.error || 'Failed to send message');
        }

      } catch (error) {
        console.error('Form submission error:', error);
        statusEl.textContent = error.message || 'An error occurred. Please try again.';
        statusEl.className = 'form-status error';
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    });
  }

  /**
   * Initialize all functionality
   */
  function init() {
    loadArticles();
    initContactForm();
  }

  // Run when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
