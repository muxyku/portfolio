// Dark mode toggle. The site starts in light mode and remembers it if you flip it.
// The choice also rides along in links to other pages of the site (?theme=…), because some
// browsers give every local file its own storage, so localStorage alone doesn't carry over.
(function () {
  var root = document.documentElement;
  var button = document.querySelector('.theme-toggle');

  function isDark() {
    return root.dataset.theme === 'dark';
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
  sync();

  // Pause button for the animated previews (WCAG 2.2.2). Each animated image sits in a <picture>
  // with a still in a reduced-motion <source>. Pausing swaps the image to that still.
  var pics = Array.prototype.filter.call(document.querySelectorAll('picture'), function (p) {
    return p.querySelector('source[media*="reduced-motion"]') && p.querySelector('img');
  });
  var header = document.querySelector('.header-end');
  if (pics.length && header && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
    var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';
    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'theme-toggle motion-toggle';
    var paused = false;
    try { paused = localStorage.getItem('motion') === 'paused'; } catch (e) {}

    var apply = function () {
      pics.forEach(function (p) {
        var img = p.querySelector('img');
        if (!img.dataset.moving) img.dataset.moving = img.getAttribute('src');
        img.setAttribute('src', paused ? p.querySelector('source[media*="reduced-motion"]').getAttribute('srcset') : img.dataset.moving);
      });
      toggle.innerHTML = paused ? PLAY : PAUSE;
      toggle.setAttribute('aria-label', paused ? 'Play animations' : 'Pause animations');
    };
    toggle.addEventListener('click', function () {
      paused = !paused;
      try { localStorage.setItem('motion', paused ? 'paused' : 'playing'); } catch (e) {}
      apply();
    });
    header.insertBefore(toggle, header.querySelector('.theme-toggle'));
    apply();
  }
})();
