// Shared code for the film list behind the movie reviews page (movies/index.html).
//
// The list lives in a data folder with two things in it:
//   films.json   one entry per diary entry, newest first
//   posters/     one small jpg per film
// In GitHub Actions that folder is the "films-data" branch, so the daily update never commits to main.
// update-films.mjs adds new entries from the RSS feed, import-letterboxd-export.mjs adds the full
// history from a Letterboxd data export, and build-movies.mjs turns the folder into the page.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const UA = { 'User-Agent': 'Mozilla/5.0 (portfolio build script)' };

export const filmOf = (e) => `${e.title}|${e.year}`.toLowerCase();
export const keyOf = (e) => `${filmOf(e)}|${e.watched || ''}`;
const slug = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const posterName = (e) => (e.tmdb ? `${e.kind || 'film'}-${e.tmdb}` : `${slug(e.title)}-${e.year}`) + '.jpg';

// ---------- load and save ------------------------------------------------------------------------
export function load(dir) {
  const f = join(dir, 'films.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : [];
}

export function save(dir, list) {
  // a film with a dated diary entry needs no undated "watched" entry
  const dated = new Set(list.filter((e) => e.watched).map(filmOf));
  list = list.filter((e) => e.watched || !dated.has(filmOf(e)));
  // rewatches share one poster
  const posters = new Map();
  for (const e of list) if (e.poster && !posters.has(filmOf(e))) posters.set(filmOf(e), [e.poster, e.posterFrom, e.tmdb]);
  for (const e of list) {
    const p = posters.get(filmOf(e));
    if (p && !e.poster) [e.poster, e.posterFrom] = p;
    if (p && !e.tmdb && p[2]) e.tmdb = p[2];
  }
  list.sort((a, b) => (b.watched || '').localeCompare(a.watched || '') || (b.order ?? 0) - (a.order ?? 0) || a.title.localeCompare(b.title));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'films.json'), JSON.stringify(list, null, 1) + '\n');
  return list;
}

// Adds new entries and updates the ones it already has. Entries match on their Letterboxd entry id
// when both have one, else on title, year and watch date. The id keeps an entry the same entry when
// its watch date is changed on Letterboxd.
// A value that is missing in the new entry never erases a value that is already saved, except for
// the keys in `clear`: the RSS feed always says the current rating, so a removed rating is removed.
export function merge(list, incoming, { clear = [] } = {}) {
  const byKey = new Map(list.map((e) => [e.key, e]));
  const byId = new Map(list.filter((e) => e.id).map((e) => [e.id, e]));
  let added = 0, updated = 0;
  for (const n of incoming) {
    n.key = keyOf(n);
    const old = (n.id && byId.get(n.id)) || byKey.get(n.key);
    if (!old) { list.push(n); byKey.set(n.key, n); if (n.id) byId.set(n.id, n); added++; continue; }
    const before = JSON.stringify(old);
    for (const [k, v] of Object.entries(n)) {
      if ((v === null || v === undefined) && !clear.includes(k)) continue;
      if ((k === 'poster' || k === 'posterFrom' || k === 'posterUrl') && old.poster) continue;
      old[k] = v ?? null;
    }
    byKey.set(old.key, old);
    if (old.id) byId.set(old.id, old);
    if (JSON.stringify(old) !== before) updated++;
  }
  return { list, added, updated };
}

// Removes saved entries that were deleted on Letterboxd. Only entries with an id that are at least
// as new as the oldest entry in the feed can be checked, because the feed has only the latest 50.
export function dropDeleted(list, incoming) {
  const ids = new Set(incoming.map((n) => n.id).filter(Boolean));
  const orders = incoming.map((n) => n.order).filter(Boolean);
  if (!ids.size || !orders.length) return { list, removed: 0 };
  const oldest = Math.min(...orders);
  const kept = list.filter((e) => !(e.id && !ids.has(e.id) && (e.order ?? 0) >= oldest));
  return { list: kept, removed: list.length - kept.length };
}

// ---------- review text --------------------------------------------------------------------------
const ALLOWED = new Set(['p', 'br', 'i', 'em', 'b', 'strong', 'blockquote']);
export function decode(s) {
  return String(s)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
const escText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Keeps only plain formatting tags, with no attributes, and closes any tag left open.
export function cleanHtml(html) {
  const out = [], open = [];
  for (const part of String(html).split(/(<[^>]*>)/)) {
    if (!part) continue;
    if (!part.startsWith('<')) { out.push(escText(decode(part))); continue; }
    const m = part.match(/^<\s*(\/?)\s*([a-z0-9]+)/i);
    if (!m) continue;
    const name = m[2].toLowerCase();
    if (!ALLOWED.has(name)) continue;
    if (name === 'br') { out.push('<br>'); continue; }
    if (m[1]) {
      const i = open.lastIndexOf(name);
      if (i < 0) continue;
      while (open.length > i) out.push(`</${open.pop()}>`);
    } else { out.push(`<${name}>`); open.push(name); }
  }
  while (open.length) out.push(`</${open.pop()}>`);
  return out.join('').replace(/<p>\s*<\/p>/g, '').trim() || null;
}

// Plain text with blank lines between paragraphs (as in the export) becomes <p> paragraphs.
export function textToHtml(text) {
  if (!text || !text.trim()) return null;
  if (/<p[\s>]/i.test(text)) return cleanHtml(text);
  return cleanHtml(text.trim().split(/\r?\n\s*\r?\n/).map((p) => `<p>${p.replace(/\r?\n/g, '<br>')}</p>`).join(''));
}

// ---------- posters ------------------------------------------------------------------------------
async function download(url, file) {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) return false;
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return true;
}

// Saves the Letterboxd poster that came with an RSS entry.
export async function savePosters(dir, list) {
  const pdir = join(dir, 'posters');
  mkdirSync(pdir, { recursive: true });
  let saved = 0;
  for (const e of list) {
    if (e.poster || !e.posterUrl) continue;
    const name = posterName(e);
    const url = e.posterUrl.replace(/-0-\d+-0-\d+-crop/, '-0-230-0-345-crop');
    if (existsSync(join(pdir, name)) || (await download(url, join(pdir, name)))) {
      e.poster = name; e.posterFrom = 'letterboxd'; saved++;
    }
  }
  for (const e of list) delete e.posterUrl;
  return saved;
}

// ---------- Letterboxd pages ---------------------------------------------------------------------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const slugFromUrl = (u) => (String(u || '').match(/\/film\/([^/?#]+)/) || [])[1] || null;

// Finds the film's slug from a boxd.it short link in the export (it redirects to the film page).
async function resolveSlug(uri) {
  const res = await fetch(uri, { headers: UA, redirect: 'manual' }).catch(() => null);
  return slugFromUrl(res?.headers.get('location'));
}

// The poster address and name ("Title (Year)") on a Letterboxd film page, from its page data.
async function filmPage(slug, size = '0-230-0-345') {
  const res = await fetch(`https://letterboxd.com/film/${slug}/`, { headers: UA }).catch(() => null);
  if (!res?.ok) return null;
  const html = await res.text();
  const url = (html.match(/"image":"(https:\/\/a\.ltrbxd\.com\/resized\/film-poster\/[^"]+)"/) || [])[1];
  const name = (html.match(/<meta property="og:title" content="([^"]+)"/) || [])[1];
  return { poster: url ? url.replace(/-0-\d+-0-\d+-crop/, `-${size}-crop`) : null, name: name ? decode(name) : null };
}
const filmPoster = async (slug, size) => (await filmPage(slug, size))?.poster || null;

// Gets posters from Letterboxd film pages for films that still have none, for example the
// undated films from the export. At most `limit` pages a run, one a second.
export async function letterboxdPosters(dir, list, limit = 40) {
  const pdir = join(dir, 'posters');
  mkdirSync(pdir, { recursive: true });
  const todo = new Map();
  for (const e of list) if (!e.poster && !todo.has(filmOf(e)) && (e.slug || e.uri)) todo.set(filmOf(e), e);
  let saved = 0, tried = 0;
  for (const e of todo.values()) {
    if (tried++ >= limit) break;
    const slug = e.slug || (await resolveSlug(e.uri));
    if (!slug) continue;
    const url = await filmPoster(slug);
    const name = posterName(e);
    if (url && (await download(url, join(pdir, name)))) {
      for (const f of list) if (filmOf(f) === filmOf(e)) { f.poster = name; f.posterFrom = 'letterboxd'; f.slug = f.slug || slug; }
      saved++;
    }
    await wait(1000);
  }
  return saved;
}

// Saves favourites.json and the favourite posters from the "Favorite Films" short links in the
// export's profile.csv. An empty list removes the favourites from the page.
export async function saveFavourites(dir, uris) {
  const pdir = join(dir, 'posters');
  mkdirSync(pdir, { recursive: true });
  const films = [];
  for (const uri of uris.slice(0, 4)) {
    const slug = slugFromUrl(uri) || (await resolveSlug(uri));
    if (!slug) continue;
    const page = await filmPage(slug, '0-460-0-690');
    const m = (page?.name || '').match(/^(.*) \((\d{4})\)$/);
    const f = { title: m ? m[1] : page?.name || slug, year: m ? m[2] : '', slug, poster: `fav-${slug}.jpg` };
    if (!existsSync(join(pdir, f.poster)) && !(page?.poster && (await download(page.poster, join(pdir, f.poster))))) f.poster = null;
    films.push(f);
    await wait(1000);
  }
  writeFileSync(join(dir, 'favourites.json'), JSON.stringify(films, null, 1) + '\n');
  return films;
}

// Finds posters on TMDB for films that still have none (most of them come from the export).
// Needs TMDB_KEY: a TMDB API key or a read access token. Does at most `limit` films a run.
export async function tmdbPosters(dir, list, key, limit = 60) {
  if (!key) return 0;
  const auth = key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {};
  const q = key.startsWith('eyJ') ? '' : `api_key=${encodeURIComponent(key)}&`;
  const api = async (path) => {
    const res = await fetch(`https://api.themoviedb.org/3/${path}${path.includes('?') ? '&' : '?'}${q}`, { headers: { ...UA, ...auth } });
    return res.ok ? res.json() : null;
  };
  const pdir = join(dir, 'posters');
  mkdirSync(pdir, { recursive: true });
  const todo = new Map();
  for (const e of list) if (!e.poster && !e.noPoster && !todo.has(filmOf(e))) todo.set(filmOf(e), e);
  let saved = 0, tried = 0;
  for (const e of todo.values()) {
    if (tried++ >= limit) break;
    let path = null;
    if (e.tmdb) path = (await api(`${e.kind === 'tv' ? 'tv' : 'movie'}/${e.tmdb}`))?.poster_path;
    if (!path) {
      const hit = (await api(`search/movie?query=${encodeURIComponent(e.title)}&year=${e.year}`))?.results?.[0]
        || (await api(`search/tv?query=${encodeURIComponent(e.title)}&first_air_date_year=${e.year}`))?.results?.[0];
      if (hit) { path = hit.poster_path; e.tmdb = e.tmdb || hit.id; if (hit.first_air_date) e.kind = 'tv'; }
    }
    const name = posterName(e);
    if (path && (await download(`https://image.tmdb.org/t/p/w185${path}`, join(pdir, name)))) {
      for (const f of list) if (filmOf(f) === filmOf(e)) { f.poster = name; f.posterFrom = 'tmdb'; f.tmdb = f.tmdb || e.tmdb; }
      saved++;
    } else {
      for (const f of list) if (filmOf(f) === filmOf(e)) f.noPoster = true;
    }
  }
  return saved;
}
