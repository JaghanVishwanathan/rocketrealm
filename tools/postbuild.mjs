#!/usr/bin/env node
// After `ng build`: make clean URLs work on GitHub Pages.
//  * dist/rocketrealm/photo/<id>/index.html for every photo, so shared links like
//    /photo/RR0012 return HTTP 200, with that photo's title and preview image for link previews
//  * 404.html (a copy of index.html): every other path still boots the app
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const dist = path.join(root, 'dist', 'rocketrealm');
const site = 'https://rocketrealm.jaghan.com';
const index = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const photos = JSON.parse(fs.readFileSync(path.join(root, 'src', 'assets', 'data', 'photos.json'), 'utf8'));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

fs.writeFileSync(path.join(dist, '404.html'), index);

for (const p of photos) {
  const title = `${p.title} — RocketRealm`;
  const desc = [p.ac, p.op, p.cat].filter(Boolean).join(' · ') + ' · Aviation photography by Jaghan Vishwanathan';
  const meta = [
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:image" content="${site}/assets/photos/full/${p.id}.jpg">`,
    `<meta property="og:url" content="${site}/photo/${p.id}">`,
    `<meta name="twitter:card" content="summary_large_image">`
  ].join('\n  ');
  const html = index
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace('</head>', `  ${meta}\n</head>`);
  const dir = path.join(dist, 'photo', p.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
}
console.log(`postbuild: 404.html + ${photos.length} photo pages`);
