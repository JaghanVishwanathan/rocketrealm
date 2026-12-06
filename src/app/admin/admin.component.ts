import { Component, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { Meta, Title } from '@angular/platform-browser';
import { SITE } from '../site.config';
import { Photo, thumb } from '../core/photo';
import { ApiError, DATA_PATH, GitHubService, TreeChange } from './github.service';
import { CENTER, Draft, Processed, processImage } from './image-pipeline';

interface Upload { key: number; name: string; status: 'processing' | 'ready' | 'error'; error?: string; proc?: Processed; draft: Draft; dupOf?: string; }
type Auth = 'checking' | 'signedOut' | 'ok';

type Device = 'web' | 'phone';
const DRAFT_KEYS = ['title', 'story', 'ac', 'reg', 'op', 'cat', 'spot', 'place', 'date', 'web', 'phone'] as const;
const toDraft = (p: Photo): Draft => ({
  title: p.title, story: p.story ?? '', ac: p.ac, reg: p.reg, op: p.op, cat: p.cat, spot: p.spot, place: p.place, date: p.date,
  web: p.web ?? '', phone: p.phone ?? ''
});
const EMPTY: Draft = { title: '', story: '', ac: '', reg: '', op: '', cat: '', spot: '', place: '', date: '', web: '', phone: '' };
const SLIDES_MAX = 6;
const NUDGE: Record<string, [number, number]> = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] };
/** Newest first, like the site. */
const newest = (a: Photo, b: Photo) => (b.date || '').localeCompare(a.date || '') || b.id.localeCompare(a.id);
const clamp = (v: number) => Math.min(100, Math.max(0, v));
/** "30% 60%" -> [30, 60] (anything unreadable is the centre). */
const parsePos = (v: string): [number, number] => {
  const m = /(-?[\d.]+)%\s+(-?[\d.]+)%/.exec(v || '');
  return m ? [clamp(+m[1]), clamp(+m[2])] : [50, 50];
};
const SIZES = ['full', 'mid', 'thumb'] as const;
/** Drops the old `featured` flag (replaced by web/phone) when a photo is edited. */
const withoutLegacy = (p: Photo): Photo => { const { featured: _, ...rest } = p as Photo & { featured?: boolean }; return rest; };
const pad = (n: number) => 'RR' + String(n).padStart(4, '0');
/** One object per line, same format as tools/add_photos.py writes. */
const serialize = (list: Photo[]) => '[\n' + list.map(p => '  {' + Object.entries(p).map(([k, v]) => JSON.stringify(k) + ': ' + JSON.stringify(v)).join(', ') + '}').join(',\n') + '\n]\n';

/**
 * Admin dashboard, reachable only at the secret path (see app.routes.ts) and usable only with the
 * owner's GitHub token. Uploads are resized in this browser; everything is published as one commit.
 */
@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [FormsModule, NgTemplateOutlet],
  templateUrl: './admin.component.html',
  styleUrls: ['./admin.component.css']
})
export class AdminComponent implements OnInit, OnDestroy {
  readonly gh = inject(GitHubService);
  readonly thumb = thumb;
  readonly slidesMax = SLIDES_MAX;
  readonly devices: Device[] = ['web', 'phone'];
  readonly grid = [0, 50, 100].flatMap(y => [0, 50, 100].map(x => ({ x, y, v: `${x}% ${y}%` })));
  readonly spots = Object.entries(SITE.spots).map(([code, s]) => ({ code, label: `${code} · ${s.city}` }));

  readonly auth = signal<Auth>('checking');
  readonly login = signal('');
  readonly authError = signal('');
  tokenInput = '';

  readonly photos = signal<Photo[]>([]);
  readonly loadError = signal('');
  readonly uploads = signal<Upload[]>([]);
  readonly edits = signal<Record<string, Draft>>({});
  readonly deletes = signal<Set<string>>(new Set());
  readonly editing = signal<string | null>(null);
  readonly confirmDel = signal<string | null>(null);
  q = '';

  readonly busy = signal(false);
  readonly progress = signal('');
  readonly result = signal<{ url: string; ids: string[] } | null>(null);
  readonly publishError = signal('');

  readonly categories = computed(() => [...new Set([...SITE.categories, ...this.photos().map(p => p.cat).filter(Boolean)])]);
  private key = 0;
  private queue: Promise<void> = Promise.resolve();

  constructor() {
    inject(Title).setTitle('RocketRealm · Admin');
    inject(Meta).updateTag({ name: 'robots', content: 'noindex, nofollow' });
  }

  async ngOnInit() {
    const t = this.gh.token();
    if (!t) { this.auth.set('signedOut'); return; }
    try { this.login.set(await this.gh.verify(t)); this.auth.set('ok'); await this.reload(); }
    catch (e) { this.gh.signOut(); this.authError.set((e as Error).message); this.auth.set('signedOut'); }
  }
  ngOnDestroy() { this.uploads().forEach(u => u.proc && URL.revokeObjectURL(u.proc.preview)); }

  /* ---------- sign in ---------- */
  async signIn() {
    const t = this.tokenInput.trim(); if (!t) return;
    this.auth.set('checking'); this.authError.set('');
    try { this.login.set(await this.gh.verify(t)); this.gh.signIn(t); this.tokenInput = ''; this.auth.set('ok'); await this.reload(); }
    catch (e) { this.authError.set((e as Error).message); this.auth.set('signedOut'); }
  }
  signOut() {
    if (this.pending() && !confirm('You have unpublished changes. Sign out anyway?')) return;
    this.gh.signOut(); this.reset(); this.photos.set([]); this.auth.set('signedOut');
  }
  async reload() {
    this.loadError.set('');
    try { this.photos.set(await this.gh.readPhotos()); }
    catch (e) { this.loadError.set('Could not load the photo list: ' + (e as Error).message); }
  }

  /* ---------- uploads ---------- */
  onDrop(e: DragEvent) { e.preventDefault(); this.dragging.set(false); this.addFiles(e.dataTransfer?.files); }
  readonly dragging = signal(false);
  addFiles(files?: FileList | null) {
    for (const file of Array.from(files ?? [])) {
      if (!file.type.startsWith('image/')) continue;
      const u: Upload = { key: ++this.key, name: file.name, status: 'processing', draft: { ...EMPTY } };
      this.uploads.update(l => [...l, u]);
      // one at a time: full-size camera files are large, decoding several at once can exhaust memory
      this.queue = this.queue.then(async () => {
        try {
          const proc = await processImage(file, this.categories());
          const dup = this.photos().find(p => p.hash === proc.hash);
          this.patch(u.key, { status: 'ready', proc, draft: proc.draft, dupOf: dup?.id });
        } catch (err) {
          this.patch(u.key, { status: 'error', error: 'Could not read this image: ' + (err as Error).message });
        }
      });
    }
  }
  private patch(key: number, p: Partial<Upload>) { this.uploads.update(l => l.map(u => u.key === key ? { ...u, ...p } : u)); }
  removeUpload(u: Upload) { if (u.proc) URL.revokeObjectURL(u.proc.preview); this.uploads.update(l => l.filter(x => x !== u)); }

  /* ---------- library ---------- */
  library() {
    const q = this.q.trim().toLowerCase();
    return this.photos().slice()
      .sort(newest)
      .filter(p => !q || [p.id, p.title, p.ac, p.reg, p.op, p.cat, p.spot, p.place].join(' ').toLowerCase().includes(q));
  }
  draftFor(p: Photo): Draft {
    const e = this.edits();
    if (!e[p.id]) this.edits.set({ ...e, [p.id]: toDraft(p) });
    return this.edits()[p.id];
  }
  view(p: Photo): Draft { return this.edits()[p.id] ?? toDraft(p); }
  toggleEdit(p: Photo) { this.draftFor(p); this.editing.set(this.editing() === p.id ? null : p.id); }
  /* ---------- opening slideshow ---------- */
  toggleDevice(p: Photo, dev: Device) { const d = this.draftFor(p); d[dev] = d[dev] ? '' : CENTER; }
  setDevice(d: Draft, dev: Device, on: boolean) { d[dev] = on ? (d[dev] || CENTER) : ''; }
  /** Drag inside a preview frame to move the crop, like panning a photo in a phone's crop tool. */
  pan(e: PointerEvent, d: Draft, dev: Device, ratio: number) {
    const el = e.currentTarget as HTMLElement, r = el.getBoundingClientRect();
    e.preventDefault(); el.setPointerCapture(e.pointerId);
    // how far the cover-scaled image overflows the frame, per axis (0 = that axis can't move)
    const ow = Math.max(0, r.height * ratio - r.width), oh = Math.max(0, r.width / ratio - r.height);
    const [x0, y0] = parsePos(d[dev]), sx = e.clientX, sy = e.clientY;
    const move = (ev: PointerEvent) => {
      const x = ow ? clamp(x0 - (ev.clientX - sx) / ow * 100) : x0, y = oh ? clamp(y0 - (ev.clientY - sy) / oh * 100) : y0;
      d[dev] = `${Math.round(x)}% ${Math.round(y)}%`;
    };
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  /** Arrow keys nudge the crop when a preview frame has focus. */
  nudge(e: KeyboardEvent, d: Draft, dev: Device) {
    const k = NUDGE[e.key]; if (!k) return;
    e.preventDefault(); const [x, y] = parsePos(d[dev]);
    d[dev] = `${clamp(x + k[0])}% ${clamp(y + k[1])}%`;
  }
  isPos(d: Draft, dev: Device, v: string) { const [x, y] = parsePos(d[dev]), [a, b] = parsePos(v); return x === a && y === b; }
  /** Current picks per device, including unpublished changes and new uploads, in the order the site shows them. */
  picks(dev: Device) {
    const lib = this.photos().slice().sort(newest).filter(p => !this.deletes().has(p.id) && this.view(p)[dev])
      .map(p => ({ key: p.id, id: p.id, src: thumb(p), pos: this.view(p)[dev], title: this.view(p).title, isNew: false }));
    const ups = this.readyUploads().filter(u => u.draft[dev])
      .map(u => ({ key: 'u' + u.key, id: '', src: u.proc!.preview, pos: u.draft[dev], title: u.draft.title || u.name, isNew: true }));
    return [...ups, ...lib];
  }
  openEdit(id: string) {
    if (!id) return;
    const p = this.photos().find(x => x.id === id); if (!p) return;
    this.q = ''; this.draftFor(p); this.editing.set(id);
    setTimeout(() => document.getElementById('item-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }
  revert(p: Photo) { const e = { ...this.edits() }; delete e[p.id]; this.edits.set(e); if (this.editing() === p.id) this.editing.set(null); }
  askDelete(id: string) { this.confirmDel.set(id); }
  toggleDelete(id: string) {
    const s = new Set(this.deletes()); s.has(id) ? s.delete(id) : s.add(id);
    this.deletes.set(s); this.confirmDel.set(null);
  }
  isEdited(p: Photo): boolean {
    const d = this.edits()[p.id]; if (!d) return false;
    const o = toDraft(p), n = this.clean(d);
    return DRAFT_KEYS.some(k => o[k] !== n[k]);
  }

  /* ---------- publish ---------- */
  readyUploads() { return this.uploads().filter(u => u.status === 'ready' && !u.dupOf); }
  editedIds() { return this.photos().filter(p => this.isEdited(p) && !this.deletes().has(p.id)).map(p => p.id); }
  pending() { return this.readyUploads().length + this.editedIds().length + this.deletes().size; }
  invalid(d: Draft) { return !d.title.trim() || !d.cat.trim(); }
  blocked(): string {
    if (this.uploads().some(u => u.status === 'processing')) return 'Still preparing photos…';
    if (this.readyUploads().some(u => this.invalid(u.draft))) return 'Every new photo needs a title and a category.';
    if (this.photos().some(p => this.edits()[p.id] && this.invalid(this.edits()[p.id]))) return 'Edited photos need a title and a category.';
    return '';
  }
  /** Trim, upper-case the ICAO code, match the category's spelling, drop `place` when a home spot is set. */
  private clean(d: Draft): Draft {
    const cat = d.cat.trim(), spot = d.spot.trim().toUpperCase();
    return {
      title: d.title.trim(), story: d.story.trim(), ac: d.ac.trim(), reg: d.reg.trim().toUpperCase(), op: d.op.trim(),
      cat: this.categories().find(c => c.toLowerCase() === cat.toLowerCase()) ?? cat,
      spot, place: spot ? '' : d.place.trim(), date: d.date, web: d.web, phone: d.phone
    };
  }

  async publish() {
    if (this.busy() || !this.pending() || this.blocked()) return;
    this.busy.set(true); this.publishError.set(''); this.result.set(null);
    try {
      // 1. upload the resized images (their content doesn't depend on the RR id)
      const uploads = this.readyUploads(), shas = new Map<number, { full: string; mid: string; thumb: string }>();
      for (const [i, u] of uploads.entries()) {
        this.progress.set(`Uploading photo ${i + 1} of ${uploads.length}…`);
        shas.set(u.key, { full: await this.gh.uploadBlob(u.proc!.full), mid: await this.gh.uploadBlob(u.proc!.mid), thumb: await this.gh.uploadBlob(u.proc!.thumb) });
      }
      // 2. one commit: new files, deleted files and the updated photos.json, built on the current state of the repo
      this.progress.set('Publishing…');
      const edits = Object.fromEntries(this.editedIds().map(id => [id, this.clean(this.edits()[id])]));
      const deletes = new Set(this.deletes());
      let added: string[] = [], finalList: Photo[] = [];
      const res = await this.gh.commit(async current => {
        const files: TreeChange[] = [];
        const ids = new Set(current.map(p => p.id));
        let n = Math.max(0, ...current.map(p => parseInt(p.id.slice(2), 10) || 0));
        for (const id of deletes) if (ids.has(id)) for (const size of SIZES) files.push({ path: `src/assets/photos/${size}/${id}.jpg`, sha: null });
        const list: Photo[] = current.filter(p => !deletes.has(p.id)).map(p => edits[p.id] ? withoutLegacy({ ...p, ...edits[p.id] }) : p);
        const hashes = new Set(current.map(p => p.hash));
        added = [];
        for (const u of uploads) {
          const pr = u.proc!; if (hashes.has(pr.hash)) continue;
          const id = pad(++n), d = this.clean(u.draft), s = shas.get(u.key)!;
          for (const size of SIZES) files.push({ path: `src/assets/photos/${size}/${id}.jpg`, sha: s[size] });
          list.push({ id, title: d.title, story: d.story, ac: d.ac, reg: d.reg, op: d.op, cat: d.cat, spot: d.spot, place: d.place, date: d.date, camera: pr.camera, exposure: pr.exposure, web: d.web, phone: d.phone, w: pr.w, h: pr.h, c: pr.c, hash: pr.hash });
          hashes.add(pr.hash); added.push(id);
        }
        files.push({ path: DATA_PATH, sha: await this.gh.uploadText(serialize(list)) });
        finalList = list;
        const parts = [added.length && `add ${added.join(', ')}`, Object.keys(edits).length && `edit ${Object.keys(edits).join(', ')}`, deletes.size && `delete ${[...deletes].join(', ')}`].filter(Boolean);
        return { files, message: `Admin: ${parts.join('; ')}` };
      });
      this.photos.set(finalList);
      this.reset();
      this.result.set({ url: res.url, ids: added });
    } catch (e) {
      const msg = e instanceof ApiError && e.status === 403 ? 'This token cannot write files. Give it "Contents: Read and write" permission.' : (e as Error).message;
      this.publishError.set('Publishing failed: ' + msg + ' Nothing was changed on the site.');
    } finally { this.busy.set(false); this.progress.set(''); }
  }
  private reset() {
    this.uploads().forEach(u => u.proc && URL.revokeObjectURL(u.proc.preview));
    this.uploads.set([]); this.edits.set({}); this.deletes.set(new Set()); this.editing.set(null);
  }

  @HostListener('window:beforeunload', ['$event'])
  warn(e: BeforeUnloadEvent) { if (this.pending() || this.busy()) e.preventDefault(); }
}
