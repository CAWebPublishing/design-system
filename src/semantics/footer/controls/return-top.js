// src/semantics/footer/return-top.js
export const initReturnTop = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const updateVisibility = () => {
    const isVisible = window.scrollY > 300;
    document.querySelectorAll('.return-top').forEach((btn) => {
      btn.classList.toggle('visible', isVisible);
    });
  };

  updateVisibility();

  if (!window.__cawebReturnTopBound) {
    window.__cawebReturnTopBound = true;
    window.addEventListener('scroll', updateVisibility, { passive: true });

    document.addEventListener('click', (event) => {
      const button = event.target.closest('.return-top');
      if (button) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }
};

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initReturnTop);
  } else {
    initReturnTop();
  }
}

export default initReturnTop;
