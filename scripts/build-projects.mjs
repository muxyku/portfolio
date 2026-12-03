// Builds every project page, the home page carousel and the All Projects page from one template.
//
// Add a project:
//   1. make a folder projects/<slug>/ with two files:
//        project.json  - title, card text, team, stack, categories, thumbnails, side panel facts
//        content.md    - the write-up (## headings, paragraphs, - lists, 1. lists, **bold**,
//                        `code`, ``` code blocks, [links](url)). A "## Known Issues" section
//                        at the end becomes the grey box. "## Heading {#custom-id}" sets an id.
//      Copy an existing project folder as a starting point.
//   2. put its images in img/ (an animated .webp thumbnail at 832x520 plus a still one)
//   3. run:  node scripts/build-projects.mjs
//
// Writes projects/<slug>/index.html, projects/index.html, and the featured cards in index.html
// (between the projects:start / projects:end markers). Also stamps ?v=<hash> on CSS/JS links so
// browsers fetch the new files after a change. No dependencies.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const root = join(import.meta.dirname, '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

// ---------- helpers ----------------------------------------------------------------------------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s) => s.toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const SMALL = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'so', 'yet', 'as', 'at', 'by', 'in', 'of', 'off', 'on', 'per', 'to', 'up', 'via', 'with', 'from', 'into', 'over']);
function titleCase(text) {
  const parts = text.split(/(\s+)/);
  const words = parts.map((w, i) => (/\S/.test(w) ? i : -1)).filter((i) => i >= 0);
  return parts.map((w, i) => {
    if (!/\S/.test(w)) return w;
    if (/[A-Z].*[A-Z]|[a-z][A-Z]|\d/.test(w)) return w; // PS2, LTA, Node.js, iOS
    const bare = w.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '').toLowerCase();
    if (i !== words[0] && i !== words[words.length - 1] && SMALL.has(bare)) return w.toLowerCase();
    return w.replace(/[A-Za-z]/, (c) => c.toUpperCase());
  }).join('');
}

function inline(md) {
  const codes = [];
  let s = md.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = esc(s);
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, url) => {
    const raw = url.replace(/&amp;/g, '&');
    if (!/^(https?:\/\/|\.{0,2}\/|#|[a-z0-9-]+\/)/i.test(raw)) return text; // only safe links
    const ext = /^https?:/i.test(raw) ? ' rel="noopener"' : '';
    return `<a href="${esc(raw)}"${ext}>${text}</a>`;
  });
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[+i])}</code>`);
}

// small Markdown converter for the subset described at the top
function markdown(md) {
  const lines = md.replace(/\r/g, '').split('\n');
  const out = [], toc = [];
  let i = 0, known = false;
  const heading = (level, raw) => {
    let text = raw.trim(), id = null;
    const m = text.match(/\s*\{#([a-z0-9-]+)\}$/);
    if (m) { id = m[1]; text = text.slice(0, m.index); }
    text = titleCase(text);
    if (level === 2) {
      if (/^known issues$/i.test(text)) {
        known = true;
        out.push('<aside class="known" aria-labelledby="known-title">', `  <h2 id="known-title">${inline(text)}</h2>`);
        toc.push(['known-title', text]);
        return;
      }
      id = id || slug(text);
      toc.push([id, text]);
      out.push(`<h2 id="${id}">${inline(text)}</h2>`);
    } else out.push(`<h3>${inline(text)}</h3>`);
  };
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    let m;
    if ((m = line.match(/^(#{2,3})\s+(.*)$/))) { heading(m[1].length, m[2]); i++; continue; }
    if (line.startsWith('```')) {
      const body = []; i++;
      while (i < lines.length && !lines[i].startsWith('```')) body.push(lines[i++]);
      i++;
      out.push(`<pre><code>${esc(body.join('\n'))}</code></pre>`);
      continue;
    }
    const ul = /^\s*[-*]\s+/, ol = /^\s*\d+\.\s+/;
    if (ul.test(line) || ol.test(line)) {
      const tag = ol.test(line) ? 'ol' : 'ul', re = tag === 'ol' ? ol : ul, items = [];
      while (i < lines.length && lines[i].trim()) {
        if (re.test(lines[i])) items.push(lines[i].replace(re, ''));
        else items[items.length - 1] += ' ' + lines[i].trim(); // wrapped line
        i++;
      }
      out.push(`<${tag}>`, ...items.map((t) => `  <li>${inline(t)}</li>`), `</${tag}>`);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{2,3}\s|```|\s*[-*]\s|\s*\d+\.\s)/.test(lines[i])) para.push(lines[i++].trim());
    out.push(`<p>${inline(para.join(' '))}</p>`);
  }
  if (known) out.push('</aside>');
  return { html: out.join('\n'), toc };
}

// ---------- shared page chrome -------------------------------------------------------------------
const assetHash = createHash('sha1')
  .update(['styles.css', 'theme.js', 'motion.js', 'carousel.js', 'contour.js'].map((f) => (existsSync(join(root, f)) ? read(f) : '')).join(''))
  .digest('hex').slice(0, 7);
const THEME_BOOT = `<script>(function(){var t=null;try{t=new URLSearchParams(location.search).get('theme');if(t==='light'||t==='dark'){localStorage.setItem('theme',t)}else{t=localStorage.getItem('theme')}}catch(e){}if(t==='light'||t==='dark')document.documentElement.dataset.theme=t})()</script>`;

function head({ up, title, description, ogTitle, ogDescription, type = 'article' }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="color-scheme" content="light">
  ${THEME_BOOT}
  <meta property="og:type" content="${type}">
  <meta property="og:title" content="${esc(ogTitle)}">
  <meta property="og:description" content="${esc(ogDescription)}">
  <meta property="og:image" content="https://muxyku.github.io/portfolio/img/og.jpg">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="${up}favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${up}styles.css?v=${assetHash}">
  <script src="${up}theme.js?v=${assetHash}" defer></script>
</head>`;
}
function header(up) {
  return `<body>
  <a class="skip" href="#main">Skip to content</a>

  <header class="site-header wide">
    <p class="name"><a href="${up}index.html">Max Liu</a></p>
    <div class="header-end">
      <nav aria-label="Sections">
        <ul>
          <li><a href="${up}index.html#projects">Projects</a></li>
          <li><a href="${up}index.html#expertise">Expertise</a></li>
          <li><a href="${up}index.html#journey">Journey</a></li>
          <li><a href="${up}index.html#contact">Contact</a></li>
        </ul>
      </nav>
      <button class="theme-toggle" type="button" aria-label="Dark mode" aria-pressed="false" hidden>
        <svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.4 14.6A8.5 8.5 0 0 1 9.4 3.6a8.5 8.5 0 1 0 11 11z"/></svg>
        <svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>
      </button>
    </div>
  </header>
`;
}
const FOOTER = `
  <footer class="site-footer wide">
    <p>© ${new Date().getFullYear()} Max Liu · Singapore</p>
    <ul class="footer-links">
      <li><a href="mailto:maxcontact21@gmail.com" aria-label="Email"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></a></li>
      <li><a href="https://www.linkedin.com/in/max-liu-tian-yu/" rel="me" aria-label="LinkedIn"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg></a></li>
      <li><a href="https://github.com/muxyku" rel="me" aria-label="GitHub"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.2.8.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1.1.9 2.2v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3"/></svg></a></li>
    </ul>
    <a class="to-top" href="#">Back to top <span aria-hidden="true">↑</span></a>
  </footer>
</body>
</html>
`;

// ---------- load projects ------------------------------------------------------------------------
const projects = readdirSync(join(root, 'projects'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(root, 'projects', d.name, 'project.json')))
  .map((d) => {
    const p = JSON.parse(read(`projects/${d.name}/project.json`));
    p.slug = d.name;
    p.md = read(`projects/${d.name}/content.md`);
    return p;
  })
  .sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || String(b.date).localeCompare(String(a.date)));

const GITHUB_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.2.8.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1.1.9 2.2v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3"/></svg>';
const CATEGORIES = { web: 'Web', 'ai-data': 'AI & Data', systems: 'Systems', mobile: 'Mobile' };
const meta = (p) => `${p.team} · ${p.stack.join(', ')}`;

// figure markup; "{up}" in raw figure HTML is replaced with the path back to the site root
function figure(p, up) {
  const f = p.media;
  if (!f) return '';
  if (f.html) return f.html.replaceAll('{up}', up);
  const img = `<img src="${up}${f.anim || f.still}" width="${f.width}" height="${f.height}" alt="${esc(f.alt)}" decoding="async">`;
  const pic = f.anim && f.still
    ? `<picture>\n              <source media="(prefers-reduced-motion: reduce)" srcset="${up}${f.still}">\n              ${img}\n            </picture>`
    : img;
  return `<figure class="figure${f.dark ? ' figure--dark' : ''}">
            ${pic}
            <figcaption>${inline(f.caption)}</figcaption>
          </figure>`;
}

// previous and next project, in the order of the carousel
function pager(p) {
  const i = projects.indexOf(p);
  const link = (q, dir, label) => q
    ? `<a class="pager-${dir}" href="../${q.slug}/index.html"><span class="pager-label">${label}</span><span class="pager-title">${esc(q.title)}</span></a>`
    : '<span></span>';
  return `<nav class="pager" aria-label="More projects">
            ${link(projects[i - 1], 'prev', '← Previous')}
            ${link(projects[i + 1], 'next', 'Next →')}
          </nav>`;
}

// ---------- article pages ------------------------------------------------------------------------
for (const p of projects) {
  const up = '../../';
  const { html, toc } = markdown(p.md);
  const facts = (p.facts || []).map(([k, v]) => {
    const dd = Array.isArray(v) ? `<ul class="tags">${v.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : inline(v);
    return `              <dt>${esc(titleCase(k))}</dt><dd>${dd}</dd>`;
  });
  const links = (p.links || []).length
    ? `\n            <p class="side-links">${p.links.map((l) => `<a class="side-link" href="${esc(l.url)}" rel="noopener">${esc(l.label)}${/github\.com/.test(l.url) ? GITHUB_ICON : ''}</a>`).join(' ')}</p>`
    : '';
  const page = `${head({ up, title: `${p.title} · Max Liu`, description: p.description, ogTitle: p.title, ogDescription: p.ogDescription || p.summary })}
${header(up)}
  <main id="main">
    <article>
      <div class="wide article">
        <div class="article-main">
          <p class="crumb"><a href="../index.html">← All Projects</a></p>
          <header class="page-head">
            <h1>${esc(p.title)}</h1>
            <p class="lede">${inline(p.lede)}</p>
          </header>
          ${figure(p, up)}
          <div class="prose">
${html.split('\n').map((l) => '            ' + l).join('\n')}
          </div>
          ${pager(p)}
        </div>
        <aside class="side" aria-label="Project details">
          <div class="side-inner">
            <dl class="facts facts--side">
${facts.join('\n')}
            </dl>${links}
            <nav class="toc" aria-label="On this page">
              <p class="toc-title">On This Page</p>
              <ol>
${toc.map(([id, t]) => `                <li><a href="#${id}">${inline(t)}</a></li>`).join('\n')}
              </ol>
            </nav>
          </div>
        </aside>
      </div>
    </article>
  </main>
${FOOTER}`;
  writeFileSync(join(root, 'projects', p.slug, 'index.html'), page);
}

// ---------- cards ---------------------------------------------------------------------------------
function card(p, up, indent, lazy) {
  const t = p.thumb;
  const lines = [
    `<li class="card" data-reveal data-categories="${p.categories.join(' ')}">`,
    `  <picture class="thumb" style="background:${esc(t.bg || 'var(--panel)')}">`,
    t.still ? `    <source media="(prefers-reduced-motion: reduce)" srcset="${up}${t.still}">` : null,
    `    <img src="${up}${t.anim || t.still}" width="832" height="520" alt=""${lazy ? ' loading="lazy"' : ''} decoding="async">`,
    `  </picture>`,
    `  <h3><a href="${up}projects/${p.slug}/index.html">${esc(p.title)}</a></h3>`,
    `  <p class="summary">${inline(p.summary)}</p>`,
    `  <p class="meta">${esc(meta(p))}</p>`,
    `</li>`,
  ].filter((l) => l !== null);
  return lines.map((l) => indent + l).join('\n');
}

// home: featured projects in the carousel
let home = read('index.html');
const featured = projects.filter((p) => p.featured);
const cards = featured.map((p, i) => card(p, '', '              ', i > 0)).join('\n');
if (!home.includes('<!-- projects:start -->')) throw new Error('index.html is missing the projects:start / projects:end markers');
home = home.replace(/<!-- projects:start -->[\s\S]*?<!-- projects:end -->/, `<!-- projects:start -->\n${cards}\n              <!-- projects:end -->`);
home = home.replace(/((?:href|src)="(?:styles\.css|[a-z-]+\.js))(?:\?v=[a-z0-9]+)?"/g, `$1?v=${assetHash}"`);
writeFileSync(join(root, 'index.html'), home);

// All Projects page
const chips = [['all', 'All'], ...Object.entries(CATEGORIES).filter(([k]) => projects.some((p) => p.categories.includes(k)))]
  .map(([k, label]) => `          <button class="chip" type="button" data-filter="${k}" aria-pressed="${k === 'all'}">${esc(label)}</button>`).join('\n');
const all = `${head({ up: '../', title: 'All Projects · Max Liu', description: 'Every project by Max Liu, with how each one was built.', ogTitle: 'All Projects · Max Liu', ogDescription: 'Every project by Max Liu, with how each one was built.', type: 'website' })}
${header('../')}
  <main id="main">
    <section class="wide all-projects" aria-labelledby="all-title">
      <p class="crumb"><a href="../index.html">← Home</a></p>
      <h1 id="all-title">All Projects</h1>
      <div class="chips" role="group" aria-label="Filter projects" hidden>
${chips}
      </div>
      <p class="filter-count" aria-live="polite">${projects.length} projects</p>
      <ul class="project-grid">
${projects.map((p, i) => card(p, '../', '        ', i > 2)).join('\n')}
      </ul>
    </section>
  </main>
  <script>
    (function () {
      var box = document.querySelector('.chips'); if (!box) return;
      var cards = document.querySelectorAll('.project-grid .card');
      var count = document.querySelector('.filter-count');
      box.hidden = false;
      box.addEventListener('click', function (e) {
        var b = e.target.closest('.chip'); if (!b) return;
        var f = b.dataset.filter, n = 0;
        box.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', String(c === b)); });
        cards.forEach(function (c) {
          var show = f === 'all' || (' ' + c.dataset.categories + ' ').indexOf(' ' + f + ' ') >= 0;
          c.hidden = !show; if (show) n++;
        });
        count.textContent = n + (n === 1 ? ' project' : ' projects');
      });
    })();
  </script>
${FOOTER}`;
writeFileSync(join(root, 'projects', 'index.html'), all);

console.log(`built ${projects.length} project pages, ${featured.length} featured, assets v=${assetHash}`);
