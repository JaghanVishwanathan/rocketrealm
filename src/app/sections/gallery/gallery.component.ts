import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, ViewChild, computed, inject, signal } from '@angular/core';
import { PhotoStore } from '../../core/photo-store.service';
import { Photo, sub, thumb } from '../../core/photo';
import { SITE } from '../../site.config';

interface Sized { p: Photo; w: number; h: number; }
const GAP = 8;
const floor1 = (x: number) => Math.floor(x * 10) / 10;

/**
 * Justified rows. Add photos to a row until sum(w/h) * target + gaps >= container width,
 * then the row height is (W - gaps) / sum. The last row keeps the target height if stretching
 * would make it more than 1.25x the target; the space left after it is returned as `fill`.
 * Sizes are floored to 0.1px so the flex-wrap container breaks lines exactly where the rows end.
 */
function justify(items: Photo[], W: number): { tiles: Sized[]; fill: { w: number; h: number } | null } {
  if (!W) return { tiles: [], fill: null };
  const target = W < 600 ? 180 : W < 1100 ? 260 : 330;
  const out: Sized[] = [];
  let row: Photo[] = [], sum = 0, fill: { w: number; h: number } | null = null;
  const flush = (last: boolean) => {
    if (!row.length) return;
    let h = (W - GAP * (row.length - 1)) / sum;
    if (last && h > target * 1.25) h = target;
    row.forEach(p => out.push({ p, w: floor1(p.w / p.h * h), h: floor1(h) }));
    if (last) {
      const used = row.reduce((s, p) => s + floor1(p.w / p.h * h), 0) + GAP * row.length;
      if (W - used >= 160) fill = { w: floor1(W - used), h: floor1(h) };
    }
    row = []; sum = 0;
  };
  items.forEach(p => { row.push(p); sum += p.w / p.h; if (sum * target + GAP * (row.length - 1) >= W) flush(false); });
  flush(true);
  return { tiles: out, fill };
}

@Component({
  selector: 'app-gallery',
  templateUrl: './gallery.component.html',
  styleUrls: ['./gallery.component.css']
})
export class GalleryComponent implements AfterViewInit, OnDestroy {
  readonly thumb = thumb; readonly sub = sub;
  readonly store = inject(PhotoStore);
  private zone = inject(NgZone);
  @ViewChild('box', { static: true }) box!: ElementRef<HTMLElement>;

  private width = signal(0);
  readonly loaded = computed(() => this.store.all().length > 0);
  readonly items = computed(() => this.store.list().slice(0, this.store.shown()));
  readonly left = computed(() => this.store.list().length - this.items().length);
  readonly nextBatch = computed(() => Math.min(this.left(), SITE.perPage));
  // Tiles are tracked by id, so Angular keeps each tile's DOM (and its loaded image) across relayouts.
  readonly layout = computed(() => justify(this.items(), this.width()));
  readonly sized = computed(() => this.layout().tiles);
  /** Short last row (everything loaded): finish it with a tile pointing to Instagram. */
  readonly fill = computed(() => this.left() > 0 ? null : this.layout().fill);
  readonly site = SITE;
  readonly handle = SITE.instagram.split('/').filter(Boolean).pop();

  private ro?: ResizeObserver;
  private rt?: ReturnType<typeof setTimeout>;

  ngAfterViewInit() {
    this.zone.runOutsideAngular(() => {
      this.ro = new ResizeObserver(([e]) => {
        const w = Math.floor(e.contentRect.width);
        if (!w || w === this.width()) return;           // hidden (board view) or unchanged
        clearTimeout(this.rt);
        const set = () => this.zone.run(() => this.width.set(w));
        // first layout waits for idle time so it never lands in the middle of the hero flaps
        if (this.width()) this.rt = setTimeout(set, 150);
        else if ('requestIdleCallback' in window) requestIdleCallback(set, { timeout: 1500 });
        else this.rt = setTimeout(set, 600);
      });
      this.ro.observe(this.box.nativeElement);
    });
  }
  ngOnDestroy() { this.ro?.disconnect(); clearTimeout(this.rt); }
}
