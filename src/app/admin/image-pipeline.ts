import exifr from 'exifr';
import { SITE } from '../site.config';

/** The editable details of a photo (everything the owner types in). */
export interface Draft {
  title: string; story: string; ac: string; reg: string; op: string;
  cat: string; spot: string; place: string; date: string;
  /** Opening slideshow: "" = off, otherwise the CSS object-position (crop alignment) on that device. */
  web: string; phone: string;
}
export const CENTER = '50% 50%';
export interface Processed {
  full: Blob; mid: Blob; thumb: Blob; preview: string;
  w: number; h: number; c: string; hash: string;
  camera: string; exposure: string; draft: Draft;
}

// Same output as tools/add_photos.py: 2400 px long edge at q84, 1200 px at q82, 640 px tall thumbnail at q78.
// Re-encoding through a canvas drops all EXIF and GPS data.
const FULL_LONG = 2400, MID_LONG = 1200, THUMB_H = 640;

export async function processImage(file: File, categories: string[]): Promise<Processed> {
  const buf = await file.arrayBuffer();
  const hash = hex(await crypto.subtle.digest('SHA-1', buf)).slice(0, 16);
  const meta = await readMeta(buf, file.name, categories);
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const fs = Math.min(1, FULL_LONG / Math.max(bmp.width, bmp.height));
    const full = resize(bmp, Math.round(bmp.width * fs), Math.round(bmp.height * fs));
    const ms = Math.min(1, MID_LONG / Math.max(bmp.width, bmp.height));
    const mid = resize(full, Math.round(bmp.width * ms), Math.round(bmp.height * ms));
    const ts = Math.min(1, THUMB_H / bmp.height, (THUMB_H * 4) / bmp.width);
    const thumb = resize(bmp, Math.round(bmp.width * ts), Math.round(bmp.height * ts));
    const [fullBlob, midBlob, thumbBlob] = await Promise.all([jpeg(full, .84), jpeg(mid, .82), jpeg(thumb, .78)]);
    return {
      full: fullBlob, mid: midBlob, thumb: thumbBlob, preview: URL.createObjectURL(thumbBlob),
      w: full.width, h: full.height, c: avgColor(thumb), hash, ...meta
    };
  } finally { bmp.close(); }
}

/* ---------- metadata: EXIF (date, camera, exposure) + Lightroom XMP/IPTC (title, keywords) ---------- */
type Meta = Record<string, unknown>;
const text = (v: unknown): string => {
  if (v == null) return '';
  if (Array.isArray(v)) return text(v[0]);
  if (typeof v === 'object') return text((v as { value?: unknown }).value);
  return String(v).trim();
};
const list = (v: unknown): string[] => (Array.isArray(v) ? v : v == null ? [] : [v]).map(text).filter(Boolean);
const num = (v: unknown) => typeof v === 'number' && isFinite(v) ? v : NaN;
const g = (x: number, d = 1) => String(+x.toFixed(d));

async function readMeta(buf: ArrayBuffer, name: string, categories: string[]) {
  const ex: Meta = await exifr.parse(buf, { tiff: true, exif: true, xmp: true, iptc: true, mergeOutput: true }).catch(() => null) ?? {};
  // date taken
  let date = '';
  const dt = ex['DateTimeOriginal'] ?? ex['CreateDate'];
  if (dt instanceof Date && !isNaN(+dt)) date = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  else if (typeof dt === 'string') date = dt.slice(0, 10).replace(/:/g, '-');
  // camera + exposure, formatted like the Python script
  const camera = [text(ex['Model']), text(ex['LensModel'])].filter(Boolean).join(' · ');
  const t = num(ex['ExposureTime']), fn = num(ex['FNumber']), iso = num(ex['ISO']), fl = num(ex['FocalLength']);
  const exposure = [
    t ? (t < 1 ? `1/${Math.round(1 / t)}s` : `${g(t, 2)}s`) : '',
    fn ? `f/${g(fn)}` : '', iso ? `ISO ${iso}` : '', fl ? `${g(fl)}mm` : ''
  ].filter(Boolean).join(' · ');
  // Lightroom: Title, Caption (story) and keywords (cat: spot: ac: reg: op: place:, featured / featured:web / featured:phone,
  // or plain category and spot names)
  const kw = fromKeywords([...list(ex['subject']), ...list(ex['Keywords'])], categories);
  const title = text(ex['title']) || text(ex['ObjectName']) || name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
  const feat = kw['featured'] ?? '', both = feat === 'yes';
  const draft: Draft = {
    title, story: text(ex['description']) || text(ex['ImageDescription']), ac: kw['ac'] ?? '', reg: kw['reg'] ?? '', op: kw['op'] ?? '',
    cat: kw['cat'] ?? '', spot: (kw['spot'] ?? '').toUpperCase(), place: kw['place'] ?? '',
    date, web: both || feat === 'web' ? CENTER : '', phone: both || feat === 'phone' ? CENTER : ''
  };
  return { camera, exposure, draft };
}

function fromKeywords(kws: string[], categories: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of kws) {
    const low = k.toLowerCase();
    if (k.includes(':')) {
      const [key, ...rest] = k.split(':');
      const kk = key.trim().toLowerCase();
      if (['cat', 'spot', 'ac', 'reg', 'op', 'place'].includes(kk)) out[kk] = rest.join(':').trim();
      else if (kk === 'featured') out['featured'] = rest.join(':').trim().toLowerCase();
    } else if (low === 'featured') out['featured'] = 'yes';
    else {
      const c = categories.find(x => x.toLowerCase() === low);
      if (c && !out['cat']) out['cat'] = c;
      if (SITE.spots[k.toUpperCase()] && !out['spot']) out['spot'] = k.toUpperCase();
    }
  }
  return out;
}

/* ---------- pixels ---------- */
function canvas(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
/** High-quality downscale: halve repeatedly, then one final step (avoids the aliasing of one big jump). */
function resize(src: ImageBitmap | HTMLCanvasElement, w: number, h: number): HTMLCanvasElement {
  let cur: ImageBitmap | HTMLCanvasElement = src, cw = src.width, ch = src.height;
  while (cw / 2 >= w && ch / 2 >= h) {
    const nw = Math.round(cw / 2), nh = Math.round(ch / 2), c = canvas(nw, nh), x = c.getContext('2d')!;
    x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, nw, nh);
    cur = c; cw = nw; ch = nh;
  }
  const out = canvas(w, h), x = out.getContext('2d')!;
  x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, w, h);
  return out;
}
function jpeg(c: HTMLCanvasElement, q: number): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('Could not encode JPEG')), 'image/jpeg', q));
}
/** Average colour, shown as the tile background while the thumbnail loads. */
function avgColor(src: HTMLCanvasElement): string {
  const c = canvas(16, 16), x = c.getContext('2d', { willReadFrequently: true })!;
  x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, 16, 16);
  const d = x.getImageData(0, 0, 16, 16).data; let r = 0, gg = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
  const n = d.length / 4;
  return '#' + [r, gg, b].map(v => Math.round(v / n).toString(16).padStart(2, '0')).join('');
}
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
