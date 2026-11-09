// Dark mode toggle. Starts on whatever your system uses and remembers it if you flip it.
// The choice also rides along in links to other pages of the site (?theme=…), because some
// browsers give every local file its own storage, so localStorage alone doesn't carry over.
(function () {
  var root = document.documentElement;
  var button = document.querySelector('.theme-toggle');
  var system = window.matchMedia('(prefers-color-scheme: dark)');

  function isDark() {
    var picked = root.dataset.theme;
    return picked ? picked === 'dark' : system.matches;
  }
  function sync() {
    if (button) button.setAttribute('aria-pressed', String(isDark()));
  }

  // add the current choice to a same-site link just before it's followed
  function carry(e) {
    var a = e.target.closest && e.target.closest('a[href]');
    var picked = root.dataset.theme;
    if (!a || !picked) return;
    var href = a.getAttribute('href');
    if (/^(https?:|mailto:|#)/i.test(href)) return;
    var hash = '';
    var i = href.indexOf('#');
    if (i >= 0) { hash = href.slice(i); href = href.slice(0, i); }
    href = href.replace(/([?&])theme=(light|dark)&?/, '$1').replace(/[?&]$/, '');
    a.setAttribute('href', href + (href.indexOf('?') >= 0 ? '&' : '?') + 'theme=' + picked + hash);
  }
  document.addEventListener('click', carry, true);
  document.addEventListener('auxclick', carry, true);

  if (button) {
    button.addEventListener('click', function () {
      var next = isDark() ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch (e) {}
      sync();
    });
    button.hidden = false;
  }
  system.addEventListener('change', sync);
  sync();
})();
