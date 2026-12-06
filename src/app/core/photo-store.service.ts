import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { SITE } from '../site.config';
import { Photo } from './photo';

export type View = 'grid' | 'board';

/** All photo data and the Logbook filter state. The open photo comes from the /photo/:id route. */
@Injectable({ providedIn: 'root' })
export class PhotoStore {
  private http = inject(HttpClient);
  private router = inject(Router);
  private location = inject(Location);

  readonly all = signal<Photo[]>([]);
  readonly loaded = signal(false);
  readonly byId = computed(() => new Map(this.all().map(p => [p.id, p])));

  readonly cat = signal('All');
  readonly spot = signal('All');
  readonly q = signal('');
  readonly view = signal<View>('grid');
  readonly shown = signal(SITE.perPage);
  readonly page = signal(0);
  /** Id from the URL (/photo/RR0012); `current` resolves once the data has loaded. */
  readonly openId = signal<string | null>(null);
  readonly current = computed(() => { const id = this.openId(); return id ? this.byId().get(id) ?? null : null; });

  /** Categories from the settings, then any other category found in the data. */
  readonly cats = computed(() => {
    const extra = new Set(this.all().map(p => p.cat).filter(c => c && !SITE.categories.includes(c)));
    return [...SITE.categories, ...extra];
  });
  /* Filters. Each control's counts follow the other active filters (faceted), so the numbers
     always say how many frames you would see after clicking. */
  private matchCat = (p: Photo, cat: string) => cat === 'All' || p.cat === cat;
  private matchSpot = (p: Photo, spot: string) => spot === 'All' || (spot === 'Other' ? !SITE.spots[p.spot] : p.spot === spot);
  private matchQ = (p: Photo, q: string) => !q || [p.id, p.title, p.ac, p.reg, p.op, p.place, p.spot, p.cat].join(' ').toLowerCase().includes(q);
  private readonly qn = computed(() => this.q().trim().toLowerCase());

  readonly tabs = computed(() => {
    const spot = this.spot(), q = this.qn();
    const base = this.all().filter(p => this.matchSpot(p, spot) && this.matchQ(p, q));
    // a category tab stays while it has photos anywhere, even when the current filters leave it at 0
    const used = new Set(this.all().map(p => p.cat));
    return [{ name: 'All', count: base.length },
      ...this.cats().filter(c => used.has(c)).map(c => ({ name: c, count: base.filter(p => p.cat === c).length }))];
  });
  readonly spotOpts = computed(() => {
    const cat = this.cat(), q = this.qn();
    const base = this.all().filter(p => this.matchCat(p, cat) && this.matchQ(p, q));
    return [
      { value: 'All', label: 'All spots', count: base.length },
      ...Object.entries(SITE.spots).map(([k, v]) => ({ value: k, label: `${v.city} · ${k}`, count: base.filter(p => p.spot === k).length })),
      { value: 'Other', label: 'Elsewhere', count: base.filter(p => !SITE.spots[p.spot]).length }
    ];
  });
  readonly list = computed(() => {
    const q = this.qn(), cat = this.cat(), spot = this.spot();
    return this.all().filter(p => this.matchCat(p, cat) && this.matchSpot(p, spot) && this.matchQ(p, q));
  });

  load(): void {
    this.http.get<Photo[]>(SITE.data).subscribe({
      next: data => {
        // newest first: dated photos by date, then by upload order
        const all = (data || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id.localeCompare(a.id));
        this.all.set(all); this.loaded.set(true);
      },
      error: err => console.error('Could not load photos', err)
    });
  }

  setCat(c: string) { this.cat.set(c); this.reset(); }
  setSpot(s: string) { this.spot.set(s); this.reset(); }
  setQ(q: string) { this.q.set(q); this.reset(); }
  setView(v: View) { this.view.set(v); }
  loadMore() { this.shown.update(n => n + SITE.perPage); }
  private reset() { this.shown.set(SITE.perPage); this.page.set(0); }

  /* ---------- lightbox routing (/photo/RR0012) ---------- */
  /** Prev/next move within the filtered list if the photo is in it, otherwise within all photos. */
  navList(p: Photo): Photo[] { const l = this.list(); return l.includes(p) ? l : this.all(); }
  /** Prev/next replace the history entry, so back always returns to the page, not through every photo. */
  step(d: number): void {
    const p = this.current(); if (!p) return;
    const L = this.navList(p), k = L.indexOf(p);
    void this.router.navigate(['/photo', L[(k + d + L.length) % L.length].id], { replaceUrl: true });
  }
  /** Close: go back if the viewer was opened from the site, otherwise (direct link) go to the home page. */
  close(): void {
    const opened = (history.state as { navigationId?: number } | null)?.navigationId ?? 1;
    if (opened > 1) this.location.back(); else void this.router.navigate(['/']);
  }
}
