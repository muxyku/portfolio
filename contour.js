// Topographic contour lines behind the home page intro, with a magnifying-lens bend
// around the mouse. Lines are generated once (seeded, so the map is the same every visit)
// with marching squares; each frame only re-projects the points near the cursor.
// Static on touch screens and with reduced motion. No libraries.
(function () {
  var canvas = document.querySelector('.bg-canvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var darkMq = window.matchMedia('(prefers-color-scheme: dark)');

  var LEVELS = 16;          // contour levels across the field
  var INDEX_EVERY = 5;      // every 5th line is an index contour, drawn a bit heavier
  var LENS_R = 150;         // lens radius in css px
  var LENS_K = 0.55;        // how strongly the lens magnifies

  var W, H, dpr, lines = [], heavy = [], ink, alphaThin, alphaBold;
  var mouse = { x: -1e4, y: -1e4 }, lens = { x: -1e4, y: -1e4, s: 0 }, target = 0;
  var raf = 0, active = false, visible = true;

  // ---- seeded smooth noise ---------------------------------------------------------------
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var rand = mulberry(20260); var perm = new Float32Array(512);
  for (var i = 0; i < 512; i++) perm[i] = rand();
  function hash(x, y) { return perm[((x * 73856093) ^ (y * 19349663)) & 511]; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    var u = smooth(xf), v = smooth(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function field(x, y) {
    // a little domain warp keeps the shapes organic instead of blobby
    var wx = x + 40 * vnoise(x * 0.004 + 7, y * 0.004);
    var wy = y + 40 * vnoise(x * 0.004, y * 0.004 + 3);
    return vnoise(wx * 0.0035, wy * 0.0035) * 0.6 + vnoise(wx * 0.008 + 11, wy * 0.008) * 0.3 + vnoise(wx * 0.017, wy * 0.017 + 5) * 0.1;
  }

  // ---- marching squares -> flat arrays of segment endpoints ---------------------------------
  function build() {
    var G = W < 640 ? 10 : 8; // grid spacing in css px
    var cols = Math.ceil(W / G) + 2, rows = Math.ceil(H / G) + 2;
    var f = new Float32Array(cols * rows), min = 1, max = 0;
    for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
      var v = field(x * G, y * G); f[y * cols + x] = v; if (v < min) min = v; if (v > max) max = v;
    }
    var thin = [], bold = [];
    for (var l = 1; l < LEVELS; l++) {
      var iso = min + (max - min) * (l / LEVELS), out = l % INDEX_EVERY === 0 ? bold : thin;
      for (y = 0; y < rows - 1; y++) for (x = 0; x < cols - 1; x++) {
        var a = f[y * cols + x], b = f[y * cols + x + 1], c = f[(y + 1) * cols + x + 1], d = f[(y + 1) * cols + x];
        var idx = (a > iso ? 8 : 0) | (b > iso ? 4 : 0) | (c > iso ? 2 : 0) | (d > iso ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        var px = x * G, py = y * G;
        // edge crossings: top, right, bottom, left
        var tX = px + G * (iso - a) / (b - a), rY = py + G * (iso - b) / (c - b);
        var bX = px + G * (iso - d) / (c - d), lY = py + G * (iso - a) / (d - a);
        var T = [tX, py], R = [px + G, rY], B = [bX, py + G], L = [px, lY];
        var segs;
        switch (idx) {
          case 1: case 14: segs = [L, B]; break;
          case 2: case 13: segs = [B, R]; break;
          case 3: case 12: segs = [L, R]; break;
          case 4: case 11: segs = [T, R]; break;
          case 5: segs = [L, T, B, R]; break;
          case 6: case 9: segs = [T, B]; break;
          case 7: case 8: segs = [L, T]; break;
          case 10: segs = [T, R, L, B]; break;
        }
        for (var s = 0; s < segs.length; s += 2) out.push(segs[s][0], segs[s][1], segs[s + 1][0], segs[s + 1][1]);
      }
    }
    lines = new Float32Array(thin); heavy = new Float32Array(bold);
  }

  // ---- drawing ---------------------------------------------------------------------------------
  function readColours() {
    ink = getComputedStyle(root).getPropertyValue('--ink').trim() || '#000';
    var dark = root.dataset.theme ? root.dataset.theme === 'dark' : darkMq.matches;
    alphaThin = dark ? 0.08 : 0.07;
    alphaBold = dark ? 0.14 : 0.12;
  }
  function stroke(arr, alpha, width) {
    ctx.beginPath();
    var lx = lens.x, ly = lens.y, s = lens.s, R2 = LENS_R * LENS_R;
    for (var i = 0; i < arr.length; i += 4) {
      var x1 = arr[i], y1 = arr[i + 1], x2 = arr[i + 2], y2 = arr[i + 3];
      if (s > 0.001) {
        // bulge points inside the lens outwards; factor is 1 at the rim, so it stays continuous
        var dx = x1 - lx, dy = y1 - ly, r2 = dx * dx + dy * dy;
        if (r2 < R2) { var k = 1 + s * LENS_K * Math.pow(1 - Math.sqrt(r2) / LENS_R, 2); x1 = lx + dx * k; y1 = ly + dy * k; }
        dx = x2 - lx; dy = y2 - ly; r2 = dx * dx + dy * dy;
        if (r2 < R2) { k = 1 + s * LENS_K * Math.pow(1 - Math.sqrt(r2) / LENS_R, 2); x2 = lx + dx * k; y2 = ly + dy * k; }
      }
      ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    }
    ctx.globalAlpha = alpha; ctx.lineWidth = width; ctx.stroke();
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = ink; ctx.lineCap = 'round';
    stroke(lines, alphaThin, 1);
    stroke(heavy, alphaBold, 1.4);
    ctx.globalAlpha = 1;
  }

  // ---- lens animation: eases towards the mouse, stops when settled -----------------------------
  function tick() {
    raf = 0;
    lens.x += (mouse.x - lens.x) * 0.25;
    lens.y += (mouse.y - lens.y) * 0.25;
    lens.s += (target - lens.s) * 0.18;
    draw();
    var moving = Math.abs(mouse.x - lens.x) + Math.abs(mouse.y - lens.y) > 0.5 || Math.abs(target - lens.s) > 0.005;
    if (moving) raf = requestAnimationFrame(tick);
    else if (target === 0) { lens.s = 0; draw(); }
  }
  function kick() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(tick); }

  function lensAllowed() { return finePointer.matches && !reduce.matches; }
  window.addEventListener('pointermove', function (e) {
    if (!lensAllowed() || e.pointerType === 'touch') return;
    // the canvas scrolls with the page, so work in page coordinates
    var x = e.clientX, y = e.clientY + window.scrollY;
    if (lens.s < 0.01 && target === 0) { lens.x = x; lens.y = y; }
    mouse.x = x; mouse.y = y;
    target = y < H ? 1 : 0;
    kick();
  }, { passive: true });
  document.addEventListener('pointerleave', function () { target = 0; kick(); });

  // pause when nothing patterned is on screen or the tab is hidden
  var shown = new Set();
  var zones = [document.querySelector('.intro')].filter(Boolean);
  if ('IntersectionObserver' in window && zones.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) shown.add(e.target); else shown.delete(e.target); });
      visible = shown.size > 0;
      if (!visible && raf) { cancelAnimationFrame(raf); raf = 0; }
    });
    zones.forEach(function (z) { io.observe(z); });
  }

  // ---- setup, resize, theme ---------------------------------------------------------------------
  // the canvas covers the top of the page down to just past the intro, and scrolls with it
  var intro = document.querySelector('.intro');
  function heroBottom() {
    return intro ? Math.ceil(intro.getBoundingClientRect().bottom + window.scrollY + 48) : window.innerHeight;
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = document.documentElement.clientWidth; H = heroBottom();
    canvas.style.height = H + 'px';
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    build(); readColours(); draw();
  }
  var pending = 0, lastW = 0, lastH = 0;
  function maybeResize() {
    // phones fire resize when the address bar hides; only rebuild if the hero really changed size
    var w = document.documentElement.clientWidth, h = heroBottom();
    if (w === lastW && Math.abs(h - lastH) < 4) return;
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(function () { lastW = w; lastH = h; resize(); });
  }
  window.addEventListener('resize', maybeResize);
  if ('ResizeObserver' in window && intro) new ResizeObserver(maybeResize).observe(intro);
  function retheme() { readColours(); draw(); }
  new MutationObserver(retheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  darkMq.addEventListener('change', retheme);

  resize();
  lastW = W; lastH = H;
})();
