// Shared page parts for the generated pages: the <head>, the site header and the footer.
// Used by build-projects.mjs and build-movies.mjs so every page looks the same.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

export const root = join(import.meta.dirname, '..');
export const read = (p) => readFileSync(join(root, p), 'utf8');
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const assetHash = createHash('sha1')
  .update(['styles.css', 'theme.js', 'motion.js', 'carousel.js', 'contour.js'].map((f) => (existsSync(join(root, f)) ? read(f) : '')).join(''))
  .digest('hex').slice(0, 7);
const THEME_BOOT = `<script>(function(){var t=null;try{t=new URLSearchParams(location.search).get('theme');if(t==='light'||t==='dark'){localStorage.setItem('theme',t)}else{t=localStorage.getItem('theme')}}catch(e){}if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;try{if(localStorage.getItem('motion')==='paused')document.documentElement.dataset.motion='paused'}catch(e){}})()</script>`;

export function head({ up, title, description, ogTitle, ogDescription, type = 'article', noindex = false }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">${noindex ? '\n  <meta name="robots" content="noindex">' : ''}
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
// On every page but the home page, Projects opens the All Projects page. `current` names the page
// the header sits on, so that page's own link gets aria-current. `backdrop` gives the page the faint
// moving grain behind its content (styles.css, .has-backdrop).
export function header(up, current = '', { backdrop = false } = {}) {
  return `<body${backdrop ? ' class="has-backdrop"' : ''}>
  <a class="skip" href="#main">Skip to content</a>

  <header class="site-header wide">
    <p class="name"><a href="${up}index.html"><img class="name-avatar" src="${up}img/avatar-nav.webp" width="79" height="72" alt="" decoding="async">Max Liu</a></p>
    <div class="header-end">
      <nav aria-label="Sections">
        <ul>
          <li><a href="${up}projects/index.html"${current === 'projects' ? ' aria-current="page"' : ''}>Projects</a></li>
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
export const FOOTER = `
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

