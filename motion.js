// small scroll-in animations using motion (motion.dev). if motion doesnt load, or reduced motion
// is on, everything just shows as normal.
(function () {
  var M = window.Motion;
  if (!M || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var animate = M.animate, inView = M.inView;

  // things already on screen at load stay put, so the first paint never flashes
  var fold = window.innerHeight;
  var items = Array.prototype.filter.call(document.querySelectorAll('[data-reveal]'), function (el) {
    return el.getBoundingClientRect().top > fold * 0.9;
  });
  items.forEach(function (el) { el.style.opacity = '0'; });

  inView(items, function (info) {
    var el = info && info.target ? info.target : info;
    animate(el, { opacity: [0, 1], y: [14, 0] }, { duration: 0.5, ease: [0.22, 1, 0.36, 1] });
  }, { margin: '0px 0px -10% 0px' });
})();
