(function () {
  const intro = document.getElementById('intro');
  const spacer = document.getElementById('introSpacer');
  const site = document.getElementById('site');
  if (!intro || !spacer || !site || document.documentElement.classList.contains('skip-intro')) return;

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
