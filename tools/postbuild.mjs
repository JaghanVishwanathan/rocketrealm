#!/usr/bin/env node
// After `ng build`: link previews and clean URLs on GitHub Pages.
//  * index.html and 404.html get link-preview tags (og/twitter), using the first web slideshow photo
//  * dist/rocketrealm/photo/<id>/index.html for every photo, so shared links like
//    /photo/RR0012 return HTTP 200, with that photo's title and image in the link preview
//  * 404.html (a copy of index.html): every other path still boots the app
//  The tab title stays the site title everywhere; only the previews are per photo.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const dist = path.join(root, 'dist', 'rocketrealm');
const site = 'https://rocketrealm.jaghan.com';
const photos = JSON.parse(fs.readFileSync(path.join(root, 'src', 'assets', 'data', 'photos.json'), 'utf8'));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tags = (title, desc, image, url) => [
  `<meta property="og:type" content="website">`,
  `<meta property="og:title" content="${esc(title)}">`,
  `<meta property="og:description" content="${esc(desc)}">`,
  `<meta property="og:image" content="${image}">`,
  `<meta property="og:url" content="${url}">`,
  `<meta name="twitter:card" content="summary_large_image">`
].join('\n  ');
const inject = (html, meta) => html.replace('</head>', `  ${meta}\n</head>`);

const base = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const siteTitle = base.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? 'RocketRealm';
const siteDesc = base.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';

// home page preview: the first photo of the web slideshow (same order as the site: newest first)
const sorted = photos.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id.localeCompare(a.id));
const cover = sorted.find(p => p.web) || sorted.find(p => p.w > p.h) || sorted[0];
const coverUrl = cover ? `${site}/assets/photos/full/${cover.id}.jpg` : `${site}/assets/brand/logo.jpg`;
const index = inject(base, tags(siteTitle, siteDesc, coverUrl, `${site}/`));
fs.writeFileSync(path.join(dist, 'index.html'), index);
fs.writeFileSync(path.join(dist, '404.html'), index);

for (const p of photos) {
  const title = `${p.title} - RocketRealm`;
  const desc = p.story || [p.ac, p.op, p.cat].filter(Boolean).join(' · ') + ' · Aviation photography by Jaghan Vishwanathan';
  const html = inject(base, tags(title, desc, `${site}/assets/photos/full/${p.id}.jpg`, `${site}/photo/${p.id}`));
  const dir = path.join(dist, 'photo', p.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
}
console.log(`postbuild: link previews, 404.html + ${photos.length} photo pages`);
