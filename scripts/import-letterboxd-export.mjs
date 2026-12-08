// Adds my full Letterboxd history to the film list behind movies/index.html.
// Get the export at letterboxd.com > Settings > Import & Export > Export your data, then unzip it.
// usage: node scripts/import-letterboxd-export.mjs <unzipped-export-folder> <data-folder>
// It reads diary.csv, reviews.csv, watched.csv, ratings.csv, likes/films.csv and the favourite films
// in profile.csv.
// Posters come from the Letterboxd film pages (one a second). Set TMDB_KEY to try TMDB for any left.
// Run it again with a newer export to pick up edits to old reviews.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { load, save, merge, letterboxdPosters, tmdbPosters, saveFavourites, textToHtml, filmOf, keyOf } from './films-store.mjs';

const [src, dir] = process.argv.slice(2);
if (!src || !dir) { console.error('usage: node scripts/import-letterboxd-export.mjs <unzipped-export-folder> <data-folder>'); process.exit(1); }
if (!existsSync(join(src, 'diary.csv')) && !existsSync(join(src, 'watched.csv'))) {
  console.error(`${src} has no diary.csv or watched.csv. Unzip the export first and give the folder.`); process.exit(1);
}

// CSV with quoted fields that can hold commas, quotes and line breaks
function csv(file) {
  const path = join(src, file);
  if (!existsSync(path)) return [];
  const text = readFileSync(path, 'utf8').replace(/^﻿/, '');
  const rows = []; let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((f) => f !== ''));
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ''])));
}

const film = (r) => ({ title: r.Name, year: r.Year });
const liked = new Set(csv('likes/films.csv').map((r) => filmOf(film(r))));
const ratings = new Map(csv('ratings.csv').map((r) => [filmOf(film(r)), Number(r.Rating) || null]));

const entries = new Map(); // by Letterboxd URI of the diary entry
for (const r of csv('diary.csv')) {
  const e = {
    ...film(r), watched: r['Watched Date'] || r.Date || null, rating: Number(r.Rating) || null,
    liked: liked.has(filmOf(film(r))), rewatch: r.Rewatch === 'Yes', kind: 'film', order: Date.parse(r.Date) || null,
    uri: r['Letterboxd URI'] || null,
  };
  entries.set(r['Letterboxd URI'] || keyOf(e), e);
}
let reviews = 0;
for (const r of csv('reviews.csv')) {
  const review = textToHtml(r.Review);
  if (!review) continue;
  reviews++;
  const watched = r['Watched Date'] || r.Date || null;
  const match = entries.get(r['Letterboxd URI'])
    || [...entries.values()].find((e) => keyOf(e) === keyOf({ ...film(r), watched }));
  if (match) { match.review = review; continue; } // the export does not mark spoilers, so a mark from the feed stays
  const e = { ...film(r), watched, rating: Number(r.Rating) || null, liked: liked.has(filmOf(film(r))), rewatch: r.Rewatch === 'Yes', kind: 'film', review };
  entries.set(r['Letterboxd URI'] || keyOf(e), e);
}
// films marked as watched with no diary entry get no date
const inDiary = new Set([...entries.values()].map(filmOf));
let undated = 0;
for (const r of csv('watched.csv')) {
  const f = film(r);
  if (inDiary.has(filmOf(f))) continue;
  entries.set(r['Letterboxd URI'] || filmOf(f), { ...f, watched: null, rating: ratings.get(filmOf(f)) ?? null, liked: liked.has(filmOf(f)), rewatch: false, kind: 'film', uri: r['Letterboxd URI'] || null });
  undated++;
}

const { list, added, updated } = merge(load(dir), [...entries.values()].filter((e) => e.title && e.year));
const posters = (await letterboxdPosters(dir, list, 2000)) + (await tmdbPosters(dir, list, process.env.TMDB_KEY, 2000));
const saved = save(dir, list);
const favUris = (csv('profile.csv')[0]?.['Favorite Films'] || '').split(/[\s,]+/).filter((u) => /^https?:/.test(u));
const favs = await saveFavourites(dir, favUris);
console.log(`export had ${entries.size} entries (${reviews} reviews, ${undated} with no date): ${added} new, ${updated} changed. ${posters} new posters. ${saved.length} entries in total. ${favs.length} favourites.`);
