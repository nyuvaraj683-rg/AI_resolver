(function () {
  try {
    var stored = window.localStorage.getItem('pathfinder_theme');
    var mode = stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'light';
    var resolved = mode;
    if (mode === 'system') {
      var prefersDark =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      resolved = prefersDark ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.setAttribute('data-theme-mode', mode);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();
