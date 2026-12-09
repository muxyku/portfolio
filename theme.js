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

  // Arrival animation: when a link (from this page or another one) opens a section such as
  // #contact, the section's heading and blocks rise and settle one after another, once the
  // scroll stops. Only the blocks on screen take part.
  var BLOCKS = '.section-title, .skill, .carousel .card, .see-all, .timeline-legend, .timeline > li, .contact-card';
  // every kind of block uses the same rise and the same stagger. a timeline entry carries its own
  // piece of the line (li::after), so its dot and its line move together
  var timer = 0, peeks = [];
  function highlight(id) {
    var section = id && document.getElementById(id);
    if (!section || section.tagName !== 'SECTION') return;
    var started = false, poll = 0, cap = 0, lastY = -1;
    var start = function () {
      if (started) return;
      started = true;
      clearTimeout(poll);
      clearTimeout(cap);
      clearTimeout(timer);
      document.querySelectorAll('.is-arriving').forEach(function (el) { el.classList.remove('is-arriving'); });
      document.querySelectorAll('.arrive-item').forEach(function (el) { el.classList.remove('arrive-item'); });
      peeks.forEach(clearTimeout);
      peeks = [];
      document.querySelectorAll('.is-peeking').forEach(function (el) { el.classList.remove('is-peeking'); });
      var n = 0, cardAt = -1;
      Array.prototype.forEach.call(section.querySelectorAll(BLOCKS), function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom <= 0 || r.top >= window.innerHeight || r.right <= 0 || r.left >= window.innerWidth) return;
        // the Expertise cards all start at the same moment: they share one place in the order
        var at;
        if (el.classList.contains('skill')) { if (cardAt < 0) cardAt = n++; at = cardAt; }
        else at = n++;
        el.style.setProperty('--arrive-i', Math.min(at, 8));
        el.classList.add('arrive-item');
      });
      void section.offsetWidth; // restart the animation when the same link is used again
      section.classList.add('is-arriving');
      // Expertise: the hover effect of the cards (lift, logos, brand colours) runs on all of them
      // at the same moment as their rise. Not with reduced motion.
      if (section.id === 'expertise' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        var first = section.querySelector('.skill.arrive-item');
        var delay = first ? Number(first.style.getPropertyValue('--arrive-i')) * 50 : 0;
        Array.prototype.forEach.call(section.querySelectorAll('.skill'), function (card) {
          peeks.push(setTimeout(function () { card.classList.add('is-peeking'); }, delay));
          peeks.push(setTimeout(function () { card.classList.remove('is-peeking'); }, delay + 1100));
        });
      }
      timer = setTimeout(function () {
        section.classList.remove('is-arriving');
        section.querySelectorAll('.arrive-item').forEach(function (el) { el.classList.remove('arrive-item'); });
        section.querySelectorAll('.is-peeking').forEach(function (el) { el.classList.remove('is-peeking'); });
      }, 2100);
    };
    // start when the section has reached its scroll position (or the page can scroll no further)
    // and the page has stopped moving. this does not depend on scroll events, which a smooth
    // scroll may send late. after 3 seconds it starts anyway.
    var check = function () {
      var top = section.getBoundingClientRect().top;
      var margin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
      var atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      var there = Math.abs(top - margin) < 4 || (atEnd && top < window.innerHeight);
      if (there && window.scrollY === lastY) return start();
      lastY = window.scrollY;
      poll = setTimeout(check, 100);
    };
    poll = setTimeout(check, 100);
    cap = setTimeout(start, 3000);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="#"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.pathname !== location.pathname || a.host !== location.host) return;
    // a new hash fires hashchange, which does the work. the same hash again does not, so do it here
    if (a.hash === location.hash) highlight(decodeURIComponent(a.hash.slice(1)));
  });
  window.addEventListener('hashchange', function () { highlight(decodeURIComponent(location.hash.slice(1))); });
  if (location.hash) highlight(decodeURIComponent(location.hash.slice(1)));
})();
