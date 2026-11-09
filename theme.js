// dark mode toggle. starts on whatever your system uses, remembers it if you flip it.
(function () {
  var root = document.documentElement;
  var button = document.querySelector('.theme-toggle');
  if (!button) return;
  var system = window.matchMedia('(prefers-color-scheme: dark)');

  function isDark() {
    var picked = root.dataset.theme;
    return picked ? picked === 'dark' : system.matches;
  }
  function sync() {
    button.setAttribute('aria-pressed', String(isDark()));
  }

  button.addEventListener('click', function () {
    var next = isDark() ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
    sync();
  });
  system.addEventListener('change', sync);

  button.hidden = false;
  sync();
})();
