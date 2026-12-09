// Adds brand logos and colours to the Expertise pills on the home page.
// The logos come from Simple Icons (CC0, https://simpleicons.org). Run it with the path of an
// unpacked simple-icons npm package:
//   npm pack simple-icons && tar -xzf simple-icons-*.tgz
//   node scripts/tech-logos.mjs <folder>/package
// It writes img/tech-logos.svg (one <symbol> per logo) and sets the logo and the colours on each
// pill in index.html. Run it again after a pill is added or renamed. A pill with no logo here
// still gets the colour change on hover, in the site's ink colour.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const si = process.argv[2];
if (!si) { console.error('usage: node scripts/tech-logos.mjs <simple-icons package folder>'); process.exit(1); }

// pill text -> Simple Icons slug
const LOGOS = {
  'JavaScript': 'javascript', 'TypeScript': 'typescript', 'HTML/CSS': 'html5', 'React': 'react',
  'Next.js': 'nextdotjs', 'Tailwind CSS': 'tailwindcss', 'Vite': 'vite', 'WebGL2': 'webgl',
  'Node.js': 'nodedotjs', 'Express.js': 'express', 'Prisma': 'prisma', 'Vitest': 'vitest',
  'Python': 'python', 'pandas': 'pandas', 'NumPy': 'numpy', 'GeoPandas': 'geopandas', 'OpenCV': 'opencv',
  'Pydantic': 'pydantic', 'pytest': 'pytest', 'Gemini': 'googlegemini', 'Ollama': 'ollama',
  'SQLAlchemy': 'sqlalchemy', 'Jupyter Notebook': 'jupyter',
  'PostgreSQL': 'postgresql', 'MySQL': 'mysql', 'Supabase': 'supabase', 'MongoDB': 'mongodb', 'Redis': 'redis',
  'Rust': 'rust', 'Actix-web': 'actix', 'C/C++': 'cplusplus', 'Raspberry Pi': 'raspberrypi',
  'Raspberry Pi Pico': 'raspberrypi', 'Linux': 'linux', 'Docker': 'docker', 'FFmpeg': 'ffmpeg',
  'Java': 'openjdk', 'Kotlin': 'kotlin', 'Android Studio': 'androidstudio', 'ADB': 'android',
  'Git': 'git', 'Figma': 'figma',
};

// Brands whose logo is black or very dark would show as grey on hover. These pills use an accent
// colour from the brand's own published colours instead:
//   pandas  pink, pandas.pydata.org/about/citing (the logo also has navy #150458 and yellow #FFCA00)
//   Rust    Rust Orange, Rust Foundation brand guide
//   Java    Java Orange, Oracle Java licensing logo guidelines
//   NumPy   the light blue of the NumPy logo (seen in a mirror of the numpy.org repository, not checked against the press kit)
// Next.js, Express, Ollama, Actix-web and Prisma have no accent colour that we could confirm.
// Their brand is black, white or dark slate, so they stay grey.
const ACCENT = { 'pandas': '#e70488', 'Rust': '#d34516', 'Java': '#ed8b00', 'NumPy': '#4dabcf' };

// the pill sits on --surface. light #f6f6f4, dark #131312 (styles.css :root)
const SURFACE = { light: '#f6f6f4', dark: '#131312' };
const lum = (h) => {
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mix = (a, b, p) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - p) + parseInt(b.slice(i, i + 2), 16) * p).toString(16).padStart(2, '0')).join('');
// move the brand colour towards black (light theme) or white (dark theme) until it has 3:1
// a black logo (Next.js, Express and others) uses the ink colour in dark mode, as those brands do
const INK = { light: '#1a1a19', dark: '#ebeae6' };
function readable(hex, theme) {
  if (theme === 'dark' && lum(hex) < 0.02) return INK.dark;
  const to = theme === 'light' ? '#000000' : '#ffffff';
  for (let p = 0; p <= 1; p += 0.05) { const c = mix(hex, to, p); if (ratio(c, SURFACE[theme]) >= 3) return c; }
  return to;
}

const data = JSON.parse(readFileSync(join(si, 'data', 'simple-icons.json'), 'utf8'));
const hexOf = Object.fromEntries(data.map((d) => [d.slug, '#' + d.hex.toLowerCase()]));

const used = new Set(Object.values(LOGOS));
const symbols = [...used].sort().map((slug) => {
  const svg = readFileSync(join(si, 'icons', slug + '.svg'), 'utf8');
  const d = svg.match(/<path d="([^"]+)"/)[1];
  return `<symbol id="${slug}" viewBox="0 0 24 24"><path d="${d}"/></symbol>`;
});
writeFileSync(join(root, 'img', 'tech-logos.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg"><!-- Simple Icons (CC0 1.0), https://simpleicons.org. Built by scripts/tech-logos.mjs -->\n${symbols.join('\n')}\n</svg>\n`);

const indexPath = join(root, 'index.html');
let html = readFileSync(indexPath, 'utf8');
let withLogo = 0, without = 0;
// only the pill lists inside the Expertise cards
html = html.replace(/(<article class="skill"[\s\S]*?<ul class="tags"[^>]*>)([\s\S]*?)(<\/ul>)/g, (m, open, list, close) => {
  const items = list.replace(/<li[^>]*>([\s\S]*?)<\/li>/g, (li, inner) => {
    const text = inner.replace(/<svg[\s\S]*?<\/svg>/g, '').trim();
    const slug = LOGOS[text.replace(/&amp;/g, '&')];
    if (!slug) { without++; return `<li>${text}</li>`; }
    withLogo++;
    const hex = ACCENT[text.replace(/&amp;/g, '&')] || hexOf[slug];
    return `<li style="--brand-light:${readable(hex, 'light')};--brand-dark:${readable(hex, 'dark')}"><svg class="tag-logo" aria-hidden="true"><use href="img/tech-logos.svg#${slug}"/></svg>${text}</li>`;
  });
  return open + items + close;
});
writeFileSync(indexPath, html);
console.log(`${symbols.length} logos in img/tech-logos.svg, ${withLogo} pills with a logo, ${without} without`);
