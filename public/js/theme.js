(function () {
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme) {
    document.documentElement.setAttribute('data-theme', savedTheme);
  }

  function initThemeToggle() {
    const toggleBtn = document.getElementById('theme-toggle');
    if (!toggleBtn) {
      console.error('Theme toggle button (#theme-toggle) not found on this page.');
      return;
    }

    function isDarkMode() {
      const current = document.documentElement.getAttribute('data-theme');
      if (current) return current === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }

    function updateLabel() {
      toggleBtn.textContent = isDarkMode() ? 'Light Mode' : 'Dark Mode';
    }

    updateLabel();

    toggleBtn.addEventListener('click', () => {
      const next = isDarkMode() ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('theme', next);
      updateLabel();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initThemeToggle);
  } else {
    initThemeToggle();
  }
})();