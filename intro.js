(function () {
  const intro = document.getElementById('intro');
  const spacer = document.getElementById('introSpacer');
  const site = document.getElementById('site');
  if (!intro || !spacer || !site || document.documentElement.classList.contains('skip-intro')) return;

  // ヘッダーを本文の sticky 領域から分離し、タップ位置と表示位置を揃える。
  const header = site.querySelector('header');
  if (header) {
    site.before(header);
    const syncHeader = () => {
      site.style.setProperty('--header-height', header.offsetHeight + 'px');
    };
    syncHeader();
    if ('ResizeObserver' in window) {
      new ResizeObserver(syncHeader).observe(header);
    } else {
      window.addEventListener('resize', syncHeader);
    }
  }

  // 本文の後ろに、先頭で本文を固定する距離を確保する。
  site.after(spacer);
  document.body.classList.add('curtain');
  intro.addEventListener('click', () => {
    window.scrollTo({
      top: intro.offsetHeight,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  });
})();
