// Generates the original poster artwork for the fictional sample movies.
// Each poster is an abstract SVG built from the movie's palette and genre, so no
// third-party artwork or real film imagery is used.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const { movies } = require('../../src/seed/data.js');
const out = join(here, '..', 'public', 'posters');
mkdirSync(out, { recursive: true });

function rand(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, '&apos;');

function wrap(title, max = 14) {
  const words = title.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

function motif(m, r, [bg, accent, light]) {
  const g = m.genre[0];
  const parts = [];
  if (g === 'Sci-Fi') {
    for (let i = 0; i < 6; i++) parts.push(`<circle cx="200" cy="230" r="${40 + i * 34}" fill="none" stroke="${i % 2 ? accent : light}" stroke-opacity="${0.15 + i * 0.1}" stroke-width="${2 + (i % 3)}"/>`);
    parts.push(`<circle cx="${120 + r() * 160}" cy="${120 + r() * 90}" r="14" fill="${accent}"/>`);
  } else if (g === 'Drama' || g === 'Romance') {
    for (let i = 0; i < 26; i++) { const x = r() * 400; parts.push(`<line x1="${x}" y1="${r() * 200}" x2="${x - 30}" y2="${260 + r() * 140}" stroke="${light}" stroke-opacity="0.25" stroke-width="1.5"/>`); }
    parts.push(`<path d="M0 360 Q 100 ${300 + r() * 40} 200 340 T 400 330 V 600 H 0 Z" fill="${accent}" fill-opacity="0.85"/>`);
  } else if (g === 'Thriller' || g === 'Action' || g === 'Mystery') {
    for (let i = 0; i < 7; i++) parts.push(`<rect x="${-60 + i * 70}" y="${60 + r() * 60}" width="34" height="${200 + r() * 160}" fill="${i === 3 ? accent : light}" fill-opacity="${i === 3 ? 0.95 : 0.12}" transform="rotate(-14 200 300)"/>`);
  } else if (g === 'Comedy') {
    for (let i = 0; i < 14; i++) parts.push(`<circle cx="${r() * 400}" cy="${40 + r() * 330}" r="${10 + r() * 46}" fill="${i % 3 ? accent : light}" fill-opacity="${0.3 + r() * 0.6}"/>`);
  } else if (g === 'Animation' || g === 'Family') {
    for (let i = 0; i < 9; i++) { const x = 40 + r() * 320; const y = 60 + r() * 260; parts.push(`<g transform="translate(${x} ${y})"><rect x="-16" y="-22" width="32" height="44" rx="12" fill="${accent}" fill-opacity="0.9"/><line x1="0" y1="-22" x2="0" y2="-40" stroke="${light}" stroke-width="2"/></g>`); }
  } else {
    for (let i = 0; i < 4; i++) parts.push(`<path d="M0 ${330 - i * 50} L ${80 + r() * 60} ${230 - i * 40} L ${200 + r() * 40} ${300 - i * 50} L 400 ${210 - i * 30} V 600 H 0 Z" fill="${i % 2 ? accent : light}" fill-opacity="${0.18 + i * 0.12}"/>`);
  }
  return parts.join('');
}

for (const m of movies) {
  const r = rand(m.slug);
  const [bg, accent, light] = m.palette;
  const lines = wrap(m.title);
  const size = lines.length > 2 ? 38 : 46;
  const startY = 600 - 70 - (lines.length - 1) * (size + 4);
  const text = lines.map((l, i) => `<text x="28" y="${startY + i * (size + 4)}" font-family="Bricolage Grotesque, Arial Black, Arial, sans-serif" font-weight="800" font-size="${size}" fill="${light}">${esc(l)}</text>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600" width="400" height="600" role="img" aria-label="${esc(m.title)} poster (original artwork)">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="${bg}" stop-opacity="0.82"/></linearGradient></defs>
<rect width="400" height="600" fill="${bg}"/><rect width="400" height="600" fill="url(#g)"/>
${motif(m, r, m.palette)}
<rect x="0" y="${startY - size - 30}" width="400" height="${600 - startY + size + 30}" fill="${bg}" fill-opacity="0.72"/>
${text}
<text x="28" y="570" font-family="Arial, sans-serif" font-size="15" letter-spacing="1" fill="${accent}">${esc(m.language)}  ${esc(m.genre.join(' / '))}</text>
</svg>`;
  writeFileSync(join(out, `${m.slug}.svg`), svg);
}
console.log(`wrote ${movies.length} posters`);
