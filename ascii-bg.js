// Dithered ASCII background for the home page: a slow rising "heat" field, thresholded with a
// 4x4 Bayer matrix into characters, like the fireplace project's dithering. No libraries.
// Only runs while the intro or contact section is on screen, and draws one still frame with
// reduced motion turned on.
(function () {
  var canvas = document.querySelector('.ascii-bg');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  var RAMP = ' .:-=+*#';
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  var FPS = 12;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var dark = window.matchMedia('(prefers-color-scheme: dark)');
  var root = document.documentElement;

  var cell, cols, rows, dpr, atlas, glyphW, running = false, visible = true, last = 0, raf = 0, t0 = performance.now();

  function isDark() {
    var p = root.dataset.theme;
    return p ? p === 'dark' : dark.matches;
  }

  // one small canvas holding every character, so the loop only copies pixels
  function buildAtlas() {
    var ink = getComputedStyle(root).getPropertyValue('--ink').trim() || '#000';
    glyphW = Math.ceil(cell * dpr);
    atlas = document.createElement('canvas');
    atlas.width = glyphW * RAMP.length;
    atlas.height = glyphW;
    var a = atlas.getContext('2d');
    a.fillStyle = ink;
    // fainter on phones, where the text covers most of the screen
    a.globalAlpha = (isDark() ? 0.26 : 0.2) * (window.innerWidth < 640 ? 0.5 : 1);
    a.font = '600 ' + Math.round(cell * 0.9 * dpr) + 'px ui-monospace, "SF Mono", Consolas, monospace';
    a.textAlign = 'center';
    a.textBaseline = 'middle';
    for (var i = 1; i < RAMP.length; i++) a.fillText(RAMP[i], i * glyphW + glyphW / 2, glyphW / 2 + dpr);
  }

  function resize() {
    cell = window.innerWidth < 640 ? 12 : 14;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = window.innerWidth, h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    cols = Math.ceil(w / cell);
    rows = Math.ceil(h / cell);
    buildAtlas();
    draw(performance.now());
  }

  // cheap smooth noise: a few sine layers drifting upwards, then a slow swell from the bottom
  function field(x, y, t) {
    var yy = y + t * 0.9;
    var v = Math.sin(x * 0.21 + Math.sin(yy * 0.13 + t * 0.4) * 1.7)
          + Math.sin(yy * 0.17 - x * 0.07 + t * 0.25) * 0.8
          + Math.sin((x + yy) * 0.09 + t * 0.15) * 0.6;
    v = (v + 2.4) / 4.8; // roughly 0..1
    // denser lower down, like heat rising off a fire, but never empty at the top
    var lift = Math.min(1, y / (rows * 0.6));
    return Math.min(1, v * (0.7 + 0.5 * lift));
  }

  function draw(now) {
    var t = (now - t0) / 1000;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var levels = RAMP.length - 1;
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var v = field(x, y, t) * levels;
        var base = Math.floor(v);
        var threshold = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        var idx = base + (v - base > threshold ? 1 : 0);
        if (idx <= 0) continue;
        if (idx > levels) idx = levels;
        ctx.drawImage(atlas, idx * glyphW, 0, glyphW, glyphW, Math.round(x * cell * dpr), Math.round(y * cell * dpr), glyphW, glyphW);
      }
    }
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < 1000 / FPS) return;
    last = now;
    draw(now);
  }
  function start() {
    if (running || reduce.matches || document.hidden || !visible) return;
    running = true;
    raf = requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  // only animate while a part of the page that shows the background is on screen
  var shown = new Set();
  var targets = [document.querySelector('.intro'), document.getElementById('contact')].filter(Boolean);
  if ('IntersectionObserver' in window && targets.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) shown.add(e.target); else shown.delete(e.target); });
      visible = shown.size > 0;
      if (visible) start(); else stop();
    });
    targets.forEach(function (el) { io.observe(el); });
  }

  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  reduce.addEventListener('change', function () { if (reduce.matches) { stop(); draw(performance.now()); } else start(); });

  // theme changes: rebuild the glyphs in the new ink colour
  function retheme() { buildAtlas(); draw(performance.now()); }
  new MutationObserver(retheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  dark.addEventListener('change', retheme);

  var pending = 0;
  window.addEventListener('resize', function () {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(resize);
  });

  resize();
  start();
})();
