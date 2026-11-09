// small scroll-in animations using motion (motion.dev). if motion doesnt load, or reduced motion
// is on, everything just shows as normal.
(function () {
  var M = window.Motion;
  if (!M || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var animate = M.animate, inView = M.inView, stagger = M.stagger;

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

  // metro map: the line draws itself in the order it happened, then the stations pop in
  var metro = document.querySelector('.metro');
  if (metro && metro.getBoundingClientRect().top > fold * 0.9) {
    var lines = metro.querySelectorAll('.line'); // order in the svg: spurs, edu, ns, edu
    var order = [lines[2], lines[0], lines[1], lines[3], lines[4]]; // ite→nyp, skyfy, accenture, ns, sit
    var stops = metro.querySelectorAll('.st, .now-arrow');
    // drawn with css transitions on the dash offset; motion just says when it's on screen
    var t = 0.15, dur = [0.9, 0.35, 0.35, 0.8, 0.4];
    order.forEach(function (l, i) {
      l.style.strokeDasharray = '1';
      l.style.strokeDashoffset = '1';
      l.style.transition = 'stroke-dashoffset ' + dur[i] + 's ease-in-out ' + t.toFixed(2) + 's';
      t += i === 0 ? 0.45 : dur[i] * 0.7;
    });
    Array.prototype.forEach.call(stops, function (s, i) {
      s.style.opacity = '0';
      s.style.transform = 'scale(0.4)';
      s.style.transition = 'opacity .3s ease ' + (0.5 + i * 0.07).toFixed(2) + 's, transform .3s ease ' + (0.5 + i * 0.07).toFixed(2) + 's';
    });
    inView(metro, function () {
      order.forEach(function (l) { l.style.strokeDashoffset = '0'; });
      Array.prototype.forEach.call(stops, function (s) { s.style.opacity = '1'; s.style.transform = 'scale(1)'; });
    }, { amount: 0.4 });
  }
})();
