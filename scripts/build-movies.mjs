// Builds movies/index.html (the movie reviews page) from a film data folder, and copies the posters
// it uses into img/films/. The page is linked only from the "Recently Watched" heading on the home
// page, and it asks search engines not to list it.
// usage: node scripts/build-movies.mjs <data-folder>
import { writeFileSync, mkdirSync, readdirSync, rmSync, copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { root, esc, head, header, FOOTER } from './page-chrome.mjs';
import { load, filmOf } from './films-store.mjs';

const [dir] = process.argv.slice(2);
if (!dir) { console.error('usage: node scripts/build-movies.mjs <data-folder>'); process.exit(1); }
const list = load(dir);
const year = new Date().getUTCFullYear();

// ---------- posters ------------------------------------------------------------------------------
const imgDir = join(root, 'img', 'films');
mkdirSync(imgDir, { recursive: true });
for (const f of readdirSync(imgDir)) rmSync(join(imgDir, f));
for (const e of list) {
  if (!e.poster) continue;
  const from = join(dir, 'posters', e.poster);
  if (!existsSync(from)) { e.poster = null; continue; }
  if (!existsSync(join(imgDir, e.poster))) copyFileSync(from, join(imgDir, e.poster));
}

// ---------- helpers ------------------------------------------------------------------------------
const idOf = (e) => createHash('sha1').update(e.key || `${e.title}|${e.year}|${e.watched}`).digest('hex').slice(0, 8);
const starText = (r) => (r == null ? '' : '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : ''));
const date = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const poster = (e, cls) => (e.poster
  ? `<img class="${cls}" src="../img/films/${esc(e.poster)}" width="230" height="345" alt="" loading="lazy" decoding="async">`
  : `<span class="${cls} no-poster" aria-hidden="true">${esc(e.title)}</span>`);
const marks = (e) => [
  e.rating != null ? `<span class="stars" aria-hidden="true">${starText(e.rating)}</span><span class="sr-only">Rated ${e.rating} out of 5.</span>` : '',
  e.liked ? `<span class="heart" aria-hidden="true">♥</span><span class="sr-only">Liked.</span>` : '',
  e.rewatch ? `<span class="rewatch" aria-hidden="true">↻</span><span class="sr-only">Rewatch.</span>` : '',
].filter(Boolean).join(' ');
const plain = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// long reviews show the first paragraphs and fold the rest away
function reviewBody(e) {
  let body = e.review;
  const paras = body.match(/<(p|blockquote)>[\s\S]*?<\/\1>/g);
  if (plain(body).length > 700 && paras && paras.length > 1) {
    let n = 0, i = 0;
    while (i < paras.length - 1 && n < 350) n += plain(paras[i++]).length;
    body = `${paras.slice(0, i).join('')}<details class="more"><summary>Read more</summary>${paras.slice(i).join('')}</details>`;
  }
  if (e.spoiler) body = `<details class="spoiler"><summary>Show review (contains spoilers)</summary>${body}</details>`;
  return body;
}

// ---------- reviews ------------------------------------------------------------------------------
const reviewed = list.filter((e) => e.review);
const reviews = reviewed.map((e) => `          <li class="review" id="review-${idOf(e)}">
            ${poster(e, 'review-poster')}
            <div>
              <h3>${esc(e.title)} <span class="year">${esc(e.year)}</span></h3>
              <p class="review-meta">${marks(e)}${e.watched ? `${marks(e) ? ' · ' : ''}Watched ${date(e.watched)}` : ''}</p>
              <div class="review-body">${reviewBody(e)}</div>
            </div>
          </li>`).join('\n');

// ---------- diary, by year -----------------------------------------------------------------------
const groups = new Map();
for (const e of list) {
  const g = e.watched ? e.watched.slice(0, 4) : 'No date';
  if (!groups.has(g)) groups.set(g, []);
  groups.get(g).push(e);
}
const item = (e) => {
  const t = e.review ? `<a href="#review-${idOf(e)}">${esc(e.title)}</a>` : esc(e.title);
  return `            <li data-title="${esc(e.title.toLowerCase())}" data-date="${e.watched || ''}" data-rating="${e.rating ?? ''}"${e.liked ? ' data-liked' : ''}${e.review ? ' data-reviewed' : ''}>
              ${poster(e, 'film-poster')}
              <p class="film-title">${t} <span class="year">${esc(e.year)}</span></p>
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

// ---------- page ---------------------------------------------------------------------------------
const films = new Set(list.map(filmOf)).size;
const thisYear = new Set(list.filter((e) => e.watched?.startsWith(String(year))).map(filmOf)).size;
const tmdb = list.some((e) => e.posterFrom === 'tmdb');
const title = 'Every film I’ve watched so far';
const entries = (n) => `${n} ${n === 1 ? 'entry' : 'entries'}`;

const page = `${head({ up: '../', title: `${title} · Max Liu`, description: 'Films Max Liu has logged on Letterboxd, with his reviews.', ogTitle: `${title} · Max Liu`, ogDescription: 'Films logged on Letterboxd, with reviews.', type: 'website', noindex: true })}
${header('../')}
  <main id="main">
    <section class="wide films" aria-labelledby="films-title">
      <p class="crumb"><a href="../index.html">← Home</a></p>
      <header class="films-head">
        <h1 id="films-title">${title}</h1>
        <p class="films-lede">Logged on Letterboxd.</p>
        <dl class="films-stats">
          <div><dt>Films</dt><dd>${films}</dd></div>
          <div><dt>Reviews</dt><dd>${reviewed.length}</dd></div>
          <div><dt>In ${year}</dt><dd>${thisYear}</dd></div>
        </dl>
      </header>
${reviewed.length ? `
      <section class="films-reviews" aria-labelledby="reviews-title">
        <h2 id="reviews-title">Reviews</h2>
        <ol class="reviews">
${reviews}
        </ol>
      </section>
` : ''}
      <section class="films-diary" aria-labelledby="diary-title">
        <h2 id="diary-title">Diary</h2>
        <div class="films-tools" hidden>
          <div class="chips" role="group" aria-label="Show">
            <button class="chip" type="button" data-filter="all" aria-pressed="true">All</button>
            <button class="chip" type="button" data-filter="liked" aria-pressed="false">Liked</button>
            <button class="chip" type="button" data-filter="reviewed" aria-pressed="false">Reviewed</button>
          </div>
          <div class="films-fields">
            <label>Search titles <input type="search" class="films-search" autocomplete="off" spellcheck="false"></label>
            <label>Sort <select class="films-sort">
              <option value="new">Newest first</option>
              <option value="old">Oldest first</option>
              <option value="rating">Highest rated</option>
            </select></label>
          </div>
        </div>
        <p class="filter-count" aria-live="polite">${entries(list.length)}</p>
        <div class="diary">
${diary || '        <p>No films yet.</p>'}
          <ul class="film-grid film-grid--flat" hidden></ul>
        </div>
      </section>
${tmdb ? `
      <p class="films-credit">Some posters come from <a href="https://www.themoviedb.org/" rel="noopener">TMDB</a>. This site uses the TMDB API but is not endorsed or certified by TMDB.</p>
` : ''}    </section>
  </main>
  <script>
    (function () {
      var tools = document.querySelector('.films-tools'); if (!tools) return;
      var groups = [].slice.call(document.querySelectorAll('.diary-year'));
      var flat = document.querySelector('.film-grid--flat');
      var count = document.querySelector('.films-diary .filter-count');
      var homes = groups.map(function (g) { var ul = g.querySelector('ul'); return { ul: ul, items: [].slice.call(ul.children) }; });
      var all = homes.reduce(function (a, h) { return a.concat(h.items); }, []);
      var state = { filter: 'all', q: '', sort: 'new' };
      tools.hidden = false;
      function show(li) {
        if (state.filter === 'liked' && !li.hasAttribute('data-liked')) return false;
        if (state.filter === 'reviewed' && !li.hasAttribute('data-reviewed')) return false;
        return !state.q || li.dataset.title.indexOf(state.q) >= 0;
      }
      function apply() {
        var n = 0;
        if (state.sort === 'new') {
          homes.forEach(function (h) { h.items.forEach(function (li) { h.ul.appendChild(li); }); });
        } else {
          all.slice().sort(function (a, b) {
            if (state.sort === 'rating') {
              var r = (Number(b.dataset.rating) || 0) - (Number(a.dataset.rating) || 0);
              if (r) return r;
              return b.dataset.date.localeCompare(a.dataset.date);
            }
            return (a.dataset.date || '9999').localeCompare(b.dataset.date || '9999');
          }).forEach(function (li) { flat.appendChild(li); });
        }
        all.forEach(function (li) { var s = show(li); li.hidden = !s; if (s) n++; });
        flat.hidden = state.sort === 'new';
        groups.forEach(function (g) { g.hidden = state.sort !== 'new' || !g.querySelector('li:not([hidden])'); });
        count.textContent = n + (n === 1 ? ' entry' : ' entries');
      }
      tools.addEventListener('click', function (e) {
        var b = e.target.closest('.chip'); if (!b) return;
        state.filter = b.dataset.filter;
        tools.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', String(c === b)); });
        apply();
      });
      tools.querySelector('.films-search').addEventListener('input', function (e) { state.q = e.target.value.trim().toLowerCase(); apply(); });
      tools.querySelector('.films-sort').addEventListener('change', function (e) { state.sort = e.target.value; apply(); });
    })();
  </script>
${FOOTER}`;

mkdirSync(join(root, 'movies'), { recursive: true });
writeFileSync(join(root, 'movies', 'index.html'), page);
console.log(`built movies/index.html: ${list.length} entries, ${films} films, ${reviewed.length} reviews`);
