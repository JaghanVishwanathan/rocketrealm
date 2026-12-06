import { SITE } from '../site.config';

/** One entry of src/assets/data/photos.json (written by tools/add_photos.py). */
export interface Photo {
  id: string;
  title: string;
  ac: string;
  reg: string;
  op: string;
  cat: string;
  spot: string;
  place: string;
  date: string;
  camera: string;
  exposure: string;
  featured: boolean;
  w: number;
  h: number;
  c: string;
  hash?: string;
}

// Past a few thousand photos, point these two at object storage (e.g. Cloudflare R2).
export const thumb = (p: Photo) => `assets/photos/thumb/${p.id}.jpg`;
export const full = (p: Photo) => `assets/photos/full/${p.id}.jpg`;

const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const fmtDate = (d?: string) => d ? `${d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]} ${d.slice(2, 4)}` : '-- --- --';
export const sub = (p: Photo) => [p.ac, p.op].filter(Boolean).join(' · ');
export const where = (p: Photo) => p.spot
  ? `${p.spot}${SITE.spots[p.spot] ? ' · ' + SITE.spots[p.spot].city : ''}`
  : (p.place || '');

export const RM = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const POOL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
export const rnd = (s: string) => s[Math.floor(Math.random() * s.length)];

/** Text scramble: resolves left to right, random A–Z0–9 for unresolved letters. */
const running = new WeakMap<HTMLElement, ReturnType<typeof setInterval>>();
export function scrambleText(el: HTMLElement, text: string, delay = 0, speed = 28, stepBy = .6, onDone?: () => void): void {
  if (RM) { el.textContent = text; onDone?.(); return; }
  clearInterval(running.get(el));
  let n = 0;
  setTimeout(() => {
    const iv = setInterval(() => {
      n += stepBy;
      el.textContent = [...text].map((c, i) => i < n || c === ' ' ? c : rnd(POOL)).join('');
      if (n >= text.length) { clearInterval(iv); running.delete(el); el.textContent = text; onDone?.(); }
    }, speed);
    running.set(el, iv);
  }, delay);
}
