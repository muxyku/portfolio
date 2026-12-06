// Project carousel using Embla (embla-carousel.com). Without it, the row still scrolls
// sideways inside the page width with CSS scroll snapping.
(function () {
  var root = document.querySelector('[data-carousel]');
  if (!root || !window.EmblaCarousel) return;

  var viewport = root.querySelector('.carousel-viewport');
  var controls = root.querySelector('.carousel-controls');
  var prev = root.querySelector('[data-prev]');
  var next = root.querySelector('[data-next]');
  var dotsBox = root.querySelector('.carousel-dots');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  root.classList.add('is-enhanced');
  var embla = window.EmblaCarousel(viewport, {
    align: 'start',
    containScroll: 'trimSnaps',
    slidesToScroll: 'auto',
    duration: reduce ? 0 : 25,
  });

  var dots = [];
  function buildDots() {
    dotsBox.innerHTML = '';
    dots = embla.scrollSnapList().map(function (_, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'carousel-dot';
      b.setAttribute('aria-label', 'Page ' + (i + 1));
      b.addEventListener('click', function () { embla.scrollTo(i); });
      dotsBox.appendChild(b);
      return b;
    });
  }
  function update() {
    var canScroll = embla.canScrollPrev() || embla.canScrollNext();
    controls.hidden = !canScroll; // nothing to scroll to, so no controls
    prev.setAttribute("aria-disabled", String(!embla.canScrollPrev()));
    next.setAttribute("aria-disabled", String(!embla.canScrollNext()));
    var current = embla.selectedScrollSnap();
    dots.forEach(function (d, i) {
      if (i === current) d.setAttribute('aria-current', 'true');
      else d.removeAttribute('aria-current');
    });
  }

  prev.addEventListener('click', function () { embla.scrollPrev(); });
  next.addEventListener('click', function () { embla.scrollNext(); });
  viewport.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); embla.scrollPrev(); }
    if (e.key === 'ArrowRight') { e.preventDefault(); embla.scrollNext(); }
  });
  // a drag shouldn't count as a click on the card link underneath
  viewport.addEventListener('click', function (e) {
    if (!embla.clickAllowed()) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  embla.on('init', function () { buildDots(); update(); });
  embla.on('reInit', function () { buildDots(); update(); });
  embla.on('select', update);
  buildDots(); update();
})();
