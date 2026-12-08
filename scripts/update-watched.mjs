// pulls my latest letterboxd diary entries into data/watched.json and saves small posters to img/watched/.
// usage: node scripts/update-watched.mjs <letterboxd-username> [count]
// the username is passed in, not stored, so it never ends up on the site.
import { mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const [user, countArg] = process.argv.slice(2);
if (!user) { console.error('usage: node scripts/update-watched.mjs <letterboxd-username> [count]'); process.exit(1); }
const count = Number(countArg) || 12;
const root = join(import.meta.dirname, '..');
const ua = { 'User-Agent': 'Mozilla/5.0 (portfolio build script)' };

const feed = await fetch(`https://letterboxd.com/${user}/rss/`, { headers: ua });
if (!feed.ok) { console.error(`Letterboxd answered ${feed.status}, keeping the current strip.`); process.exit(1); }
const xml = await feed.text();
const tag = (s, t) => (s.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [])[1]?.trim();
const decode = (s) => s?.replace(/&amp;/g, '&').replace(/&#039;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

const entries = xml.split('<item>').slice(1)
  .map((it) => ({
    title: decode(tag(it, 'letterboxd:filmTitle')),
    year: tag(it, 'letterboxd:filmYear'),
    rating: tag(it, 'letterboxd:memberRating') ? Number(tag(it, 'letterboxd:memberRating')) : null,
    liked: tag(it, 'letterboxd:memberLike') === 'Yes',
    watched: tag(it, 'letterboxd:watchedDate'),
    kind: /<tmdb:tvId>/.test(it) ? 'tv' : 'film',
    tmdb: tag(it, 'tmdb:movieId') || tag(it, 'tmdb:tvId'),
    poster: (it.match(/<img src="([^"]+)"/) || [])[1],
  }))
  .filter((e) => e.title && e.watched)
  .slice(0, count);

if (!entries.length) { console.error('The feed had no diary entries, keeping the current strip.'); process.exit(1); }

const dir = join(root, 'img', 'watched');
mkdirSync(dir, { recursive: true });

// each poster file is named after its film, not after its place in the strip. with place names
// (00.jpg, 01.jpg) a new entry gave the old file names new pictures, and a browser that still
// had an old picture in its cache showed it next to the stars of a different film.
const slug = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const out = [];
for (const e of entries) {
  let file = null;
  if (e.poster) {
    file = `img/watched/${e.tmdb ? `${e.kind}-${e.tmdb}` : `${slug(e.title)}-${e.year}`}.jpg`;
    if (!existsSync(join(root, file))) {
      const url = e.poster.replace(/-0-\d+-0-\d+-crop/, '-0-230-0-345-crop');
      const res = await fetch(url, { headers: ua });
      if (res.ok) writeFileSync(join(root, file), Buffer.from(await res.arrayBuffer()));
      else file = null;
    }
  }
  out.push({ title: e.title, year: e.year, rating: e.rating, liked: e.liked, watched: e.watched, kind: e.kind, poster: file });
}
// remove the posters of films that left the strip
const keep = new Set(out.map((e) => e.poster && e.poster.split('/').pop()));
for (const f of readdirSync(dir)) if (!keep.has(f)) rmSync(join(dir, f));
mkdirSync(join(root, 'data'), { recursive: true });
writeFileSync(join(root, 'data', 'watched.json'), JSON.stringify(out, null, 2) + '\n');

// bake the strip into index.html between the watched markers, so the page needs no js for it
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const stars = (r) => (r == null ? '' : '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : ''));
const items = out.map((e) => {
  const label = `${e.title} (${e.year})${e.rating != null ? `, rated ${e.rating} out of 5` : ''}${e.liked ? ', liked' : ''}`;
  return `        <li title="${esc(label)}">
          ${e.poster ? `<img src="${e.poster}" width="230" height="345" alt="${esc(label)}" loading="lazy" decoding="async">` : `<span class="no-poster">${esc(e.title)}</span>`}
          <span class="stars" aria-hidden="true">${stars(e.rating)}${e.liked ? ' <span class="heart">♥</span>' : ''}</span>
        </li>`;
}).join('\n');
const block = `<!-- watched:start -->\n      <ul class="posters">\n${items}\n      </ul>\n      <!-- watched:end -->`;
const indexPath = join(root, 'index.html');
const html = readFileSync(indexPath, 'utf8').replace(/<!-- watched:start -->[\s\S]*?<!-- watched:end -->/, block);
writeFileSync(indexPath, html);
console.log(`saved ${out.length} entries`);
