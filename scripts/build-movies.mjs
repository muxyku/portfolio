// Builds movies/index.html (the movie reviews page) from a film data folder, and copies the posters
// it uses into img/films/. The page is linked only from the "Recently Watched" heading on the home
// page, and it asks search engines not to list it.
// Order on the page: favourites (shown only when there are some), the diary in pages, then the
// reviews in a slider that moves on its own.
// usage: node scripts/build-movies.mjs <data-folder>
import { writeFileSync, mkdirSync, readdirSync, rmSync, copyFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root, esc, head, header, FOOTER } from './page-chrome.mjs';
import { load, filmOf } from './films-store.mjs';

const [dir] = process.argv.slice(2);
if (!dir) { console.error('usage: node scripts/build-movies.mjs <data-folder>'); process.exit(1); }
const list = load(dir);
const favFile = join(dir, 'favourites.json');
const favs = existsSync(favFile) ? JSON.parse(readFileSync(favFile, 'utf8')) : [];
const year = new Date().getUTCFullYear();
// a favourite whose own poster failed to download can use the poster from the diary
for (const f of favs) if (!f.poster) f.poster = list.find((e) => e.poster && filmOf(e) === filmOf(f))?.poster || null;
const PAGE = 24; // about this many diary entries a page; the script rounds it to whole rows

// ---------- posters ------------------------------------------------------------------------------
const imgDir = join(root, 'img', 'films');
mkdirSync(imgDir, { recursive: true });
for (const f of readdirSync(imgDir)) rmSync(join(imgDir, f));
for (const e of [...list, ...favs]) {
  if (!e.poster) continue;
  const from = join(dir, 'posters', e.poster);
  if (!existsSync(from)) { e.poster = null; continue; }
  if (!existsSync(join(imgDir, e.poster))) copyFileSync(from, join(imgDir, e.poster));
}

// ---------- helpers ------------------------------------------------------------------------------
const starText = (r) => (r == null ? '' : '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : ''));
const date = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const poster = (e, cls, w = 230, h = 345, lazy = true) => (e.poster
  ? `<img class="${cls}" src="../img/films/${esc(e.poster)}" width="${w}" height="${h}" alt=""${lazy ? ' loading="lazy"' : ''} decoding="async">`
  : `<span class="${cls} no-poster" aria-hidden="true">${esc(e.title)}</span>`);
const marks = (e) => [
  e.rating != null ? `<span class="stars" aria-hidden="true">${starText(e.rating)}</span><span class="sr-only">Rated ${e.rating} out of 5.</span>` : '',
  e.liked ? `<span class="heart" aria-hidden="true">♥</span><span class="sr-only">Liked.</span>` : '',
  e.rewatch ? `<span class="rewatch" aria-hidden="true">↻</span><span class="sr-only">Rewatch.</span>` : '',
].filter(Boolean).join(' ');
const plain = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const ICON = {
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  pause: '<svg class="i-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>',
  play: '<svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z"/></svg>',
};

// long reviews show the first paragraphs and fold the rest away
function reviewBody(e) {
  let body = e.review;
  const paras = body.match(/<(p|blockquote)>[\s\S]*?<\/\1>/g);
  if (plain(body).length > 500 && paras && paras.length > 1) {
    let n = 0, i = 0;
    while (i < paras.length - 1 && n < 280) n += plain(paras[i++]).length;
    body = `${paras.slice(0, i).join('')}<details class="more"><summary>Read more</summary>${paras.slice(i).join('')}</details>`;
  }
  if (e.spoiler) body = `<details class="spoiler"><summary>Show review (contains spoilers)</summary>${body}</details>`;
  return body;
}

// ---------- favourites ---------------------------------------------------------------------------
const favourites = favs.length ? `
      <section class="films-favs" aria-labelledby="favs-title">
        <h2 id="favs-title">Favourites</h2>
        <ul class="fav-grid">
${favs.map((f) => `          <li>
            ${poster(f, 'fav-poster', 460, 690, false)}
            <p class="film-title">${esc(f.title)} <span class="year">${esc(f.year)}</span></p>
          </li>`).join('\n')}
        </ul>
      </section>
` : '';

// ---------- diary, by year -----------------------------------------------------------------------
const groups = new Map();
for (const e of list) {
  const g = e.watched ? e.watched.slice(0, 4) : 'No date';
  if (!groups.has(g)) groups.set(g, []);
  groups.get(g).push(e);
}
const item = (e) => {
  return `            <li data-title="${esc(e.title.toLowerCase())}" data-date="${e.watched || ''}" data-rating="${e.rating ?? ''}"${e.liked ? ' data-liked' : ''}${e.review ? ' data-reviewed' : ''}>
              ${poster(e, 'film-poster')}
              <p class="film-title">${esc(e.title)} <span class="year">${esc(e.year)}</span></p>
              <p class="film-meta">${marks(e)}${e.watched ? `<span class="sr-only"> Watched ${date(e.watched)}.</span>` : ''}</p>
            </li>`;
};
const diary = [...groups].map(([g, es]) => {
  const id = `y-${g.toLowerCase().replace(/\s+/g, '-')}`;
  return `        <section class="diary-year" aria-labelledby="${id}">
          <h3 id="${id}">${esc(g)}</h3>
          <ul class="film-grid">
${es.map(item).join('\n')}
          </ul>
        </section>`;
}).join('\n');

// ---------- reviews slider -----------------------------------------------------------------------
const reviewed = list.filter((e) => e.review);
const slides = reviewed.map((e, i) => `            <li class="review" aria-roledescription="slide" aria-label="${i + 1} of ${reviewed.length}">
              ${poster(e, 'review-poster')}
              <div>
                <h3>${esc(e.title)} <span class="year">${esc(e.year)}</span></h3>
                <p class="review-meta">${marks(e)}${e.watched ? `${marks(e) ? ' · ' : ''}Watched ${date(e.watched)}` : ''}</p>
                <div class="review-body">${reviewBody(e)}</div>
              </div>
            </li>`).join('\n');
const reviews = reviewed.length ? `
      <section class="films-reviews" aria-labelledby="reviews-title">
        <h2 id="reviews-title">Reviews</h2>
        <div class="review-slider">
          <div class="review-viewport" role="region" aria-roledescription="carousel" aria-label="Reviews" tabindex="0">
            <ol class="review-track" aria-live="off">
${slides}
            </ol>
          </div>
          <div class="carousel-controls" hidden>
            <div class="carousel-dots" role="group" aria-label="Choose reviews"></div>
            <div class="carousel-arrows">
              <button class="carousel-btn review-pause" type="button" aria-label="Pause the reviews" aria-pressed="false">${ICON.pause}${ICON.play}</button>
              <button class="carousel-btn" type="button" data-prev aria-label="Previous reviews">${ICON.prev}</button>
              <button class="carousel-btn" type="button" data-next aria-label="Next reviews">${ICON.next}</button>
            </div>
          </div>
        </div>
      </section>
` : '';

// ---------- page ---------------------------------------------------------------------------------
const films = new Set(list.map(filmOf)).size;
const thisYear = new Set(list.filter((e) => e.watched?.startsWith(String(year))).map(filmOf)).size;
const tmdb = list.some((e) => e.posterFrom === 'tmdb');
const title = 'Every film I’ve watched so far';

const page = `${head({ up: '../', title: `${title} · Max Liu`, description: 'Films Max Liu has logged on Letterboxd, with his reviews.', ogTitle: `${title} · Max Liu`, ogDescription: 'Films logged on Letterboxd, with reviews.', type: 'website', noindex: true })}
${header('../', '', { backdrop: true })}
  <main id="main">
    <section class="wide films" aria-labelledby="films-title">
      <p class="crumb"><a href="../index.html">← Home</a></p>
      <header class="films-head">
        <div>
          <h1 id="films-title">${title}</h1>
          <p class="films-lede">Logged on Letterboxd.</p>
        </div>
        <dl class="films-stats">
${[[films, films === 1 ? 'Film' : 'Films'], [reviewed.length, reviewed.length === 1 ? 'Review' : 'Reviews'], [thisYear, `Watched in ${year}`]]
  .map(([v, label]) => `          <div><dt>${label}</dt><dd><span class="sr-only">${v}</span><span class="stat-num" aria-hidden="true" data-to="${v}" style="min-width:${String(v).length}ch">${v}</span></dd></div>`).join('\n')}
        </dl>
      </header>
${favourites}
      <section class="films-diary" aria-labelledby="diary-title">
        <div class="diary-head">
          <h2 id="diary-title">Diary</h2>
          <p class="filter-count" aria-live="polite">${count(list.length, 'entry', 'entries')}</p>
        </div>
        <div class="films-tools" hidden>
          <div class="chips" role="group" aria-label="Show">
            <button class="chip" type="button" data-filter="all" aria-pressed="true">All</button>
            <button class="chip" type="button" data-filter="liked" aria-pressed="false">Liked</button>
            <button class="chip" type="button" data-filter="reviewed" aria-pressed="false">Reviewed</button>
          </div>
          <div class="films-fields">
            <label class="films-find"><span class="sr-only">Search titles</span><svg class="find-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="m20 20-4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input type="search" class="films-search" placeholder="Search titles" autocomplete="off" spellcheck="false"></label>
            <label><span class="sr-only">Sort</span><select class="films-sort">
              <option value="new">Newest first</option>
              <option value="old">Oldest first</option>
              <option value="rating">Highest rated</option>
            </select></label>
          </div>
        </div>
        <div class="films-empty" hidden>
          <p></p>
          <button class="chip" type="button">Show all films</button>
        </div>
        <div class="diary">
${diary || '        <p>No films yet.</p>'}
          <ul class="film-grid film-grid--flat" hidden></ul>
        </div>
        <nav class="diary-pages" aria-label="Diary pages" hidden>
          <button class="carousel-btn" type="button" data-page="prev" aria-label="Previous page">${ICON.prev}</button>
          <ol></ol>
          <button class="carousel-btn" type="button" data-page="next" aria-label="Next page">${ICON.next}</button>
        </nav>
      </section>
${reviews}${tmdb ? `
      <p class="films-credit">Some posters come from <a href="https://www.themoviedb.org/" rel="noopener">TMDB</a>. This site uses the TMDB API but is not endorsed or certified by TMDB.</p>
` : ''}    </section>
  </main>
  <script>
    // diary: filter, search, sort and pages
    (function () {
      var tools = document.querySelector('.films-tools'); if (!tools) return;
      var TARGET = ${PAGE}, PAGE = TARGET, cols = 0;
      // a page holds whole rows, so it never ends on a part row: about TARGET entries
      function pageSize() {
        var grid = [].slice.call(document.querySelectorAll('.diary .film-grid')).filter(function (g) { return g.offsetParent; })[0];
        if (grid) cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
        return cols ? cols * Math.max(2, Math.round(TARGET / cols)) : TARGET;
      }
      var groups = [].slice.call(document.querySelectorAll('.diary-year'));
      var flat = document.querySelector('.film-grid--flat');
      var count = document.querySelector('.films-diary .filter-count');
      var pager = document.querySelector('.diary-pages');
      var nums = pager.querySelector('ol');
      var empty = document.querySelector('.films-empty');
      var search = tools.querySelector('.films-search');
      var homes = groups.map(function (g) { var ul = g.querySelector('ul'); return { ul: ul, items: [].slice.call(ul.children) }; });
      var all = homes.reduce(function (a, h) { return a.concat(h.items); }, []);
      var state = { filter: 'all', q: '', sort: 'new', page: 0 };
      tools.hidden = false;
      function match(li) {
        if (state.filter === 'liked' && !li.hasAttribute('data-liked')) return false;
        if (state.filter === 'reviewed' && !li.hasAttribute('data-reviewed')) return false;
        return !state.q || li.dataset.title.indexOf(state.q) >= 0;
      }
      function apply() {
        var order;
        if (state.sort === 'new') {
          homes.forEach(function (h) { h.items.forEach(function (li) { h.ul.appendChild(li); }); });
          order = all;
        } else {
          order = all.slice().sort(function (a, b) {
            if (state.sort === 'rating') {
              var r = (Number(b.dataset.rating) || 0) - (Number(a.dataset.rating) || 0);
              if (r) return r;
              return b.dataset.date.localeCompare(a.dataset.date);
            }
            return (a.dataset.date || '9999').localeCompare(b.dataset.date || '9999');
          });
          order.forEach(function (li) { flat.appendChild(li); });
        }
        var hits = order.filter(match);
        PAGE = pageSize();
        var pages = Math.max(1, Math.ceil(hits.length / PAGE));
        state.page = Math.min(state.page, pages - 1);
        var from = state.page * PAGE, to = from + PAGE;
        all.forEach(function (li) { li.hidden = true; });
        hits.slice(from, to).forEach(function (li) { li.hidden = false; });
        flat.hidden = state.sort === 'new';
        groups.forEach(function (g) { g.hidden = state.sort !== 'new' || !g.querySelector('li:not([hidden])'); });
        count.textContent = hits.length > PAGE
          ? 'Showing ' + (from + 1) + ' to ' + Math.min(to, hits.length) + ' of ' + hits.length + ' entries'
          : hits.length + (hits.length === 1 ? ' entry' : ' entries');
        // nothing matches: say what was searched and offer a way back to the full list
        empty.hidden = hits.length > 0;
        if (!hits.length) empty.querySelector('p').textContent = state.q
          ? 'No films match “' + search.value.trim() + '”' + (state.filter !== 'all' ? ' in ' + state.filter + ' films.' : '.')
          : 'No ' + state.filter + ' films yet.';
        pager.hidden = pages < 2;
        nums.innerHTML = '';
        for (var i = 0; i < pages; i++) {
          var b = document.createElement('button');
          b.type = 'button'; b.className = 'chip'; b.dataset.page = String(i); b.textContent = String(i + 1);
          b.setAttribute('aria-label', 'Page ' + (i + 1));
          if (i === state.page) b.setAttribute('aria-current', 'page');
          var li = document.createElement('li'); li.appendChild(b); nums.appendChild(li);
        }
        pager.querySelector('[data-page="prev"]').disabled = state.page === 0;
        pager.querySelector('[data-page="next"]').disabled = state.page >= pages - 1;
      }
      tools.addEventListener('click', function (e) {
        var b = e.target.closest('.chip'); if (!b) return;
        state.filter = b.dataset.filter; state.page = 0;
        tools.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', String(c === b)); });
        apply();
      });
      empty.querySelector('button').addEventListener('click', function () {
        search.value = ''; state.q = ''; state.filter = 'all'; state.page = 0;
        tools.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.filter === 'all')); });
        apply();
        search.focus();
      });
      tools.querySelector('.films-search').addEventListener('input', function (e) { state.q = e.target.value.trim().toLowerCase(); state.page = 0; apply(); });
      var resized = null;
      window.addEventListener('resize', function () {
        clearTimeout(resized);
        resized = setTimeout(function () {
          var first = state.page * PAGE, before = PAGE;
          if (pageSize() !== before) { state.page = Math.floor(first / pageSize()); apply(); }
        }, 150);
      });
      tools.querySelector('.films-sort').addEventListener('change', function (e) { state.sort = e.target.value; state.page = 0; apply(); });
      pager.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b || b.disabled) return;
        var p = b.dataset.page;
        state.page = p === 'prev' ? state.page - 1 : p === 'next' ? state.page + 1 : Number(p);
        apply();
        // the page buttons are rebuilt and Previous or Next may now be disabled: keep focus in the pager
        if (!pager.contains(b) || b.disabled) nums.querySelector('[aria-current]').focus({ preventScroll: true });
        document.getElementById('diary-title').scrollIntoView({ block: 'start' });
      });
      apply();
    })();

    // stats count up from 0 when the page opens. The real number is in the page for screen
    // readers and for visitors without scripts; reduced motion shows it at once.
    (function () {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var nums = [].slice.call(document.querySelectorAll('.stat-num'));
      var start = null, D = 1200;
      nums.forEach(function (n) { n.textContent = '0'; });
      function step(t) {
        if (start === null) start = t;
        var k = Math.min(1, (t - start) / D), e = 1 - Math.pow(1 - k, 3);
        nums.forEach(function (n) { n.textContent = String(Math.round(Number(n.dataset.to) * e)); });
        if (k < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
      // a background tab pauses animation frames: make sure the real numbers always end up shown
      setTimeout(function () { nums.forEach(function (n) { n.textContent = n.dataset.to; }); }, D + 300);
    })();

    // reviews: a slider that moves on its own every 7 seconds. It stops while the pointer or
    // keyboard focus is on it, when the tab is hidden, after the pause button, and never starts
    // when the system asks for reduced motion.
    (function () {
      var root = document.querySelector('.review-slider'); if (!root) return;
      var view = root.querySelector('.review-viewport');
      var slides = [].slice.call(root.querySelectorAll('.review'));
      var controls = root.querySelector('.carousel-controls');
      var dotsBox = root.querySelector('.carousel-dots');
      var prev = root.querySelector('[data-prev]'), next = root.querySelector('[data-next]');
      var pause = root.querySelector('.review-pause');
      var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var paused = reduce, hover = false, focus = false, page = 0, per = 1, pages = 1, timer = null, settle = null, busy = 0;
      root.classList.add('is-enhanced');
      function measure() {
        per = Math.max(1, Math.round(view.clientWidth / slides[0].getBoundingClientRect().width));
        pages = Math.ceil(slides.length / per);
        dotsBox.innerHTML = '';
        for (var i = 0; i < pages; i++) {
          var d = document.createElement('button');
          d.type = 'button'; d.className = 'carousel-dot'; d.setAttribute('aria-label', 'Reviews page ' + (i + 1));
          d.addEventListener('click', go.bind(null, i, true));
          dotsBox.appendChild(d);
        }
        controls.hidden = pages < 2;
        go(Math.min(page, pages - 1), false);
        restart();
      }
      function go(p, user) {
        page = (p + pages) % pages;
        var s = slides[Math.min(page * per, slides.length - 1)];
        busy = Date.now() + 1000; // our own scroll: the swipe check below leaves it alone
        view.scrollTo({ left: s.offsetLeft - slides[0].offsetLeft, behavior: reduce ? 'auto' : 'smooth' });
        [].forEach.call(dotsBox.children, function (d, i) { if (i === page) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
        if (user) restart();
      }
      function running() { return !paused && !hover && !focus && !document.hidden && pages > 1; }
      function restart() {
        clearInterval(timer);
        if (running()) timer = setInterval(function () { go(page + 1, false); }, 7000);
      }
      function setPaused(v) {
        paused = v;
        pause.setAttribute('aria-pressed', String(v));
        pause.setAttribute('aria-label', v ? 'Play the reviews' : 'Pause the reviews');
        restart();
      }
      prev.addEventListener('click', function () { go(page - 1, true); });
      next.addEventListener('click', function () { go(page + 1, true); });
      pause.addEventListener('click', function () { setPaused(!paused); });
      view.addEventListener('keydown', function (e) {
        // in a right-to-left page the next reviews are to the left
        var back = getComputedStyle(view).direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
        if (e.key === back) { e.preventDefault(); go(page - 1, true); }
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(page + 1, true); }
      });
      // a swipe moves the slider by hand: keep the dots in step with it
      view.addEventListener('scroll', function () {
        clearTimeout(settle);
        if (Date.now() < busy) return;
        settle = setTimeout(function () {
          var i = Math.round(Math.abs(view.scrollLeft) / (slides[0].getBoundingClientRect().width || 1) / per);
          if (i !== page) { page = i; go(i, true); }
        }, 120);
      });
      view.addEventListener('pointerenter', function () { hover = true; restart(); });
      view.addEventListener('pointerleave', function () { hover = false; restart(); });
      root.addEventListener('focusin', function (e) { focus = !e.target.closest('.carousel-controls'); restart(); });
      root.addEventListener('focusout', function () { focus = false; restart(); });
      document.addEventListener('visibilitychange', restart);
      var resize = null;
      window.addEventListener('resize', function () { clearTimeout(resize); resize = setTimeout(measure, 150); });
      setPaused(paused);
      measure();
    })();
  </script>
${FOOTER}`;

mkdirSync(join(root, 'movies'), { recursive: true });
writeFileSync(join(root, 'movies', 'index.html'), page);
console.log(`built movies/index.html: ${list.length} entries, ${films} films, ${reviewed.length} reviews, ${favs.length} favourites`);
