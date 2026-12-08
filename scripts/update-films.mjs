// Adds my latest Letterboxd diary entries and reviews to the film list behind movies/index.html.
// usage: node scripts/update-films.mjs <letterboxd-username> <data-folder>
// The RSS feed has only the 50 latest entries, so older ones come from import-letterboxd-export.mjs.
// It also gets posters from Letterboxd film pages for films that have none.
// Favourite films come from the export (profile.csv), because the profile page blocks scripts. Set TMDB_KEY to try TMDB for any that are still missing.
// The username is passed in, not stored, so it never ends up on the site.
import { load, save, merge, dropDeleted, savePosters, letterboxdPosters, tmdbPosters, cleanHtml, decode, slugFromUrl, UA } from './films-store.mjs';

const [user, dir] = process.argv.slice(2);
if (!user || !dir) { console.error('usage: node scripts/update-films.mjs <letterboxd-username> <data-folder>'); process.exit(1); }

const feed = await fetch(`https://letterboxd.com/${user}/rss/`, { headers: UA });
if (!feed.ok) { console.error(`Letterboxd answered ${feed.status}, the film list did not change.`); process.exit(1); }
const xml = await feed.text();
const tag = (s, t) => (s.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [])[1]?.trim();

const incoming = xml.split('<item>').slice(1).map((it) => {
  const guid = (it.match(/<guid[^>]*>([^<]*)<\/guid>/) || [])[1] || '';
  const title = tag(it, 'title') || '';
  let body = (tag(it, 'description') || '').replace(/^<!\[CDATA\[|\]\]>$/g, '');
  const posterUrl = (body.match(/<img src="([^"]+)"/) || [])[1] || null;
  body = body.replace(/<p>\s*<img[^>]*>\s*<\/p>/, '');
  let spoiler = /\(contains spoilers\)/i.test(title);
  body = body.replace(/<p>\s*<em>\s*This review may contain spoilers\.?\s*<\/em>\s*<\/p>/i, () => { spoiler = true; return ''; });
  const isReview = guid.startsWith('letterboxd-review-') && !/^\s*<p>\s*Watched on [^<]*<\/p>\s*$/.test(body);
  const rating = tag(it, 'letterboxd:memberRating');
  return {
    id: (guid.match(/^letterboxd-(?:watch|review)-(\d+)$/) || [])[1] || null,
    title: decode(tag(it, 'letterboxd:filmTitle') || ''),
    year: tag(it, 'letterboxd:filmYear'),
    watched: tag(it, 'letterboxd:watchedDate'),
    rating: rating ? Number(rating) : null,
    liked: tag(it, 'letterboxd:memberLike') === 'Yes',
    rewatch: tag(it, 'letterboxd:rewatch') === 'Yes',
    review: isReview ? cleanHtml(body) : null,
    spoiler: isReview ? spoiler : null,
    kind: /<tmdb:tvId>/.test(it) ? 'tv' : 'film',
    tmdb: Number(tag(it, 'tmdb:movieId') || tag(it, 'tmdb:tvId')) || null,
    order: Date.parse(tag(it, 'pubDate') || '') || null,
    slug: slugFromUrl(tag(it, 'link')),
    posterUrl,
  };
}).filter((e) => e.title && e.watched);

if (!incoming.length) { console.error('The feed had no diary entries, the film list did not change.'); process.exit(1); }

// the feed says the current rating of each entry, so a rating removed on Letterboxd is removed here
const merged = merge(load(dir), incoming, { clear: ['rating'] });
const { added, updated } = merged;
const { list, removed } = dropDeleted(merged.list, incoming);
const fromFeed = await savePosters(dir, list);
const fromPages = await letterboxdPosters(dir, list);
const fromTmdb = await tmdbPosters(dir, list, process.env.TMDB_KEY);
const saved = save(dir, list);
console.log(`feed had ${incoming.length} entries: ${added} new, ${updated} changed, ${removed} removed. ${fromFeed + fromPages + fromTmdb} new posters. ${saved.length} entries in total.`);
